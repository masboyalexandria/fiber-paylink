import { useCallback, useEffect, useRef, useState } from 'react'
import {
  startNode,
  getNodeInfo,
  ensureHubConnected,
  ensureHubChannel,
  listChannels,
  createInvoice,
  getInvoice,
  getPaymentStatus,
  cancelInvoice,
  parseInvoice,
  payInvoice,
  getCkbBalanceCkb,
  friendlyPaymentError,
  friendlyChannelState,
  getTrustedPlatformPubkey,
  fundingTxHash,
  pudgeTxUrl,
  hexToCkb,
  type RunningNode,
  type Channel,
} from '../lib/fiber'
import { buildPaymentLink } from '../lib/links'
import { feeEligibility, InFlightGuard, validateFeeInvoice } from '../lib/feeGuard'
import { acquireFeeLease, releaseFeeLease } from '../lib/paymentState'
import { reconcilePendingFee, DefinitiveSubmissionError } from '../lib/paymentFlow'
import QrShare from './QrShare'
import {
  loadLinks,
  saveLinks,
  LINKS_KEY,
  loadMerchantName,
  saveMerchantName,
  feeFor,
  type MerchantLink,
} from '../lib/store'
import type { NodeInfoResult } from '@nervosnetwork/fiber-js'

type Phase = 'idle' | 'starting' | 'running' | 'error'

interface PaylinkHooks {
  identity: string
  phase: Phase
  log: string[]
  pubkey: string | null
  ckbAddress: string | null
  ckbBalance: number | null
  channels: Channel[]
  links: MerchantLink[]
  error: string | null
  actions: {
    start: () => Promise<void>
    openChannel: (fundingCkb: number) => Promise<Channel>
    createLink: (item: string, priceCkb: number) => Promise<MerchantLink>
    pauseLink: (id: string) => Promise<void>
    resumeLink: (id: string) => Promise<void>
    payFee: (id: string, feeInvoice: string) => Promise<void>
    invoiceStatus: (paymentHash: string) => Promise<string>
    refresh: () => Promise<void>
  }
}

declare global {
  interface Window {
    __paylink?: PaylinkHooks
  }
}

