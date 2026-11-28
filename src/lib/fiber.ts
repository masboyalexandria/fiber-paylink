// TODO (build window 4-18 Dec 2026): Fiber node lifecycle wrapper.
// Uses @nervosnetwork/fiber-js (WASM node in the browser).
// Planned API:
//   startNode() -> { fiber, nodeInfo }   // loads /fiber-config/testnet.yml,
//                                        // randomSecretKey x2, fiber.start(...)
//   connectPublicPeer(fiber)             // WSS to bottle.fiber.channel
//   openChannelIfNeeded(fiber, peerPubkey, fundingAmountCkB)
//   createInvoice(fiber, amountCkB, description) -> invoice string
//   payInvoice(fiber, invoice) -> payment result (poll getPayment -> Success)
//   getInvoiceStatus(fiber, invoice) -> for the seller dashboard PAID polling
// Keys must be persisted (localStorage/IndexedDB) so the seller keeps one
// identity across refreshes. See Fiber docs:
// https://www.fiber.world/docs/quick-start/run-a-node/fiberjs
export {}
