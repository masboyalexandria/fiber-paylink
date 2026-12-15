// Fiber node lifecycle + payment core for Fiber PayLink.
// Boots the fiber-js WASM node in the browser, connects to a public
// testnet WSS hub peer, opens payment channels, creates invoices and
// settles payments on CKB testnet. All amounts are CKB (testnet).
import { Fiber, randomSecretKey } from '@nervosnetwork/fiber-js'
import type {
  NodeInfoResult,
  ListPeerResult,
  ListChannelsResult,
  Channel,
  InvoiceResult,
  GetInvoiceResult,
  GetPaymentCommandResult,
  GraphNodesResult,
  GraphChannelsResult,
} from '@nervosnetwork/fiber-js'
import { parseDocument } from 'yaml'
import { ccc } from '@ckb-ccc/core'
import { trustedPlatformPubkey } from './platformIdentity'
import { submitAndPollPayment, DefinitiveSubmissionError } from './paymentFlow'

export const CKB_RPC_URL = 'https://testnet.ckbapp.dev/'

/** Hosted-demo LSP override, baked in at build time (Vercel env vars).
 *  The public thrall hub auto-accepts channels with zero inbound
 *  liquidity (proven 8 Dec), so the hosted demo must dial the PayLink
 *  LSP over its public WSS address instead. Local builds leave these
 *  unset and use the public peers; ?peer=&hub= overrides still win. */
const ENV_LSP_WSS = import.meta.env.VITE_PAYLINK_LSP_WSS as string | undefined
const ENV_HUB_PUBKEY = import.meta.env.VITE_PAYLINK_HUB_PUBKEY as string | undefined

/** Endpoint overrides for local test harnesses (e.g. ?rpc=…&peer=…&hub=…).
 *  Production defaults are used when no override is present. */
function endpointOverrides(): { rpcUrl: string; peers: string[]; hubPubkey: string } {
  const params = new URLSearchParams(window.location.search)
  const rpc = params.get('rpc')
  const peer = params.get('peer')
  const hub = params.get('hub')
  return {
    rpcUrl: rpc ?? CKB_RPC_URL,
    peers: peer ? [peer] : ENV_LSP_WSS ? [ENV_LSP_WSS] : PUBLIC_WSS_PEERS,
    hubPubkey: hub ?? ENV_HUB_PUBKEY ?? PUBLIC_HUB_PUBKEY,
  }
}

// Public testnet WSS peers (fiber-js 0.10.1 README example; same peer IDs
// as the TCP bootnodes in public/fiber-config/testnet.yml).
export const PUBLIC_WSS_PEERS = [
  '/dns4/thrall.fiber.channel/tcp/443/wss/p2p/Qmes1EBD4yNo9Ywkfe6eRw9tG1nVNGLDmMud1xJMsoYFKy',
  '/dns4/onyxia.fiber.channel/tcp/443/wss/p2p/QmdyQWjPtbK4NWWsvy8s69NGJaQULwgeQDT5ZpNDrTNaeV',
]

// thrall.fiber.channel — public testnet hub verified live on Day 1
// (4 Dec 2026, BUILD-LOG.md). Browser nodes cannot accept inbound
// connections, so payments route buyer -> hub -> merchant.
export const PUBLIC_HUB_PUBKEY =
  '024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042'

export type Identity = 'seller' | 'buyer' | 'platform'

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Load persisted keys for an identity, generating + storing them on first use. */
export function loadIdentityKeys(identity: Identity): { fiberKey: Uint8Array; ckbKey: Uint8Array } {
  const fiberStore = `fiber-paylink:${identity}:fiber-key`
  const ckbStore = `fiber-paylink:${identity}:ckb-key`
  let fiberHex = localStorage.getItem(fiberStore)
  let ckbHex = localStorage.getItem(ckbStore)
  if (!fiberHex) {
    fiberHex = bytesToHex(randomSecretKey())
    localStorage.setItem(fiberStore, fiberHex)
  }
  if (!ckbHex) {
    ckbHex = bytesToHex(randomSecretKey())
    localStorage.setItem(ckbStore, ckbHex)
  }
  return { fiberKey: hexToBytes(fiberHex), ckbKey: hexToBytes(ckbHex) }
}

