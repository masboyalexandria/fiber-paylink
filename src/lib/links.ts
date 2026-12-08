// Payment-link encode/decode for Fiber PayLink.
// A link is an ordinary URL a merchant can paste anywhere (chat, social
// bio, QR). Opening it shows the product page; the Fiber invoice inside
// is what actually gets paid. Format:
//   <origin><path>#/pay?invoice=<fibt1…>&item=<name>&amount=<ckb>&merchant=<name>

export interface PaymentLinkData {
  invoice: string
  item: string
  amountCkb: number
  merchant: string
  paymentHash?: string
  /** Route hint: hub pubkey + merchant's channel outpoint to that hub.
   *  Lets the buyer's node build an explicit route even before gossip
   *  has propagated the merchant's channel (Lightning-style hint). */
  hubPubkey?: string
  merchantChannelOutpoint?: string
}

export function buildPaymentLink(data: PaymentLinkData): string {
  const params = new URLSearchParams({
    invoice: data.invoice,
    item: data.item,
    amount: String(data.amountCkb),
    merchant: data.merchant,
  })
  if (data.paymentHash) params.set('hash', data.paymentHash)
  if (data.hubPubkey) params.set('hub', data.hubPubkey)
  if (data.merchantChannelOutpoint) params.set('chan', data.merchantChannelOutpoint)
  // Keep harness overrides (?rpc=&peer=) out of shared links: production
  // links always use the default public endpoints.
  return `${window.location.origin}${window.location.pathname}#/pay?${params.toString()}`
}

export function parsePaymentLink(): PaymentLinkData | null {
  const hashQuery = window.location.hash.includes('?')
    ? window.location.hash.slice(window.location.hash.indexOf('?') + 1)
    : ''
  const fromHash = new URLSearchParams(hashQuery)
  const fromSearch = new URLSearchParams(window.location.search)
  const get = (key: string) => fromHash.get(key) ?? fromSearch.get(key)
  const invoice = get('invoice')
  if (!invoice) return null
  return {
    invoice,
    item: get('item') ?? 'Product',
    amountCkb: Number(get('amount') ?? '0'),
    merchant: get('merchant') ?? 'Merchant',
    paymentHash: get('hash') ?? undefined,
    hubPubkey: get('hub') ?? undefined,
    merchantChannelOutpoint: get('chan') ?? undefined,
  }
}
