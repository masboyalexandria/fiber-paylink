// Submission/polling orchestration with injected effects, so the
// interruption paths can be regression-tested directly (follow-up
// consideration 3 from the independent review retest, 15 Dec 2026):
//   - interrupted submission acknowledgment: the payment reference is
//     handed to the caller BEFORE submission is attempted, so a lost
//     ack leaves a persisted pending reference to reconcile — never a
//     silent gap that invites a duplicate payment.
//   - polling interruption: transient status-check failures keep the
//     last known in-flight status and retry until the deadline.
//   - recovery: a persisted pending reference reconciles against the
//     node's word (Success -> paid, Failed -> failed, unreachable ->
//     stays pending and keeps blocking resubmission).

export interface PaymentSnapshot {
  status: string
}

export interface SubmitAndPollDeps<P extends PaymentSnapshot> {
  /** Attempt submission; resolves with the node's payment snapshot. */
  submit: () => Promise<P>
  /** Read current status for a payment hash. */
  getPayment: (paymentHash: string) => Promise<P>
  /** Persist intent + reference. Called before submit() is attempted. */
  onPaymentReference: (paymentHash: string) => void
  onProgress?: (line: string) => void
  /** Periodic liveness hook while polling (e.g. hub reconnect). */
  onPollTick?: (polls: number) => Promise<void>
  sleep?: (ms: number) => Promise<void>
  now?: () => number
  pollIntervalMs?: number
  timeoutMs?: number
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Error thrown when submission was attempted but its acknowledgment
 *  was interrupted: the payment may or may not exist on the node, so
 *  the outcome is unknown and must be reconciled from the persisted
 *  reference rather than retried blindly. */
export class SubmissionAckInterruptedError extends Error {
  readonly paymentHash: string
  readonly cause: unknown
  constructor(paymentHash: string, cause: unknown) {
    super(
      `Submission acknowledgment interrupted for payment ${paymentHash}; ` +
        'outcome unknown — reconcile the persisted reference before any retry',
    )
    this.name = 'SubmissionAckInterruptedError'
    this.paymentHash = paymentHash
    this.cause = cause
  }
}

/** Thrown by a submit attempt that definitively did not submit
 *  (e.g. no route could be built before any payment was created).
 *  Unlike an interrupted ack, this is safe to retry. */
export class DefinitiveSubmissionError extends Error {
  readonly cause: unknown
  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = 'DefinitiveSubmissionError'
    this.cause = cause
  }
}

export async function submitAndPollPayment<P extends PaymentSnapshot>(
  paymentHash: string,
  deps: SubmitAndPollDeps<P>,
): Promise<P> {
  const sleep = deps.sleep ?? defaultSleep
  const now = deps.now ?? Date.now
  const pollIntervalMs = deps.pollIntervalMs ?? 3000
  const timeoutMs = deps.timeoutMs ?? 5 * 60_000

  // Persist intent + reference before attempting submission: if the
  // ack is interrupted (tab crash, RPC drop, reload), the dashboard
  // still holds the reference and blocks a duplicate.
  deps.onPaymentReference(paymentHash)

  let payment: P
  try {
    payment = await deps.submit()
  } catch (e) {
    if (e instanceof DefinitiveSubmissionError) throw e
    throw new SubmissionAckInterruptedError(paymentHash, e)
  }
  deps.onProgress?.(`Payment status: ${payment.status}`)

  const deadline = now() + timeoutMs
  let polls = 0
  while (payment.status !== 'Success' && payment.status !== 'Failed' && now() < deadline) {
    await sleep(pollIntervalMs)
    try {
      payment = await deps.getPayment(paymentHash)
    } catch {
      // Transient interruption: keep last known in-flight status.
      deps.onProgress?.('Status check interrupted — retrying…')
      continue
    }
    deps.onProgress?.(`Payment status: ${payment.status}`)
    polls++
    if (polls % 10 === 0 && payment.status !== 'Success' && payment.status !== 'Failed') {
      await deps.onPollTick?.(polls).catch(() => {})
    }
  }
  return payment
}

export type FeeReconciliation = 'paid' | 'failed' | 'pending'

/** Reconcile a persisted pending fee reference against the node.
 *  An unreachable node leaves the fee pending (resubmission stays
 *  blocked) — recovery never guesses. */
export async function reconcilePendingFee(
  paymentHash: string,
  getPaymentStatus: (paymentHash: string) => Promise<string>,
): Promise<FeeReconciliation> {
  try {
    const status = await getPaymentStatus(paymentHash)
    if (status === 'Success') return 'paid'
    if (status === 'Failed') return 'failed'
    return 'pending'
  } catch {
    return 'pending'
  }
}
