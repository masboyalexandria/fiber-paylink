import { useCallback, useEffect, useRef, useState } from 'react'
import {
  startNode,
  ensureHubConnected,
  ensureHubChannel,
  listChannels,
  parseInvoice,
  payInvoice,
  setRouteHint,
  getCkbBalanceCkb,
  friendlyPaymentError,
  hexToCkb,
  friendlyChannelState,
  type RunningNode,
  type Channel,
} from '../lib/fiber'
import { parsePaymentLink } from '../lib/links'
import QrShare from './QrShare'
import type { GetPaymentCommandResult } from '@nervosnetwork/fiber-js'

type Phase = 'idle' | 'starting' | 'ready' | 'paying' | 'paid' | 'failed' | 'error'

interface PayHooks {
  identity: string
  phase: Phase
  log: string[]
  pubkey: string | null
  ckbAddress: string | null
  ckbBalance: number | null
  channels: Channel[]
  payment: GetPaymentCommandResult | null
  error: string | null
  actions: {
    start: () => Promise<void>
    openChannel: (fundingCkb: number) => Promise<Channel>
    pay: () => Promise<GetPaymentCommandResult>
    refresh: () => Promise<void>
  }
}

declare global {
  interface Window {
    __paylinkPay?: PayHooks
  }
}

