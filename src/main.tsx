import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// No StrictMode: the Fiber WASM node must boot exactly once per page.
createRoot(document.getElementById('root')!).render(<App />)
