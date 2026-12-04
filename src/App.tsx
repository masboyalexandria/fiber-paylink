// Day 1 (4 Dec 2026): node verification panel is live. Seller dashboard,
// payment links and buyer pay page land in the 8–12 Dec build (PLAN.md).
import NodeStatus from './components/NodeStatus'
import SellerDashboard from './components/SellerDashboard'
import PayPage from './components/PayPage'

function App() {
  const isPayView =
    window.location.hash.startsWith('#/pay') ||
    new URLSearchParams(window.location.search).has('invoice')

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', maxWidth: 720 }}>
      <h1>Fiber PayLink</h1>
      <p>
        Payment links for micro-sellers on Fiber Network. Build window: 4–18 Dec 2026.
        Cross-origin isolated: <strong>{String(window.crossOriginIsolated)}</strong>
      </p>
      {isPayView ? (
        <PayPage />
      ) : (
        <>
          <NodeStatus />
          <SellerDashboard />
        </>
      )}
    </main>
  )
}

export default App
