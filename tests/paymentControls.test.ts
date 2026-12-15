// Direct behavioral regression tests for the three follow-up
// considerations from the independent review retest (15 Dec 2026,
// commit 73c07b7 retest 8/8 PASS):
//   1. trusted platform identity isolated from test-only URL overrides
//   2. payment-state consistency across dashboard instances / reloads
//   3. interrupted submission ack + polling interruption + recovery
// Run: node --test tests/paymentControls.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trustedPlatformPubkey, isTrustedPlatformPubkey } from '../src/lib/platformIdentity.ts'
import { validateFeeInvoice, feeEligibility } from '../src/lib/feeGuard.ts'
import {
  mergeLinkStates,
  acquireFeeLease,
  releaseFeeLease,
  type LeaseStorage,
} from '../src/lib/paymentState.ts'
import {
  submitAndPollPayment,
  reconcilePendingFee,
  SubmissionAckInterruptedError,
  DefinitiveSubmissionError,
} from '../src/lib/paymentFlow.ts'

const PINNED = '024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042'
const ATTACKER = '02' + 'ff'.repeat(32)
const feeHex = (ckb: number) => '0x' + BigInt(Math.round(ckb * 1e8)).toString(16)

// --- 1. Identity isolation from URL overrides ---

test('1a ?hub= override cannot redefine the trusted platform identity', () => {
  const urlParams = new URLSearchParams(`hub=${ATTACKER}&rpc=https://evil.example&peer=/dns4/evil`)
  assert.equal(trustedPlatformPubkey({ pinnedPubkey: PINNED, urlParams }), PINNED)
  assert.equal(isTrustedPlatformPubkey(ATTACKER, { pinnedPubkey: PINNED, urlParams }), false)
  assert.equal(isTrustedPlatformPubkey(PINNED, { pinnedPubkey: PINNED, urlParams }), true)
})

test('1b build-time identity wins, URL override still ignored', () => {
  const buildTime = '02' + 'aa'.repeat(32)
  const urlParams = new URLSearchParams(`hub=${ATTACKER}`)
  assert.equal(
    trustedPlatformPubkey({ buildTimePubkey: buildTime, pinnedPubkey: PINNED, urlParams }),
    buildTime,
  )
})

test('1c fee invoice to the override identity is rejected under a crafted URL', () => {
  const urlParams = new URLSearchParams(`hub=${ATTACKER}`)
  const trusted = trustedPlatformPubkey({ pinnedPubkey: PINNED, urlParams })
  assert.equal(
    validateFeeInvoice({ amountHex: feeHex(0.5), payeePubkey: ATTACKER }, 0.5, trusted).ok,
    false,
  )
  assert.equal(
    validateFeeInvoice({ amountHex: feeHex(0.5), payeePubkey: PINNED }, 0.5, trusted).ok,
    true,
  )
})

// --- 2. Cross-instance / reload state consistency ---

const base = { id: 'sale-1', status: 'paid' as const }

test('2a stale instance cannot erase a persisted in-flight fee reference', () => {
  const stored = [{ ...base, feeStatus: 'pending' as const, feePaymentHash: '0xfee', updatedAt: '2026-12-15T10:00:00Z' }]
  const stale = [{ ...base, feeStatus: 'pending' as const, updatedAt: '2026-12-15T09:00:00Z' }]
  const merged = mergeLinkStates(stored, stale)
  assert.equal(merged[0].feePaymentHash, '0xfee')
  // And eligibility on the merged state blocks a duplicate fee.
  assert.equal(feeEligibility(merged[0]).ok, false)
})

test('2b terminal fee-paid and sale-paid states are never downgraded', () => {
  const stored = [{ ...base, feeStatus: 'paid' as const, feePaymentHash: '0xfee', updatedAt: '2026-12-15T09:00:00Z' }]
  const staleNewer = [{ id: 'sale-1', status: 'active' as const, feeStatus: 'failed' as const, updatedAt: '2026-12-15T11:00:00Z' }]
  const merged = mergeLinkStates(stored, staleNewer)
  assert.equal(merged[0].status, 'paid')
  assert.equal(merged[0].feeStatus, 'paid')
})

