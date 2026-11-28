// SCAFFOLDING ONLY — product code is built in the 4–18 Dec 2026 window.
// See README.md and PLAN.md.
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
        Payment links for micro-sellers on Fiber Network — scaffolding only.
        Build window: 4–18 Dec 2026. Cross-origin isolated:{' '}
        <strong>{String(window.crossOriginIsolated)}</strong>
      </p>
      {isPayView ? <PayPage /> : <SellerDashboard />}
    </main>
  )
}

export default App