export interface RunningNode {
  fiber: Fiber
  identity: Identity
  ckbAddress: string
}

export async function startNode(identity: Identity): Promise<RunningNode> {
  const { fiberKey, ckbKey } = loadIdentityKeys(identity)
  const { rpcUrl, peers } = endpointOverrides()
  const fiber = new Fiber()
  // failsafe schema keeps 0x… hex strings intact (default schema would
  // coerce them to numbers and the WASM config parser rejects them).
  const config = parseDocument(fiber.getDefaultConfig('testnet', rpcUrl), {
    schema: 'failsafe',
  })
  // Browser nodes cannot dial the TCP bootnodes from the default config.
  config.setIn(['fiber', 'listening_addr'], '/ip4/127.0.0.1/tcp/8228')
  config.setIn(['fiber', 'bootnode_addrs'], peers)
  // String, not boolean: failsafe schema cannot serialize JS booleans.
  config.setIn(['fiber', 'announce_listening_addr'], 'false')
  // A locally-hosted LSP announces private (127.0.0.1) addresses; without
  // this, gossip policy rejects its announcements and pathfinding never
  // learns its channels. The same applies when the LSP is reached through
  // a WSS tunnel: its gossip still carries private addresses. Public hubs
  // are unaffected.
  if (peers.some((p) => p.includes('127.0.0.1')) || ENV_LSP_WSS) {
    config.setIn(['fiber', 'announce_private_addr'], 'true')
  }
  await fiber.start(
    config.toString({ lineWidth: 0 }),
    fiberKey,
    ckbKey,
    undefined,
    'info',
    `/wasm-${identity}`,
  )
  const client = new ccc.ClientPublicTestnet({ url: rpcUrl })
  const signer = new ccc.SignerCkbPrivateKey(client, `0x${bytesToHex(ckbKey)}`)
  const ckbAddress = await signer.getRecommendedAddress()
  return { fiber, identity, ckbAddress }
}

export async function getNodeInfo(node: RunningNode): Promise<NodeInfoResult> {
  return node.fiber.nodeInfo()
}

export async function getPeers(node: RunningNode): Promise<ListPeerResult> {
  return node.fiber.listPeers()
}

export function getBootPeers(): string[] {
  return endpointOverrides().peers
}

export function getHubPubkey(): string {
  return endpointOverrides().hubPubkey
}

/** Trusted platform identity for payee validation. Unlike
 *  getHubPubkey() (routing, harness-overridable via ?hub=), this is
 *  never influenced by URL parameters: build-time config or the
 *  pinned public hub only. */
export function getTrustedPlatformPubkey(): string {
  return trustedPlatformPubkey({
    buildTimePubkey: ENV_HUB_PUBKEY,
    pinnedPubkey: PUBLIC_HUB_PUBKEY,
    urlParams: new URLSearchParams(window.location.search),
  })
}

export async function connectPublicPeer(node: RunningNode, address: string): Promise<void> {
  const addrType = address.includes('/wss/') ? 'wss' : 'ws'
  await node.fiber.connectPeer({ address, save: true, addr_type: addrType })
}

/** Connect to the hub peer and wait until it appears in listPeers. */
export async function ensureHubConnected(node: RunningNode, timeoutMs = 120_000): Promise<void> {
  const hub = getHubPubkey()
  const deadline = Date.now() + timeoutMs
  let lastError: unknown = null
  while (Date.now() < deadline) {
    const peers = await getPeers(node).catch(() => null)
    if (peers?.peers.some((p) => p.pubkey === hub)) return
    try {
      await connectPublicPeer(node, getBootPeers()[0])
    } catch (e) {
      lastError = e
    }
    await sleep(3000)
  }
  throw new Error(`Hub peer ${hub.slice(0, 16)}… not connected: ${String(lastError)}`)
}

export async function getCkbBalanceCkb(address: string): Promise<number> {
  const client = new ccc.ClientPublicTestnet({ url: endpointOverrides().rpcUrl })
  const addr = await ccc.Address.fromString(address, client)
  const capacity = await client.getCellsCapacity({
    script: addr.script,
    scriptType: 'lock',
    scriptSearchMode: 'exact',
  })
  return Number(capacity) / 1e8
}