test('2c pending -> failed resolution (newer) wins and re-enables retry', () => {
  const stored = [{ ...base, feeStatus: 'pending' as const, feePaymentHash: '0xfee', updatedAt: '2026-12-15T10:00:00Z' }]
  const resolved = [{ ...base, feeStatus: 'failed' as const, feePaymentHash: '0xfee', updatedAt: '2026-12-15T10:05:00Z' }]
  const merged = mergeLinkStates(stored, resolved)
  assert.equal(merged[0].feeStatus, 'failed')
  assert.equal(feeEligibility(merged[0]).ok, true)
})

function fakeStorage(): LeaseStorage & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  }
}

test('2d cross-instance lease admits one dashboard, blocks the other, expires', () => {
  const storage = fakeStorage()
  const t0 = 1_000_000
  assert.equal(acquireFeeLease(storage, 'sale-1', 'tab-a', t0), true)
  assert.equal(acquireFeeLease(storage, 'sale-1', 'tab-b', t0 + 1000), false)
  // Owner re-acquiring (same instance) is fine.
  assert.equal(acquireFeeLease(storage, 'sale-1', 'tab-a', t0 + 2000), true)
  releaseFeeLease(storage, 'sale-1', 'tab-a')
  assert.equal(acquireFeeLease(storage, 'sale-1', 'tab-b', t0 + 3000), true)
  // A crashed tab's lease expires and can be taken over.
  assert.equal(acquireFeeLease(storage, 'sale-1', 'tab-c', t0 + 3000 + 16 * 60_000), true)
})

// --- 3. Interrupted ack / polling interruption / recovery ---

const noSleep = async () => {}

test('3a reference is persisted before submission; interrupted ack keeps it reconcilable', async () => {
  const order: string[] = []
  await assert.rejects(
    submitAndPollPayment('0xhash', {
      onPaymentReference: (h) => order.push(`persist:${h}`),
      submit: async () => {
        order.push('submit')
        throw new Error('RPC connection dropped')
      },
      getPayment: async () => ({ status: 'Success' }),
      sleep: noSleep,
    }),
    (e: unknown) =>
      e instanceof SubmissionAckInterruptedError && e.paymentHash === '0xhash',
  )
  assert.deepEqual(order, ['persist:0xhash', 'submit'])
})

test('3b definitive non-submission is distinguishable and retryable', async () => {
  await assert.rejects(
    submitAndPollPayment('0xhash', {
      onPaymentReference: () => {},
      submit: async () => {
        throw new DefinitiveSubmissionError('no path found')
      },
      getPayment: async () => ({ status: 'Success' }),
      sleep: noSleep,
    }),
    (e: unknown) => e instanceof DefinitiveSubmissionError,
  )
})

test('3c polling interruption retries with last known status until settlement', async () => {
  let calls = 0
  const result = await submitAndPollPayment('0xhash', {
    onPaymentReference: () => {},
    submit: async () => ({ status: 'Inflight' }),
    getPayment: async () => {
      calls++
      if (calls <= 2) throw new Error('RPC interrupted')
      return { status: 'Success' }
    },
    sleep: noSleep,
  })
  assert.equal(result.status, 'Success')
  assert.equal(calls, 3)
})

test('3d polling deadline returns in-flight status instead of losing context', async () => {
  let t = 0
  const result = await submitAndPollPayment('0xhash', {
    onPaymentReference: () => {},
    submit: async () => ({ status: 'Inflight' }),
    getPayment: async () => {
      throw new Error('node unreachable')
    },
    sleep: async (ms) => {
      t += ms
    },
    now: () => t,
    pollIntervalMs: 3000,
    timeoutMs: 9000,
  })
  assert.equal(result.status, 'Inflight')
})

test('3e recovery reconciles persisted pending reference; unreachable stays pending', async () => {
  assert.equal(await reconcilePendingFee('0xhash', async () => 'Success'), 'paid')
  assert.equal(await reconcilePendingFee('0xhash', async () => 'Failed'), 'failed')
  assert.equal(await reconcilePendingFee('0xhash', async () => 'Inflight'), 'pending')
  assert.equal(
    await reconcilePendingFee('0xhash', async () => {
      throw new Error('node unreachable')
    }),
    'pending',
  )
})