export default function PayPage() {
  const link = parsePaymentLink()
  if (link?.hubPubkey && link.merchantChannelOutpoint) {
    setRouteHint({
      hubPubkey: link.hubPubkey,
      merchantChannelOutpoint: link.merchantChannelOutpoint,
    })
  }
  const [phase, setPhase] = useState<Phase>('idle')
  const [log, setLog] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [ckbBalance, setCkbBalance] = useState<number | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [payment, setPayment] = useState<GetPaymentCommandResult | null>(null)
  const [pubkey, setPubkey] = useState<string | null>(null)
  const [funding, setFunding] = useState('1500')
  const nodeRef = useRef<RunningNode | null>(null)

  const pushLog = useCallback((line: string) => {
    setLog((prev) => [...prev.slice(-60), `${new Date().toLocaleTimeString()} ${line}`])
  }, [])

  const refresh = useCallback(async () => {
    const node = nodeRef.current
    if (!node) return
    const [chans, balance] = await Promise.all([
      listChannels(node),
      getCkbBalanceCkb(node.ckbAddress).catch(() => null),
    ])
    setChannels(chans)
    setCkbBalance(balance)
  }, [])

  const start = useCallback(async () => {
    if (nodeRef.current) return
    setPhase('starting')
    setError(null)
    try {
      pushLog('Starting your payment node (Fiber WASM)…')
      const node = await startNode('buyer')
      nodeRef.current = node
      const info = await node.fiber.nodeInfo()
      setPubkey(info.pubkey)
      pushLog('Node running. Connecting to Fiber hub…')
      await ensureHubConnected(node)
      pushLog('Connected.')
      if (link) {
        const parsed = await parseInvoice(node, link.invoice).catch(() => null)
        if (parsed) {
          pushLog(`Invoice verified: ${hexToCkb(parsed.invoice.amount ?? '0x0')} CKB.`)
        } else {
          pushLog('Invoice could not be read — the link may be incomplete or expired.')
          setError(
            'This payment link could not be read — it may be incomplete or expired. Ask the seller for a fresh link.',
          )
        }
      }
      setPhase('ready')
      await refresh()
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setError(message)
      setPhase('error')
      pushLog(`Error: ${message}`)
    }
  }, [link, pushLog, refresh])

  const openChannel = useCallback(
    async (fundingCkb: number) => {
      const node = nodeRef.current
      if (!node) throw new Error('Node not started')
      const channel = await ensureHubChannel(node, fundingCkb, pushLog)
      pushLog('Payment channel ready.')
      await refresh()
      return channel
    },
    [pushLog, refresh],
  )

  const pay = useCallback(async () => {
    const node = nodeRef.current
    if (!node || !link) throw new Error('Node or link missing')
    // Pre-flight: a channel that cannot cover the price should say so in
    // plain words before any payment attempt is made.
    const ready = (await listChannels(node)).find(
      (c) => c.state.state_name === 'ChannelReady',
    )
    if (!ready) {
      const message =
        'Your payment channel is not ready yet. Channel setup confirms on-chain and usually takes a few minutes — wait until it shows "ready to pay and receive" below, then pay.'
      setError(message)
      setPhase('failed')
      pushLog(`Payment not attempted: ${message}`)
      throw new Error(message)
    }
    const spendable = hexToCkb(ready.local_balance)
    if (spendable < link.amountCkb) {
      const message =
        `Your channel holds ${spendable.toLocaleString()} CKB, but this payment needs ` +
        `${link.amountCkb} CKB (plus a small routing fee). Top up the channel and try again — nothing was charged.`
      setError(message)
      setPhase('failed')
      pushLog(`Payment not attempted: ${message}`)
      throw new Error(message)
    }
    setPhase('paying')
    setError(null)
    try {
      const result = await payInvoice(node, link.invoice, pushLog)
      setPayment(result)
      if (result.status === 'Success') {
        setPhase('paid')
      } else {
        setError(friendlyPaymentError(result.failed_error ?? 'payment failed'))
        setPhase('failed')
      }
      await refresh()
      return result
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setError(friendlyPaymentError(message))
      setPhase('failed')
      pushLog(`Payment failed: ${message}`)
      throw e
    }
  }, [link, pushLog, refresh])

  // A buyer may open a second payment link in the same tab (e.g. the
  // seller resumed a paused link and sent the new URL). The node stays
  // running; only the product/payment state resets for the new invoice.
  const invoiceKey = link?.invoice
  const prevInvoiceRef = useRef(invoiceKey)
  useEffect(() => {
    if (prevInvoiceRef.current === invoiceKey) return
    prevInvoiceRef.current = invoiceKey
    setPayment(null)
    setError(null)
    if (nodeRef.current) {
      setPhase('ready')
      pushLog('New payment link opened.')
      void refresh()
    } else {
      setPhase('idle')
    }
  }, [invoiceKey, pushLog, refresh])

  useEffect(() => {
    window.__paylinkPay = {
      identity: 'buyer',
      phase,
      log,
      pubkey,
      ckbAddress: nodeRef.current?.ckbAddress ?? null,
      ckbBalance,
      channels,
      payment,
      error,
      actions: { start, openChannel, pay, refresh },
    }
  })

  useEffect(() => {
    const search = new URLSearchParams(window.location.search)
    const hashQuery = window.location.hash.includes('?')
      ? new URLSearchParams(window.location.hash.split('?')[1])
      : new URLSearchParams()
    if (search.get('autostart') === '1' || hashQuery.get('autostart') === '1') {
      const t = setTimeout(() => void start(), 300)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!link) {
    return (
      <section className="card">
        <h2>No payment link found</h2>
        <p>This page needs a Fiber PayLink URL with an invoice. Ask the seller for a fresh link.</p>
      </section>
    )
  }

  const readyChannel = channels.find((c) => c.state.state_name === 'ChannelReady')
  const pageUrl = window.location.href

  return (
    <div>
      <section className="card product" data-testid="product-card">
        <p className="merchant">Sold by {link.merchant}</p>
        <h2>{link.item}</h2>
        <p className="price">{link.amountCkb} CKB</p>
        <p>
          Pay instantly over Fiber Network (CKB testnet). No card, no account, no app to
          install — this page is your wallet, and payment settles in seconds.
        </p>
        <ol className="steps buyer-steps">
          <li>Tap “Pay with Fiber” — your payment node starts in this tab.</li>
          <li>
            First time only: open a payment channel (a few minutes while it confirms
            on-chain; your CKB stays yours).
          </li>
          <li>Pay, then keep the receipt’s payment hash as your proof of payment.</li>
        </ol>
        <p className="hint">
          If a payment fails, nothing is charged. Paying the same link twice is blocked
          automatically. After paying, the seller delivers your purchase — send them the
          payment hash if they ask for proof.
        </p>
        <p className="hint">Paying on another device? Open or share this link:</p>
        <QrShare url={pageUrl} text={`${link.item} — ${link.amountCkb} CKB`} />
        {phase === 'idle' && <button onClick={() => void start()}>Pay with Fiber</button>}
        {phase === 'starting' && <p>Preparing your payment node…</p>}
        {phase === 'ready' && !readyChannel && (
          <>
            <p>
              One-time setup: open a payment channel (your CKB stays yours; the channel just
              makes payments instant). Setup confirms on-chain and usually takes a few
              minutes — keep this tab open and the Pay button appears when your channel is
              ready. You need testnet CKB first: your address and the free faucet link are in
              “Your payment node” below.
            </p>
            <label>
              Channel funding (CKB){' '}
              <input value={funding} onChange={(e) => setFunding(e.target.value)} size={6} />
            </label>{' '}
            <button onClick={() => void openChannel(Number(funding))}>Open channel</button>
          </>
        )}
        {phase === 'ready' && readyChannel && (
          <>
            <p className="hint">
              Your channel balance: {hexToCkb(readyChannel.local_balance).toLocaleString()} CKB ·
              this payment: {link.amountCkb} CKB + a small routing fee.
            </p>
            <button onClick={() => void pay()}>Pay {link.amountCkb} CKB now</button>
          </>
        )}
        {phase === 'paying' && <p>Paying… routing over Fiber channels, this takes a few seconds.</p>}
        {phase === 'paid' && payment && (
          <div className="receipt">
            <h3>Paid ✓</h3>
            <p>
              {link.item} — {link.amountCkb} CKB to {link.merchant}
              <br />
              {new Date().toLocaleString()}
              <br />
              Payment hash: <code>{payment.payment_hash}</code>{' '}
              <button
                className="secondary"
                onClick={() => void navigator.clipboard.writeText(payment.payment_hash)}
              >
                Copy
              </button>{' '}
              <button
                className="secondary"
                onClick={() =>
                  void navigator.clipboard.writeText(
                    `Fiber PayLink receipt\n${link.item} — ${link.amountCkb} CKB to ${link.merchant}\nPayment hash: ${payment.payment_hash}\nSettled over Fiber on CKB testnet.`,
                  )
                }
              >
                Copy receipt
              </button>
              <br />
              Routing fee: {hexToCkb(payment.fee)} CKB · settled over Fiber on CKB testnet.
              Keep the payment hash as your receipt — the seller can verify it on their node,
              and it is the proof to send them for delivery.
            </p>
          </div>
        )}
        {phase === 'failed' && (
          <>
            <p className="error">{error ?? 'Payment did not settle.'}</p>
            <button
              className="secondary"
              onClick={() => {
                setError(null)
                setPhase('ready')
                void refresh()
              }}
            >
              Try again
            </button>
          </>
        )}
        {error && phase === 'error' && <p className="error">Error: {error}</p>}
      </section>

      <section className="card">
        <h3>Your payment node</h3>
        <p>
          Status: <strong>{phase}</strong>
          {nodeRef.current && (
            <>
              {' '}· address <code>{nodeRef.current.ckbAddress}</code> · balance{' '}
              {ckbBalance === null ? '…' : `${ckbBalance.toLocaleString()} CKB`} (free testnet CKB:{' '}
              <a href="https://faucet.nervos.org" target="_blank" rel="noreferrer">
                faucet.nervos.org
              </a>
              )
            </>
          )}
        </p>
        {channels.map((c) => (
          <p key={c.channel_id}>
            Channel {friendlyChannelState(c)} · yours {hexToCkb(c.local_balance)} CKB · hub{' '}
            {hexToCkb(c.remote_balance)} CKB
          </p>
        ))}
        <pre className="log">{log.join('\n') || '—'}</pre>
      </section>
    </div>
  )
}
