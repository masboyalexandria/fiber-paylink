// Fee-payment guards (remediation of independent review findings
// FS-008/FS-009, 15 Dec 2026). Pure functions so the exact cases the
// reviewer reproduced in isolation can be retested without a node.

export interface FeeSaleState {
  status: 'active' | 'paused' | 'paid'
  feeStatus?: 'pending' | 'paid' | 'failed'
  feePaymentHash?: string
}

/** FS-008: a fee may be paid only for a settled sale whose fee is not
 *  already paid and not already in flight. Enforced in the payment
 *  action itself, not only by hiding the button in the UI. */
export function feeEligibility(link: FeeSaleState): { ok: true } | { ok: false; reason: string } {
  if (link.status !== 'paid') return { ok: false, reason: 'sale is not settled yet' }
  if (link.feeStatus === 'paid') return { ok: false, reason: 'fee already paid' }
  if (link.feeStatus === 'pending' && link.feePaymentHash)
    return { ok: false, reason: 'fee payment already in flight' }
  return { ok: true }
}

/** FS-008: atomic per-sale in-flight guard. JS runs this check-and-add
 *  synchronously, so two concurrent calls for the same sale cannot both
 *  pass before either awaits. */
export class InFlightGuard {
  private active = new Set<string>()
  tryAcquire(id: string): boolean {
    if (this.active.has(id)) return false
    this.active.add(id)
    return true
  }
  release(id: string): void {
    this.active.delete(id)
  }
}

export interface ParsedFeeInvoice {
  amountHex: string | null | undefined
  payeePubkey: string | null | undefined
}

/** FS-009: the pasted fee invoice must be for exactly the expected 1%
 *  fee (integer shannons) and payable to the trusted platform/hub
 *  identity — anything else is rejected before submission. */
export function validateFeeInvoice(
  parsed: ParsedFeeInvoice,
  expectedFeeCkb: number,
  trustedPayeePubkey: string,
): { ok: true } | { ok: false; reason: string } {
  if (!parsed.amountHex) return { ok: false, reason: 'fee invoice has no amount' }
  const amountShannons = BigInt(parsed.amountHex)
  const expectedShannons = BigInt(Math.round(expectedFeeCkb * 1e8))
  if (amountShannons !== expectedShannons)
    return {
      ok: false,
      reason: `fee invoice amount ${amountShannons} shannons != expected ${expectedShannons} shannons (1%)`,
    }
  if (!parsed.payeePubkey) return { ok: false, reason: 'fee invoice has no payee' }
  if (parsed.payeePubkey.toLowerCase() !== trustedPayeePubkey.toLowerCase())
    return { ok: false, reason: 'fee invoice payee is not the platform identity' }
  return { ok: true }
}
