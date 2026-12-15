// Merchant store for Fiber PayLink: payment links, sales history and the
// 1% platform fee. Persisted in localStorage (demo scope: one merchant
// browser = one shop; the Fiber node keys persist the same way).

import { mergeLinkStates } from './paymentState'

export interface MerchantLink {
  id: string
  item: string
  priceCkb: number
  invoice: string
  paymentHash: string
  /** active: payable · paused: invoice cancelled · paid: settled */
  status: 'active' | 'paused' | 'paid'
  createdAt: string
  paidAt?: string
  /** 1% platform fee, settled as its own Fiber payment after the sale. */
  feeCkb?: number
  feePaymentHash?: string
  feeStatus?: 'pending' | 'paid' | 'failed'
  /** Last local modification (ISO); merge-on-save uses it so a stale
   *  dashboard instance cannot overwrite newer payment state. */
  updatedAt?: string
}

export const LINKS_KEY = 'fiber-paylink:merchant:links'
const NAME_KEY = 'fiber-paylink:merchant:name'

export const FEE_RATE = 0.01

export function feeFor(priceCkb: number): number {
  return Math.round(priceCkb * FEE_RATE * 1e8) / 1e8
}

export function loadMerchantName(): string {
  return localStorage.getItem(NAME_KEY) ?? 'My Shop'
}

export function saveMerchantName(name: string): void {
  localStorage.setItem(NAME_KEY, name)
}

export function loadLinks(): MerchantLink[] {
  try {
    const raw = localStorage.getItem(LINKS_KEY)
    return raw ? (JSON.parse(raw) as MerchantLink[]) : []
  } catch {
    return []
  }
}

export function saveLinks(links: MerchantLink[]): MerchantLink[] {
  // Merge with whatever another dashboard instance persisted since
  // this instance loaded, so terminal/in-flight payment state is
  // never erased by a stale copy. Returns the merged truth.
  const merged = mergeLinkStates(loadLinks(), links)
  localStorage.setItem(LINKS_KEY, JSON.stringify(merged))
  return merged
}
