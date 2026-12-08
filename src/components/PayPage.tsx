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
  hexToCkb,
  type RunningNode,
  type Channel,
} from '../lib/fiber'
import { parsePaymentLink } from '../lib/links'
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
        if (parsed) pushLog(`Invoice verified: ${hexToCkb(parsed.invoice.amount ?? '0x0')} CKB.`)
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
    setPhase('paying')
    try {
      const result = await payInvoice(node, link.invoice, pushLog)
      setPayment(result)
      setPhase(result.status === 'Success' ? 'paid' : 'failed')
      await refresh()
      return result
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setError(message)
      setPhase('failed')
      pushLog(`Payment failed: ${message}`)
      throw e
    }
  }, [link, pushLog, refresh])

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
    const params = new URLSearchParams(window.location.search)
    if (params.get('autostart') === '1') {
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

  return (
    <div>
      <section className="card product">
        <p className="merchant">{link.merchant}</p>
        <h2>{link.item}</h2>
        <p className="price">{link.amountCkb} CKB</p>
        <p>Pay instantly over Fiber Network. No card, no account, no app to install — this page is your wallet.</p>
        {phase === 'idle' && <button onClick={() => void start()}>Pay with Fiber</button>}
        {phase === 'starting' && <p>Preparing your payment node…</p>}
        {phase === 'ready' && !readyChannel && (
          <>
            <p>One-time setup: open a payment channel (your CKB stays yours; the channel just makes payments instant).</p>
            <label>
              Channel funding (CKB){' '}
              <input value={funding} onChange={(e) => setFunding(e.target.value)} size={6} />
            </label>{' '}
            <button onClick={() => void openChannel(Number(funding))}>Open channel</button>
          </>
        )}
        {phase === 'ready' && readyChannel && (
          <button onClick={() => void pay()}>Pay {link.amountCkb} CKB now</button>
        )}
        {phase === 'paying' && <p>Paying…</p>}
        {phase === 'paid' && payment && (
          <div className="receipt">
            <h3>Paid ✓</h3>
            <p>
              {link.item} — {link.amountCkb} CKB to {link.merchant}
              <br />
              Payment hash: <code>{payment.payment_hash}</code>
              <br />
              Routing fee: {hexToCkb(payment.fee)} CKB · settled over Fiber on CKB testnet
            </p>
          </div>
        )}
        {phase === 'failed' && <p className="error">Payment did not settle. {error ?? payment?.failed_error ?? ''}</p>}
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
            Channel {c.state.state_name} · yours {hexToCkb(c.local_balance)} CKB · hub{' '}
            {hexToCkb(c.remote_balance)} CKB
          </p>
        ))}
        <pre className="log">{log.join('\n') || '—'}</pre>
      </section>
    </div>
  )
}
