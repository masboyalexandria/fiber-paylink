// Fiber node lifecycle wrapper — Day 1 verification build (4 Dec 2026).
// Boots the fiber-js WASM node in the browser, connects to a public
// testnet WSS peer, and exposes nodeInfo/listPeers for verification.
// Channel/invoice/payment flows land in the 8–9 Dec build (see PLAN.md).
import { Fiber, randomSecretKey } from '@nervosnetwork/fiber-js'
import type { NodeInfoResult, ListPeerResult } from '@nervosnetwork/fiber-js'
import { parseDocument } from 'yaml'
import { ccc } from '@ckb-ccc/core'

export const CKB_RPC_URL = 'https://testnet.ckbapp.dev/'

/** Endpoint overrides for local test harnesses (e.g. ?rpc=…&peer=…).
 *  Production defaults are used when no override is present. */
function endpointOverrides(): { rpcUrl: string; peers: string[] } {
  const params = new URLSearchParams(window.location.search)
  const rpc = params.get('rpc')
  const peer = params.get('peer')
  return {
    rpcUrl: rpc ?? CKB_RPC_URL,
    peers: peer ? [peer] : PUBLIC_WSS_PEERS,
  }
}

// Public testnet WSS peers (fiber-js 0.10.1 README example; same peer IDs
// as the TCP bootnodes in public/fiber-config/testnet.yml).
export const PUBLIC_WSS_PEERS = [
  '/dns4/thrall.fiber.channel/tcp/443/wss/p2p/Qmes1EBD4yNo9Ywkfe6eRw9tG1nVNGLDmMud1xJMsoYFKy',
  '/dns4/onyxia.fiber.channel/tcp/443/wss/p2p/QmdyQWjPtbK4NWWsvy8s69NGJaQULwgeQDT5ZpNDrTNaeV',
]

export type Identity = 'seller' | 'buyer'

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

export async function connectPublicPeer(node: RunningNode, address: string): Promise<void> {
  const addrType = address.includes('/wss/') ? 'wss' : 'ws'
  await node.fiber.connectPeer({ address, save: true, addr_type: addrType })
}

export async function getCkbBalanceCkb(address: string): Promise<number> {
  const client = new ccc.ClientPublicTestnet({ url: CKB_RPC_URL })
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
