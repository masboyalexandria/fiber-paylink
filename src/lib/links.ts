// TODO (build window 4-18 Dec 2026): payment-link encode/decode.
// Link format: <origin>/#/pay?invoice=<fibt1...>&item=<name>&amount=<ckb>
// The buyer page reads the params, starts its Fiber node and pays.
// Keep it dependency-free (URLSearchParams only).
export {}
