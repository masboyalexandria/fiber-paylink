// Fiber PayLink — payment links for small merchants and creators.
// Merchant view (#/): create links, track sales. Buyer view (#/pay?…):
// the product page a link opens. Payments settle over Fiber Network
// channels on CKB testnet; the WASM nodes run entirely in the browser.
import { useEffect, useState } from 'react'
import SellerDashboard from './components/SellerDashboard'
import PayPage from './components/PayPage'

function App() {
  // Re-render on hash change so opening a second payment link in the
  // same tab shows the new product instead of the previous receipt.
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const isPayView =
    hash.startsWith('#/pay') || new URLSearchParams(window.location.search).has('invoice')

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