export async function stopNode(node: RunningNode): Promise<void> {
  await node.fiber.stop()
}

export type { Channel }

// ---------------------------------------------------------------------------
// Amount helpers. Fiber amounts are shannon hex strings (1 CKB = 1e8).
// ---------------------------------------------------------------------------

export function ckbToHex(ckb: number | string): `0x${string}` {
  const text = String(ckb).trim()
  const [whole, frac = ''] = text.split('.')
  const shannon =
    BigInt(whole || '0') * 100_000_000n + BigInt((frac + '00000000').slice(0, 8) || '0')
  return `0x${shannon.toString(16)}`
}

export function hexToCkb(hex: string): number {
  return Number(BigInt(hex)) / 1e8
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

// ---------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------

export async function listChannels(node: RunningNode): Promise<Channel[]> {
  const result: ListChannelsResult = await node.fiber.listChannels({ include_closed: true })
  return result.channels
}

export function findChannel(channels: Channel[], pubkey: string): Channel | undefined {
  return channels.find((c) => c.pubkey === pubkey && !c.state.state_name.includes('Closed'))
}

export function isChannelReady(channel: Channel): boolean {
  return channel.state.state_name === 'ChannelReady'
}

/** Plain-words channel state for merchant/buyer screens. */
export function friendlyChannelState(channel: Channel): string {
  const state = channel.state.state_name
  if (state === 'ChannelReady') return 'ready to pay and receive'
  if (state.includes('ShuttingDown') || state.includes('Closing'))
    return 'closing — settled balance returns to your CKB address'
  if (state.includes('Closed')) return 'closed'
  return 'setting up on-chain (a few minutes)'
}

/**
 * Is the channel's funding cell still live on CKB? A channel can be
 * closed on-chain (e.g. by the hub) while this browser was offline;
 * the local node may still report ChannelReady from its stored state,
 * but no payment can route through a spent funding cell. Checking the
 * chain is the only trustworthy readiness signal. RPC failure is
 * treated as "unknown → assume live" so a flaky RPC never blocks a
 * working channel.
 */
export async function isFundingCellLive(channel: Channel): Promise<boolean> {
  const outpoint = channel.channel_outpoint
  if (!outpoint || outpoint.length < 74) return true
  const txHash = outpoint.slice(0, 66)
  const indexBytes = outpoint.slice(66, 74)
  let index = 0
  for (let i = 0; i < 4; i++) index += parseInt(indexBytes.slice(i * 2, i * 2 + 2), 16) * 256 ** i
  try {
    const res = await fetch(endpointOverrides().rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'get_live_cell',
        params: [{ tx_hash: txHash, index: `0x${index.toString(16)}` }, false],
      }),
    })
    const body = await res.json()
    return body?.result?.status === 'live'
  } catch {
    return true
  }
}

/**
 * Is the channel's funding cell provably spent? Stricter than
 * isFundingCellLive: the funding transaction must be committed AND its
 * cell no longer live. A funding transaction that is still pending (or
 * unknown to the RPC) is not spent — a channel still negotiating its
 * funding must never be mistaken for a dead one. RPC failure → not
 * spent (assume alive).
 */
export async function isFundingCellSpent(channel: Channel): Promise<boolean> {
  const outpoint = channel.channel_outpoint
  if (!outpoint || outpoint.length < 74) return false
  const txHash = outpoint.slice(0, 66)
  try {
    const res = await fetch(endpointOverrides().rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'get_transaction',
        params: [txHash],
      }),
    })
    const body = await res.json()
    if (body?.result?.tx_status?.status !== 'committed') return false
    return !(await isFundingCellLive(channel))
  } catch {
    return false
  }
}

/** Open a public channel to the hub peer. Returns the temporary channel id. */
export async function openChannelToHub(
  node: RunningNode,
  fundingCkb: number,
): Promise<{ temporaryChannelId: string }> {
  const result = await node.fiber.openChannel({
    pubkey: getHubPubkey(),
    funding_amount: ckbToHex(fundingCkb),
    public: true,
  })
  return { temporaryChannelId: result.temporary_channel_id }
}

