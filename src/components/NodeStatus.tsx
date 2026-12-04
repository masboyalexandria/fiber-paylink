import { useCallback, useEffect, useRef, useState } from 'react'
import {
  startNode,
  stopNode,
  getNodeInfo,
  getPeers,
  connectPublicPeer,
  getCkbBalanceCkb,
  getBootPeers,
  type Identity,
  type RunningNode,
} from '../lib/fiber'
import type { NodeInfoResult, ListPeerResult } from '@nervosnetwork/fiber-js'

type Phase = 'idle' | 'starting' | 'running' | 'error'

declare global {
  interface Window {
    __fiberDay1?: {
      crossOriginIsolated: boolean
      phase: Phase
      nodeInfo: NodeInfoResult | null
      peers: ListPeerResult | null
      ckbAddress: string | null
      ckbBalance: number | null
      error: string | null
    }
  }
}

export default function NodeStatus() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [identity, setIdentity] = useState<Identity>('seller')
  const [nodeInfo, setNodeInfo] = useState<NodeInfoResult | null>(null)
  const [peers, setPeers] = useState<ListPeerResult | null>(null)
  const [ckbAddress, setCkbAddress] = useState<string | null>(null)
  const [ckbBalance, setCkbBalance] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const nodeRef = useRef<RunningNode | null>(null)

  const publish = useCallback(
    (patch: Partial<NonNullable<Window['__fiberDay1']>>) => {
      window.__fiberDay1 = {
        crossOriginIsolated: window.crossOriginIsolated,
        phase,
        nodeInfo,
        peers,
        ckbAddress,
        ckbBalance,
        error,
        ...patch,
      }
    },
    [phase, nodeInfo, peers, ckbAddress, ckbBalance, error],
  )

  const refresh = useCallback(async () => {
    const node = nodeRef.current
    if (!node) return
    const [info, peerList] = await Promise.all([getNodeInfo(node), getPeers(node)])
    setNodeInfo(info)
    setPeers(peerList)
    publish({ nodeInfo: info, peers: peerList, phase: 'running', ckbAddress: node.ckbAddress })
  }, [publish])

  const start = useCallback(async () => {
    setPhase('starting')
    setError(null)
    publish({ phase: 'starting', error: null })
    try {
      const node = await startNode(identity)
      nodeRef.current = node
      setCkbAddress(node.ckbAddress)
      setPhase('running')
      const [info, peerList, balance] = await Promise.all([
        getNodeInfo(node),
        getPeers(node),
        getCkbBalanceCkb(node.ckbAddress).catch(() => null),
      ])
      setNodeInfo(info)
      setPeers(peerList)
      setCkbBalance(balance)
      publish({
        phase: 'running',
        nodeInfo: info,
        peers: peerList,
        ckbAddress: node.ckbAddress,
        ckbBalance: balance,
      })
      // Connect to the first public WSS peer, then re-read the peer list.
      await connectPublicPeer(node, getBootPeers()[0]).catch((e) => {
        console.warn('connectPeer failed', e)
      })
      await new Promise((r) => setTimeout(r, 5000))
      await refresh()
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setError(message)
      setPhase('error')
      publish({ phase: 'error', error: message })
    }
  }, [identity, publish, refresh])

  const stop = useCallback(async () => {
    if (nodeRef.current) {
      await stopNode(nodeRef.current).catch(() => undefined)
      nodeRef.current = null
    }
    setPhase('idle')
    setNodeInfo(null)
    setPeers(null)
    publish({ phase: 'idle', nodeInfo: null, peers: null })
  }, [publish])

  useEffect(() => {
    publish({})
    const params = new URLSearchParams(window.location.search)
    const id = params.get('identity')
    if (id === 'buyer' || id === 'seller') setIdentity(id)
    if (params.get('autostart') === '1') {
      const t = setTimeout(() => void start(), 300)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section>
      <h2>Node verification (Day 1)</h2>
      <p>
        crossOriginIsolated: <strong>{String(window.crossOriginIsolated)}</strong> · status:{' '}
        <strong>{phase}</strong>
      </p>
      <p>
        Identity:{' '}
        <select
          value={identity}
          onChange={(e) => setIdentity(e.target.value as Identity)}
          disabled={phase === 'running' || phase === 'starting'}
        >
          <option value="seller">seller</option>
          <option value="buyer">buyer</option>
        </select>{' '}
        <button onClick={() => void start()} disabled={phase === 'running' || phase === 'starting'}>
          Start node
        </button>{' '}
        <button onClick={() => void refresh()} disabled={phase !== 'running'}>
          Refresh peers
        </button>{' '}
        <button onClick={() => void stop()} disabled={phase !== 'running'}>
          Stop
        </button>
      </p>
      {error && <p style={{ color: 'crimson' }}>Error: {error}</p>}
      {ckbAddress && (
        <p>
          CKB testnet address ({identity}): <code>{ckbAddress}</code>
          <br />
          Balance: {ckbBalance === null ? '…' : `${ckbBalance.toLocaleString()} CKB`} — need testnet
          CKB? Claim free from{' '}
          <a href="https://faucet.nervos.org" target="_blank" rel="noreferrer">
            faucet.nervos.org
          </a>
        </p>
      )}
      {nodeInfo && (
        <>
          <h3>nodeInfo</h3>
          <pre style={{ overflowX: 'auto', fontSize: 12 }}>{JSON.stringify(nodeInfo, null, 2)}</pre>
        </>
      )}
      {peers && (
        <>
          <h3>listPeers ({peers.peers.length})</h3>
          <pre style={{ overflowX: 'auto', fontSize: 12 }}>{JSON.stringify(peers, null, 2)}</pre>
        </>
      )}
    </section>
  )
}
