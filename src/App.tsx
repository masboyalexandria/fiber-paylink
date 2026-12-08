// Fiber PayLink — payment links for small merchants and creators.
// Merchant view (#/): create links, track sales. Buyer view (#/pay?…):
// the product page a link opens. Payments settle over Fiber Network
// channels on CKB testnet; the WASM nodes run entirely in the browser.
import SellerDashboard from './components/SellerDashboard'
import PayPage from './components/PayPage'

function App() {
  const isPayView =
    window.location.hash.startsWith('#/pay') ||
    new URLSearchParams(window.location.search).has('invoice')

  return (
    <main>
      <header>
        <h1>Fiber PayLink</h1>
        <p className="tagline">
          Sell anything with a payment link. Get paid in seconds over Fiber — no card, no
          marketplace account, no app for your buyer to install.
        </p>
      </header>
      {isPayView ? <PayPage /> : <SellerDashboard />}
      <footer>
        <p>
          Built on Fiber Network (CKB testnet). Cross-origin isolated:{' '}
          {String(window.crossOriginIsolated)} · <a href="#/">Merchant dashboard</a>
        </p>
      </footer>
    </main>
  )
}

export default App