/**
 * Ensure a ready channel to the hub exists: reuse a ready/opening channel
 * when present, otherwise open a new one and wait for on-chain funding to
 * confirm (ChannelReady). onProgress receives human-readable state lines.
 */
export async function ensureHubChannel(
  node: RunningNode,
  fundingCkb: number,
  onProgress: (line: string) => void,
  timeoutMs = 20 * 60_000,
): Promise<Channel> {
  const hub = getHubPubkey()
  const deadline = Date.now() + timeoutMs
  let opened = false
  let lastState = ''
  // Channels whose funding cell is spent on-chain (closed while this
  // browser was offline). The node may still call them ChannelReady;
  // never reuse them — open a fresh channel instead.
  const deadOutpoints = new Set<string>()
  // A channel whose funding cell is spent can never become ready again,
  // but the node may keep it in a non-Closed state (e.g. ShuttingDown
  // while its closing transaction is rejected because the funding cell
  // is already gone). Track how long a non-ready state persists so a
  // stuck channel is recognised as dead instead of blocking forever.
  let stateSince = Date.now()
  let stateSeen = ''
  while (Date.now() < deadline) {
    const channels = await listChannels(node)
    const channel = channels.find(
      (c) =>
        c.pubkey === hub &&
        !c.state.state_name.includes('Closed') &&
        !deadOutpoints.has(c.channel_outpoint),
    )
    if (channel) {
      const state = channel.state.state_name
      if (state !== lastState) {
        onProgress(
          `Channel ${channel.channel_id.slice(0, 18)}… state: ${state}` +
            (channel.channel_outpoint && channel.channel_outpoint !== '0x'
              ? ` · funding outpoint ${channel.channel_outpoint.slice(0, 26)}…`
              : ''),
        )
        lastState = state
      }
      if (state !== stateSeen) {
        stateSeen = state
        stateSince = Date.now()
      }
      const closing =
        state.includes('ShuttingDown') || state.includes('Closing')
      const stuckNonReady =
        !isChannelReady(channel) && Date.now() - stateSince > 180_000
      if (isChannelReady(channel) || closing || stuckNonReady) {
        if (isChannelReady(channel) && (await isFundingCellLive(channel)))
          return channel
        if (await isFundingCellSpent(channel)) {
          deadOutpoints.add(channel.channel_outpoint)
          onProgress(
            'That channel was closed on-chain while you were away (its funding cell is spent), so payments cannot route through it. Opening a fresh channel — your settled balance is already back in your CKB address.',
          )
          opened = false
          lastState = ''
          stateSeen = ''
          stateSince = Date.now()
        } else if (closing && Date.now() - stateSince < 6_000) {
          onProgress(
            'Your previous channel is closing on-chain. A fresh channel opens as soon as the close settles.',
          )
        }
      }
    } else if (!opened) {
      onProgress(`Opening channel to hub with ${fundingCkb} CKB…`)
      const { temporaryChannelId } = await openChannelToHub(node, fundingCkb)
      onProgress(`Channel opening started (temporary id ${temporaryChannelId.slice(0, 18)}…)`)
      opened = true
    } else if (opened && lastState !== '') {
      // A channel existed and then vanished (abandoned negotiation, e.g.
      // hub could not fund its side). Re-open instead of waiting forever.
      onProgress('Channel negotiation was abandoned — re-opening…')
      opened = false
      lastState = ''
    }
    await sleep(5000)
  }
  throw new Error(`Channel to hub not ready within ${Math.round(timeoutMs / 60000)} minutes`)
}

/** Funding tx hash from a channel outpoint (tx_hash ++ index, 36 bytes). */
export function fundingTxHash(channel: Channel): string | null {
  const outpoint = channel.channel_outpoint
  if (!outpoint || outpoint.length < 66) return null
  return outpoint.slice(0, 66)
}

export function pudgeTxUrl(txHash: string): string {
  return `https://pudge.explorer.nervos.org/transaction/${txHash}`
}

// ---------------------------------------------------------------------------
// Invoices & payments
// ---------------------------------------------------------------------------

function randomPreimageHex(): `0x${string}` {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return `0x${bytesToHex(bytes)}`
}

export interface CreatedInvoice {
  invoiceAddress: string
  paymentHash: string
  amountCkb: number
}

