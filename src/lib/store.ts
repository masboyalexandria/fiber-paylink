// Merchant store for Fiber PayLink: payment links, sales history and the
// 1% platform fee. Persisted in localStorage (demo scope: one merchant
// browser = one shop; the Fiber node keys persist the same way).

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
}

const LINKS_KEY = 'fiber-paylink:merchant:links'
const NAME_KEY = 'fiber-paylink:merchant:name'

export const FEE_RATE = 0.01

export function feeFor(priceCkb: number): number {
  return Math.round(priceCkb * FEE_RATE * 1e8) / 1e8
}

export function loadMerchantName(): string {
  return localStorage.getItem(NAME_KEY) ?? 'Mas Boy Store'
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

export function saveLinks(links: MerchantLink[]): void {
  localStorage.setItem(LINKS_KEY, JSON.stringify(links))
}
