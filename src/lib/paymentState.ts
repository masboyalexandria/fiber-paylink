// Payment-state consistency across dashboard instances and reloads
// (follow-up consideration 2 from the independent review retest,
// 15 Dec 2026).
//
// The merchant store lives in localStorage, shared by every dashboard
// tab of the same browser, but each tab keeps its own in-memory copy.
// Without reconciliation a stale tab could overwrite the whole array
// and erase a fee payment reference another tab just persisted —
// re-enabling a duplicate fee. Two mechanisms close that:
//   1. merge-on-save: terminal states (sale paid, fee paid) can never
//      be downgraded by a stale copy; otherwise the newer updatedAt
//      wins per link.
//   2. a cross-instance fee lease in shared storage, so two tabs
//      cannot both enter the fee submission path for the same sale
//      (the in-memory InFlightGuard only covers one instance).

export interface LinkPaymentState {
  id: string
  status: 'active' | 'paused' | 'paid'
  feeStatus?: 'pending' | 'paid' | 'failed'
  feePaymentHash?: string
  updatedAt?: string
}

/** Pick the surviving copy of one link when two instances disagree. */
export function mergeLinkState<T extends LinkPaymentState>(a: T, b: T): T {
  // Terminal sale state: once settled, a stale active/paused copy
  // must not resurrect the link as payable.
  if (a.status === 'paid' && b.status !== 'paid') return a
  if (b.status === 'paid' && a.status !== 'paid') return b
  // Terminal fee state: once the fee is paid, nothing downgrades it.
  if (a.feeStatus === 'paid' && b.feeStatus !== 'paid') return a
  if (b.feeStatus === 'paid' && a.feeStatus !== 'paid') return b
  // A persisted in-flight fee reference must survive a stale copy
  // that predates the submission (that copy would re-enable paying).
  const aInFlight = a.feeStatus === 'pending' && !!a.feePaymentHash
  const bInFlight = b.feeStatus === 'pending' && !!b.feePaymentHash
  if (aInFlight && !bInFlight && b.feeStatus !== 'failed') return a
  if (bInFlight && !aInFlight && a.feeStatus !== 'failed') return b
  // Otherwise (including pending -> failed resolution) newest wins.
  const at = a.updatedAt ?? ''
  const bt = b.updatedAt ?? ''
  return bt > at ? b : a
}

/** Merge two full link arrays (stored vs incoming) by link id. */
export function mergeLinkStates<T extends LinkPaymentState>(stored: T[], incoming: T[]): T[] {
  const byId = new Map<string, T>()
  for (const link of stored) byId.set(link.id, link)
  for (const link of incoming) {
    const existing = byId.get(link.id)
    byId.set(link.id, existing ? mergeLinkState(existing, link) : link)
  }
  // Keep the incoming order first (it is the acting instance's view),
  // then any links only the stored copy knew about.
  const seen = new Set<string>()
  const out: T[] = []
  for (const link of [...incoming, ...stored]) {
    if (seen.has(link.id)) continue
    seen.add(link.id)
    out.push(byId.get(link.id) as T)
  }
  return out
}

// --- Cross-instance fee lease (shared storage) ---

export interface LeaseStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface FeeLease {
  owner: string
  expiresAt: number
}

export const FEE_LEASE_TTL_MS = 15 * 60_000

function leaseKey(saleId: string): string {
  return `fiber-paylink:fee-lease:${saleId}`
}

function readLease(storage: LeaseStorage, saleId: string): FeeLease | null {
  try {
    const raw = storage.getItem(leaseKey(saleId))
    return raw ? (JSON.parse(raw) as FeeLease) : null
  } catch {
    return null
  }
}

/** Try to take the fee-submission lease for a sale. Returns false when
 *  another dashboard instance holds a live lease. An expired lease
 *  (crashed/closed tab) may be taken over; the persisted payment
 *  reference still blocks resubmission in that case. */
export function acquireFeeLease(
  storage: LeaseStorage,
  saleId: string,
  owner: string,
  now: number = Date.now(),
  ttlMs: number = FEE_LEASE_TTL_MS,
): boolean {
  const existing = readLease(storage, saleId)
  if (existing && existing.owner !== owner && existing.expiresAt > now) return false
  storage.setItem(leaseKey(saleId), JSON.stringify({ owner, expiresAt: now + ttlMs }))
  // Read back: if another instance wrote in the same instant, only
  // the surviving owner proceeds.
  return readLease(storage, saleId)?.owner === owner
}

export function releaseFeeLease(storage: LeaseStorage, saleId: string, owner: string): void {
  if (readLease(storage, saleId)?.owner === owner) storage.removeItem(leaseKey(saleId))
}