export async function createInvoice(
  node: RunningNode,
  amountCkb: number,
  description: string,
): Promise<CreatedInvoice> {
  const result: InvoiceResult = await node.fiber.newInvoice({
    amount: ckbToHex(amountCkb),
    currency: 'Fibt',
    payment_preimage: randomPreimageHex(),
    description,
    expiry: '0x15180', // 86,400 seconds = 24h
  })
  return {
    invoiceAddress: result.invoice_address,
    paymentHash: result.invoice.data.payment_hash,
    amountCkb,
  }
}

/** Current status of a payment this node sent ('Success' | 'Failed' | in-flight states). */
export async function getPaymentStatus(
  node: RunningNode,
  paymentHash: string,
): Promise<string> {
  const payment = await node.fiber.getPayment({
    payment_hash: paymentHash as `0x${string}`,
  })
  return payment.status
}

export async function getInvoice(
  node: RunningNode,
  paymentHash: string,
): Promise<GetInvoiceResult> {
  return node.fiber.getInvoice({ payment_hash: paymentHash as `0x${string}` })
}

export async function cancelInvoice(
  node: RunningNode,
  paymentHash: string,
): Promise<GetInvoiceResult> {
  return node.fiber.cancelInvoice({ payment_hash: paymentHash as `0x${string}` })
}

export async function parseInvoice(node: RunningNode, invoiceAddress: string) {
  return node.fiber.parseInvoice({ invoice: invoiceAddress })
}

/** Pay an invoice and poll until the payment settles or fails.
 *  Route building can transiently fail right after a channel opens
 *  (graph gossip + liquidity updates take a few seconds to propagate),
 *  so sendPayment is retried for up to 3 minutes before giving up. */
export async function payInvoice(
  node: RunningNode,
  invoiceAddress: string,
  onProgress: (line: string) => void,
  timeoutMs = 5 * 60_000,
  onPaymentReference?: (paymentHash: string) => void,
): Promise<GetPaymentCommandResult> {
  const parsed = await parseInvoice(node, invoiceAddress)
  const paymentHash = parsed.invoice.data.payment_hash
  onProgress(`Sending payment for invoice ${paymentHash.slice(0, 18)}…`)
  // A dropped hub connection (relay reconnect cycle, tab sleep) must
  // not strand a payment: make sure the hub peer is connected before
  // sending, and re-check while the payment is in flight.
  await ensureHubConnected(node).catch(() => {})
  // Orchestration (reference-before-submit, ack interruption, polling
  // interruption) lives in paymentFlow.ts so it is regression-tested
  // directly; this wrapper supplies the node effects.
  return submitAndPollPayment<GetPaymentCommandResult>(paymentHash, {
    onPaymentReference: (hash) => onPaymentReference?.(hash),
    onProgress,
    timeoutMs,
    getPayment: (hash) => node.fiber.getPayment({ payment_hash: hash as `0x${string}` }),
    onPollTick: async () => {
      await ensureHubConnected(node).catch(() => {})
    },
    submit: async () => {
      const routeDeadline = Date.now() + 3 * 60_000
      for (;;) {
        try {
          return await node.fiber.sendPayment({ invoice: invoiceAddress })
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e)
          if (!/no path|route/i.test(message)) throw e
          // Graph pathfinding can miss a freshly-opened channel while
          // gossip settles. The payment link carries a route hint
          // (hub + merchant channel), so build the route explicitly —
          // the same technique Lightning route hints use.
          const hinted = await tryHintedRoute(node, invoiceAddress, onProgress).catch(() => null)
          if (hinted) return hinted
          if (Date.now() >= routeDeadline)
            // No payment was created: definitively not submitted,
            // safe for the caller to retry later.
            throw new DefinitiveSubmissionError(message, e)
          onProgress('Route not ready yet (graph syncing) — retrying in 10s…')
          await sleep(10_000)
        }
      }
    },
  })
}

export interface RouteHint {
  hubPubkey: string
  merchantChannelOutpoint: string
}

let activeRouteHint: RouteHint | null = null

/** Set by the pay page from the payment link's route hint. */
export function setRouteHint(hint: RouteHint | null): void {
  activeRouteHint = hint
}