export default function SellerDashboard() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [merchantName, setMerchantName] = useState(loadMerchantName())
  const [nodeInfo, setNodeInfo] = useState<NodeInfoResult | null>(null)
  const [ckbBalance, setCkbBalance] = useState<number | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [links, setLinks] = useState<MerchantLink[]>(loadLinks())
  const [log, setLog] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [itemName, setItemName] = useState('Ebook: Panduan Jualan Digital')
  const [price, setPrice] = useState('10')
  const [funding, setFunding] = useState('1500')
  const [busy, setBusy] = useState('')
  const [feeInvoices, setFeeInvoices] = useState<Record<string, string>>({})
  const [addressCopied, setAddressCopied] = useState(false)
  const [lastChecked, setLastChecked] = useState('')
  const nodeRef = useRef<RunningNode | null>(null)
  const feeInFlight = useRef(new InFlightGuard())
  const instanceId = useRef(
    `dash-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`,
  )
  const linksRef = useRef(links)
  linksRef.current = links

  const pushLog = useCallback((line: string) => {
    setLog((prev) => [...prev.slice(-60), `${new Date().toLocaleTimeString()} ${line}`])
  }, [])

  const persistLinks = useCallback((next: MerchantLink[]) => {
    // Stamp only links this instance actually changed, then merge
    // with shared storage so another dashboard instance's newer
    // payment state survives this save.
    const now = new Date().toISOString()
    const stamped = next.map((link) => {
      const prev = linksRef.current.find((l) => l.id === link.id)
      return prev && JSON.stringify(prev) === JSON.stringify(link)
        ? link
        : { ...link, updatedAt: now }
    })
    const merged = saveLinks(stamped)
    linksRef.current = merged
    setLinks(merged)
  }, [])

  // Cross-instance sync: when another dashboard tab persists payment
  // state, adopt it here instead of acting on a stale copy.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LINKS_KEY) return
      const fresh = loadLinks()
      linksRef.current = fresh
      setLinks(fresh)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const refresh = useCallback(async () => {
    const node = nodeRef.current
    if (!node) return
    const [info, chans, balance] = await Promise.all([
      getNodeInfo(node),
      listChannels(node),
      getCkbBalanceCkb(node.ckbAddress).catch(() => null),
    ])
    setNodeInfo(info)
    setChannels(chans)
    setCkbBalance(balance)
  }, [])

  const start = useCallback(async () => {
    if (nodeRef.current) return
    setPhase('starting')
    setError(null)
    try {
      pushLog('Starting shop node (Fiber WASM)…')
      // The platform fee node and the buyer rehearsal reuse this dashboard
      // with ?identity=platform|buyer so every role settles on a real
      // Fiber node, not a mock.
      const idParam = new URLSearchParams(window.location.search).get('identity')
      const node = await startNode(
        idParam === 'platform' ? 'platform' : idParam === 'buyer' ? 'buyer' : 'seller',
      )
      nodeRef.current = node
      setPhase('running')
      pushLog(`Node running. CKB address ${node.ckbAddress}`)
      await ensureHubConnected(node)
      pushLog('Connected to Fiber hub peer.')
      await refresh()
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setError(message)
      setPhase('error')
      pushLog(`Error: ${message}`)
    }
  }, [pushLog, refresh])

  const openChannel = useCallback(
    async (fundingCkb: number) => {
      const node = nodeRef.current
      if (!node) throw new Error('Node not started')
      setBusy('channel')
      try {
        const channel = await ensureHubChannel(node, fundingCkb, pushLog)
        pushLog(
          `Channel ready. Local balance ${hexToCkb(channel.local_balance)} CKB, ` +
            `remote ${hexToCkb(channel.remote_balance)} CKB.`,
        )
        await refresh()
        return channel
      } finally {
        setBusy('')
      }
    },
    [pushLog, refresh],
  )

  const createLink = useCallback(
    async (item: string, priceCkb: number) => {
      const node = nodeRef.current
      if (!node) throw new Error('Node not started')
      setBusy('create')
      try {
        const invoice = await createInvoice(node, priceCkb, item)
        const link: MerchantLink = {
          id: invoice.paymentHash.slice(2, 10),
          item,
          priceCkb,
          invoice: invoice.invoiceAddress,
          paymentHash: invoice.paymentHash,
          status: 'active',
          createdAt: new Date().toISOString(),
        }
        persistLinks([link, ...linksRef.current])
        pushLog(`Payment link created for "${item}" (${priceCkb} CKB).`)
        return link
      } finally {
        setBusy('')
      }
    },
    [persistLinks, pushLog],
  )

  const pauseLink = useCallback(
    async (id: string) => {
      const node = nodeRef.current
      if (!node) throw new Error('Node not started')
      const link = linksRef.current.find((l) => l.id === id)
      if (!link) return
      await cancelInvoice(node, link.paymentHash)
      persistLinks(linksRef.current.map((l) => (l.id === id ? { ...l, status: 'paused' } : l)))
      pushLog(`Link "${link.item}" paused (invoice cancelled).`)
    },
    [persistLinks, pushLog],
  )

  const resumeLink = useCallback(
    async (id: string) => {
      const node = nodeRef.current
      if (!node) throw new Error('Node not started')
      const link = linksRef.current.find((l) => l.id === id)
      if (!link) return
      const invoice = await createInvoice(node, link.priceCkb, link.item)
      persistLinks(
        linksRef.current.map((l) =>
          l.id === id
            ? { ...l, invoice: invoice.invoiceAddress, paymentHash: invoice.paymentHash, status: 'active' }
            : l,
        ),
      )
      pushLog(`Link "${link.item}" resumed with a fresh invoice.`)
    },
    [persistLinks, pushLog],
  )

  const payFee = useCallback(
    async (id: string, feeInvoice: string) => {
      const node = nodeRef.current
      if (!node) throw new Error('Node not started')
      // Re-read shared state first: another instance may have paid
      // or submitted this fee since this tab loaded.
      const fresh = loadLinks()
      linksRef.current = fresh
      setLinks(fresh)
      const link = fresh.find((l) => l.id === id)
      if (!link) return
      // FS-008: enforce sale-state eligibility and an atomic per-sale
      // in-flight guard in the action itself (not only in the UI), so
      // concurrent or repeated calls cannot submit a second fee.
      const eligibility = feeEligibility(link)
      if (!eligibility.ok) throw new Error(`Fee not payable: ${eligibility.reason}`)
      if (!feeInFlight.current.tryAcquire(id))
        throw new Error('Fee payment already in flight for this sale')
      // Cross-instance lease: the in-memory guard cannot see other
      // dashboard tabs of the same browser.
      if (!acquireFeeLease(localStorage, id, instanceId.current)) {
        feeInFlight.current.release(id)
        throw new Error('Fee payment already in flight in another dashboard tab')
      }
      try {
      const fee = feeFor(link.priceCkb)
      // FS-009: validate the pasted invoice is exactly the 1% fee and
      // payable to the trusted platform identity before submitting.
      const parsed = await parseInvoice(node, feeInvoice)
      const payee = parsed.invoice.data.attrs.find(
        (a): a is { PayeePublicKey: string } => 'PayeePublicKey' in a,
      )?.PayeePublicKey
      const validation = validateFeeInvoice(
        { amountHex: parsed.invoice.amount, payeePubkey: payee },
        fee,
        // Trusted identity only: ?hub= routing overrides must never
        // redefine the fee payee.
        getTrustedPlatformPubkey(),
      )
      if (!validation.ok) throw new Error(`Fee invoice rejected: ${validation.reason}`)
      pushLog(`Paying 1% platform fee (${fee} CKB) for "${link.item}"…`)
      const payment = await payInvoice(node, feeInvoice, pushLog, undefined, (paymentHash) => {
        // Persist intent + reference BEFORE submission is attempted,
        // so an interrupted ack, RPC drop or reload reconciles this
        // payment instead of enabling a duplicate.
        persistLinks(
          linksRef.current.map((l) =>
            l.id === id ? { ...l, feeCkb: fee, feePaymentHash: paymentHash, feeStatus: 'pending' } : l,
          ),
        )
      })
      persistLinks(
        linksRef.current.map((l) =>
          l.id === id
            ? {
                ...l,
                feeCkb: fee,
                feePaymentHash: payment.payment_hash,
                // An in-flight payment is not a failed one: the fee
                // TLC can still settle (e.g. after a hub reconnect),
                // and the dashboard poll below resolves it. Only a
                // node-reported Failed marks the fee failed.
                feeStatus:
                  payment.status === 'Success'
                    ? 'paid'
                    : payment.status === 'Failed'
                      ? 'failed'
                      : 'pending',
              }
            : l,
        ),
      )
      pushLog(
        payment.status === 'Success'
          ? 'Fee payment settled.'
          : payment.status === 'Failed'
            ? 'Fee payment failed — nothing was charged. You can pay the fee again.'
            : 'Fee payment is still settling — this page keeps checking and will mark it paid when it lands.',
      )
      await refresh()
      } catch (e) {
        if (e instanceof DefinitiveSubmissionError) {
          // Definitively not submitted: clear the persisted intent so
          // the merchant can retry. Any other failure keeps the
          // pending reference and blocks resubmission until the
          // dashboard poll reconciles it against the node.
          persistLinks(
            linksRef.current.map((l) =>
              l.id === id ? { ...l, feeStatus: 'failed' as const, feePaymentHash: undefined } : l,
            ),
          )
        }
        throw e
      } finally {
        releaseFeeLease(localStorage, id, instanceId.current)
        feeInFlight.current.release(id)
      }
    },
    [persistLinks, pushLog, refresh],
  )

  const invoiceStatus = useCallback(async (paymentHash: string) => {
    const node = nodeRef.current
    if (!node) throw new Error('Node not started')
    const invoice = await getInvoice(node, paymentHash)
    return invoice.status
  }, [])

  // UI wrapper: every button goes through here so failures land in the
  // error banner in plain words instead of dying silently. The harness
  // hooks below call the raw actions and still see the thrown error.
  const runAction = useCallback(
    async (label: string, fn: () => Promise<unknown>) => {
      setError(null)
      try {
        await fn()
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        setError(friendlyPaymentError(message))
        pushLog(`${label} failed: ${message}`)
      }
    },
    [pushLog],
  )

  // Poll active invoices; when one settles, mark the sale and refresh balances.
  useEffect(() => {
    if (phase !== 'running') return
    const timer = setInterval(() => {
      void (async () => {
        const node = nodeRef.current
        if (!node) return
        let changed = false
        const next = [...linksRef.current]
        for (let i = 0; i < next.length; i++) {
          const link = next[i]
          // Resolve a fee payment that was still in flight when its
          // pay action returned: flip to paid/failed on the node's
          // word, so a slow settlement never reads as a failure.
          if (link.status === 'paid' && link.feeStatus === 'pending' && link.feePaymentHash) {
            const outcome = await reconcilePendingFee(link.feePaymentHash, (hash) =>
              getPaymentStatus(node, hash),
            )
            if (outcome === 'paid') {
              next[i] = { ...link, feeStatus: 'paid' }
              changed = true
              pushLog(`Fee settled for "${link.item}".`)
            } else if (outcome === 'failed') {
              next[i] = { ...link, feeStatus: 'failed' }
              changed = true
              pushLog(`Fee payment failed for "${link.item}" — nothing was charged.`)
            }
            // 'pending' (incl. node unreachable): keep blocking
            // resubmission; next tick retries reconciliation.
            continue
          }
          if (link.status !== 'active') continue
          try {
            const invoice = await getInvoice(node, link.paymentHash)
            if (invoice.status === 'Paid') {
              next[i] = { ...link, status: 'paid', paidAt: new Date().toISOString(), feeStatus: 'pending' }
              changed = true
              pushLog(`Sale settled: "${link.item}" — ${link.priceCkb} CKB received.`)
            } else if (invoice.status === 'Cancelled' || invoice.status === 'Expired') {
              next[i] = { ...link, status: 'paused' }
              changed = true
            }
          } catch {
            // transient RPC error; next tick retries
          }
        }
        setLastChecked(new Date().toLocaleTimeString())
        if (changed) {
          persistLinks(next)
          await refresh()
        }
      })()
    }, 5000)
    return () => clearInterval(timer)
  }, [phase, persistLinks, pushLog, refresh])

  // Test/demo hooks: the same actions the buttons call, exposed for the
  // two-browser rehearsal harness.
  useEffect(() => {
    window.__paylink = {
      identity: 'seller',
      phase,
      log,
      pubkey: nodeInfo?.pubkey ?? null,
      ckbAddress: nodeRef.current?.ckbAddress ?? null,
      ckbBalance,
      channels,
      links,
      error,
      actions: { start, openChannel, createLink, pauseLink, resumeLink, payFee, invoiceStatus, refresh },
    }
  })

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('autostart') === '1') {
      const t = setTimeout(() => void start(), 300)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const readyChannel = channels.find((c) => c.state.state_name === 'ChannelReady')
  const pendingChannel = channels.find(
    (c) => !c.state.state_name.includes('Closed') && c.state.state_name !== 'ChannelReady',
  )
  const sales = links.filter((l) => l.status === 'paid')
  const totalSales = sales.reduce((sum, l) => sum + l.priceCkb, 0)

  // New-merchant guidance: always name the single next step, in order.
  // A channel needs at least ~100 CKB on-chain to open (hub minimum);
  // the default funding below is 1,500 CKB so one channel covers many
  // sales plus the 1% fees.
  const needsFaucet = phase === 'running' && ckbBalance !== null && ckbBalance < 100 && !readyChannel
  const channelLocalCkb = readyChannel ? hexToCkb(readyChannel.local_balance) : null
  const nextStep =
    phase !== 'running'
      ? 'Step 1 of 4: start your shop node. It runs in this browser tab — nothing to install.'
      : needsFaucet
        ? 'Step 2 of 4: get free testnet CKB from the faucet (about a minute), then open your payment channel.'
        : !readyChannel && !pendingChannel
          ? 'Step 3 of 4: open your payment channel. Your CKB stays yours — the channel is what makes buyer payments instant.'
          : !readyChannel && pendingChannel
            ? 'Almost there: your channel is confirming on-chain. This usually takes a few minutes — you can create links as soon as it shows "ready to pay and receive" below.'
            : links.length === 0
              ? 'Step 4 of 4: create your first payment link below, then share it anywhere — chat, social bio, or QR.'
              : null

  return (
    <div>
      <section className="card" data-testid="get-started">
        <h2>Start selling in four steps</h2>
        <ol className="steps">
          <li className={phase === 'running' ? 'done' : ''}>Start your shop node (runs in this tab)</li>
          <li className={readyChannel || (ckbBalance !== null && ckbBalance >= 100) ? 'done' : ''}>
            Get free testnet CKB from the faucet
          </li>
          <li className={readyChannel ? 'done' : ''}>Open your payment channel (a few minutes, once)</li>
          <li className={links.length > 0 ? 'done' : ''}>Create a payment link and share it</li>
        </ol>
        {nextStep && <p className="next-step">{nextStep}</p>}
        {readyChannel && links.length > 0 && (
          <p className="hint">
            Your shop is live. Sales appear below automatically; settle the 1% fee on each paid
            link so your sales history stays complete.
          </p>
        )}
      </section>

      <section className="card">
        <h2>Your shop</h2>
        <label>
          Shop name{' '}
          <input
            placeholder="Your shop name (buyers see this)"
            value={merchantName}
            onChange={(e) => {
              setMerchantName(e.target.value)
              saveMerchantName(e.target.value)
            }}
          />
        </label>
        <p>
          Node: <strong>{phase}</strong>
          {nodeInfo && (
            <>
              {' '}· pubkey <code>{nodeInfo.pubkey.slice(0, 20)}…</code>
            </>
          )}
        </p>
        {phase !== 'running' && (
          <button onClick={() => void start()} disabled={phase === 'starting'}>
            {phase === 'starting' ? 'Starting…' : 'Start shop node'}
          </button>
        )}
        {error && <p className="error">Error: {error}</p>}
        {nodeRef.current && (
          <p>
            CKB testnet address: <code>{nodeRef.current.ckbAddress}</code>{' '}
            <button
              type="button"
              className="secondary"
              onClick={() => {
                void navigator.clipboard.writeText(nodeRef.current?.ckbAddress ?? '')
                setAddressCopied(true)
                setTimeout(() => setAddressCopied(false), 2000)
              }}
            >
              {addressCopied ? 'Copied ✓' : 'Copy address'}
            </button>
            <br />
            Balance: {ckbBalance === null ? '…' : `${ckbBalance.toLocaleString()} CKB`}
            {needsFaucet && (
              <>
                {' '}— you need testnet CKB before opening a channel. Copy your address above,
                paste it into the{' '}
                <a href="https://faucet.nervos.org" target="_blank" rel="noreferrer">
                  free Pudge faucet
                </a>{' '}
                (testnet CKB has no real-world value), wait for it to arrive, then press Refresh.
              </>
            )}
            {!needsFaucet && (
              <>
                {' '}— free testnet CKB from{' '}
                <a href="https://faucet.nervos.org" target="_blank" rel="noreferrer">
                  faucet.nervos.org
                </a>
              </>
            )}
          </p>
        )}
        {phase === 'running' && (
          <p>
            <button type="button" className="secondary" onClick={() => void refresh()}>
              Refresh balance & channels
            </button>
          </p>
        )}
        {phase === 'running' && !readyChannel && (
          <p>
            <label>
              Channel funding (CKB){' '}
              <input value={funding} onChange={(e) => setFunding(e.target.value)} size={6} />
            </label>{' '}
            <button
              onClick={() => void runAction('Open channel', () => openChannel(Number(funding)))}
              disabled={busy === 'channel'}
            >
              {busy === 'channel' ? 'Opening channel…' : 'Open payment channel'}
            </button>
          </p>
        )}
        {phase === 'running' && channels.length > 0 && !readyChannel && (
          <p className="hint">
            Your channel is setting up on-chain — this usually takes a few minutes while the
            funding transaction confirms. Keep this tab open; you can create links once it
            shows "ready to pay and receive". No CKB is spent on setup beyond the funding you chose, and
            that funding stays in your channel balance.
          </p>
        )}
        {readyChannel && channelLocalCkb !== null && channelLocalCkb < 50 && (
          <p className="hint">
            Your channel balance is {channelLocalCkb.toLocaleString()} CKB. Buyers can still
            pay you — the hub provides the inbound side — but keep some balance for the 1%
            fee after each sale. Sales top this balance back up.
          </p>
        )}
        {channels.map((c) => {
          const tx = fundingTxHash(c)
          return (
            <p key={c.channel_id}>
              Channel <code>{c.channel_id.slice(0, 18)}…</code> — {friendlyChannelState(c)} · yours{' '}
              {hexToCkb(c.local_balance)} CKB · hub {hexToCkb(c.remote_balance)} CKB
              {tx && (
                <>
                  {' '}·{' '}
                  <a href={pudgeTxUrl(tx)} target="_blank" rel="noreferrer">
                    funding tx on Pudge explorer
                  </a>
                </>
              )}
            </p>
          )
        })}
      </section>

      <section className="card">
        <h2>Create a payment link</h2>
        <p>Sell a product or service: name it, set the price, share the link. Buyers pay in seconds — no card, no account, no install.</p>
        <label>
          Product{' '}
          <input value={itemName} onChange={(e) => setItemName(e.target.value)} size={36} />
        </label>{' '}
        <label>
          Price (CKB) <input value={price} onChange={(e) => setPrice(e.target.value)} size={6} />
        </label>{' '}
        <button
          onClick={() =>
            void runAction('Create link', async () => {
              if (!itemName.trim()) throw new Error('invalid invoice: product name is empty')
              const priceCkb = Number(price)
              if (!Number.isFinite(priceCkb) || priceCkb <= 0)
                throw new Error('invalid invoice: price must be more than 0 CKB')
              if (!readyChannel)
                throw new Error('channel not ready: open a payment channel first')
              await createLink(itemName.trim(), priceCkb)
            })
          }
          disabled={phase !== 'running' || busy === 'create'}
        >
          {busy === 'create' ? 'Creating…' : 'Create link'}
        </button>
        <p className="hint">
          Platform fee: 1% per successful payment, settled over Fiber after each sale.
          {!readyChannel && phase === 'running' && ' Open a payment channel above before creating links.'}
        </p>
      </section>

      <section className="card">
        <h2>Your links & sales</h2>
        <p>
          {sales.length} sale(s) · {parseFloat(totalSales.toFixed(2)).toLocaleString()} CKB received
          {phase === 'running' && (
            <span className="hint">
              {' '}· live: sales appear here automatically{lastChecked && ` (checked ${lastChecked})`}
            </span>
          )}
        </p>
        {links.length === 0 && <p>No links yet — create your first one above.</p>}
        {links.map((link) => {
          const url = buildPaymentLink({
            invoice: link.invoice,
            item: link.item,
            amountCkb: link.priceCkb,
            merchant: merchantName,
            paymentHash: link.paymentHash,
            hubPubkey: getTrustedPlatformPubkey(),
            merchantChannelOutpoint: readyChannel?.channel_outpoint,
          })
          return (
            <div key={link.id} className="link-row">
              <strong>{link.item}</strong> — {link.priceCkb} CKB ·{' '}
              <span className={`badge badge-${link.status}`}>{link.status}</span>
              {link.status === 'paid' && (
                <>
                  {' '}· fee 1%: {link.feeStatus ?? 'pending'}
                  {link.feePaymentHash && <> (<code>{link.feePaymentHash.slice(0, 18)}…</code>)</>}
                  {link.paidAt && <> · paid {new Date(link.paidAt).toLocaleString()}</>}
                </>
              )}
              {link.status === 'paused' && (
                <span className="hint"> — buyers cannot pay this link until you resume it.</span>
              )}
              <br />
              <input readOnly value={url} size={72} onFocus={(e) => e.target.select()} />
              <br />
              <QrShare url={url} text={`${link.item} — ${link.priceCkb} CKB`} />{' '}
              {link.status === 'active' && (
                <button
                  className="secondary"
                  onClick={() => void runAction('Pause link', () => pauseLink(link.id))}
                >
                  Pause
                </button>
              )}
              {link.status === 'paused' && (
                <button onClick={() => void runAction('Resume link', () => resumeLink(link.id))}>
                  Resume
                </button>
              )}
              {link.status === 'paid' && link.feeStatus === 'pending' && link.feePaymentHash && (
                <span className="hint"> — fee payment settling, this page keeps checking.</span>
              )}
              {link.status === 'paid' && link.feeStatus !== 'paid' && !(link.feeStatus === 'pending' && link.feePaymentHash) && (
                <span className="fee-box">
                  <input
                    placeholder="Paste the 1% fee invoice (fibt1…)"
                    value={feeInvoices[link.id] ?? ''}
                    onChange={(e) =>
                      setFeeInvoices((prev) => ({ ...prev, [link.id]: e.target.value }))
                    }
                    size={34}
                  />{' '}
                  <button
                    disabled={busy === `fee-${link.id}` || !(feeInvoices[link.id] ?? '').trim()}
                    onClick={() =>
                      void runAction('Pay fee', async () => {
                        setBusy(`fee-${link.id}`)
                        try {
                          await payFee(link.id, (feeInvoices[link.id] ?? '').trim())
                        } finally {
                          setBusy('')
                        }
                      })
                    }
                  >
                    {busy === `fee-${link.id}`
                      ? 'Paying fee…'
                      : `Pay 1% fee (${feeFor(link.priceCkb)} CKB)`}
                  </button>
                </span>
              )}
              <br />
              <small>
                invoice <code>{link.invoice.slice(0, 28)}…</code> · payment hash{' '}
                <code>{link.paymentHash.slice(0, 18)}…</code>
              </small>
            </div>
          )
        })}
      </section>

      <section className="card">
        <h2>Activity</h2>
        <pre className="log">{log.join('\n') || '—'}</pre>
      </section>
    </div>
  )
}