/**
 * Build an explicit buyer -> hub -> merchant route from the link's route
 * hint and pay with it. Returns null when no hint is available or the
 * explicit route cannot be built.
 */
async function tryHintedRoute(
  node: RunningNode,
  invoiceAddress: string,
  onProgress: (line: string) => void,
): Promise<GetPaymentCommandResult | null> {
  if (!activeRouteHint) return null
  const parsed = await parseInvoice(node, invoiceAddress)
  const payee = parsed.invoice.data.attrs.find(
    (a): a is { PayeePublicKey: string } => 'PayeePublicKey' in a,
  )?.PayeePublicKey
  if (!payee || !parsed.invoice.amount) return null
  const channels = await listChannels(node)
  const hubChannel = findChannel(channels, activeRouteHint.hubPubkey)
  if (!hubChannel || !isChannelReady(hubChannel)) return null
  onProgress('Graph route unavailable — using the link route hint (hub → merchant)…')
  const built = await node.fiber.buildRouter({
    amount: parsed.invoice.amount,
    hops_info: [
      { pubkey: activeRouteHint.hubPubkey, channel_outpoint: hubChannel.channel_outpoint },
      { pubkey: payee, channel_outpoint: activeRouteHint.merchantChannelOutpoint as `0x${string}` },
    ],
  })
  return node.fiber.sendPaymentWithRouter({ invoice: invoiceAddress, router: built.router_hops })
}

/**
 * Translate raw Fiber/node errors into words a merchant or buyer can act
 * on. The raw message is kept in the activity log for debugging; the UI
 * shows this version. Order matters: specific causes first.
 */
export function friendlyPaymentError(raw: string): string {
  const m = raw.toLowerCase()
  if (/cancel/.test(m))
    return 'This payment link was paused by the seller, so its invoice was cancelled. Ask the seller to resume the link, then pay the new link.'
  if (/expired|expiry/.test(m))
    return 'This invoice has expired. Ask the seller for a fresh payment link.'
  if (/already exists|already paid|session.*success|duplicate/.test(m))
    return 'This invoice was already paid — paying twice is blocked, and you were not charged again.'
  if (/insufficient|not enough|balance|liquidity|amount exceeds/.test(m))
    return 'Your payment channel does not hold enough CKB for this payment. Top up the channel (or open a bigger one) and try again.'
  if (/no path|route|pathfind/.test(m))
    return 'No payment route is available right now — the network graph may still be syncing, or the hub has no liquidity toward the seller. Wait a minute and try again.'
  if (/channel.*not.*ready|no channel|channel.*closed/.test(m))
    return 'Your payment channel is not ready yet. Channel setup confirms on-chain and usually takes a few minutes.'
  if (/parse|invalid invoice|decode/.test(m))
    return 'This payment link looks invalid or incomplete. Ask the seller to copy the full link again.'
  if (/timeout|timed out|network|fetch|connect/.test(m))
    return 'The payment node could not reach the network. Check your connection and try again — no payment was sent.'
  return 'The payment did not settle. No CKB left your channel for this attempt — check the activity log below, then try again.'
}

/** Poll an invoice until it reaches the wanted status (or timeout). */
export async function waitInvoiceStatus(
  node: RunningNode,
  paymentHash: string,
  wanted: string[],
  onProgress: (line: string) => void,
  timeoutMs = 5 * 60_000,
): Promise<GetInvoiceResult> {
  const deadline = Date.now() + timeoutMs
  let last = ''
  for (;;) {
    const invoice = await getInvoice(node, paymentHash)
    if (invoice.status !== last) {
      onProgress(`Invoice status: ${invoice.status}`)
      last = invoice.status
    }
    if (wanted.includes(invoice.status)) return invoice
    if (Date.now() >= deadline) return invoice
    await sleep(3000)
  }
}

// ---------------------------------------------------------------------------
// Network graph (evidence / liquidity inspection)
// ---------------------------------------------------------------------------

export async function graphNodes(node: RunningNode): Promise<GraphNodesResult> {
  return node.fiber.graphNodes({ limit: '0x64' })
}

export async function graphChannels(node: RunningNode): Promise<GraphChannelsResult> {
  return node.fiber.graphChannels({ limit: '0x64' })
}
