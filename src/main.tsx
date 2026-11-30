import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { AuthGate } from './components/AuthGate'
import { cloudEnabled } from './lib/firebase'
import './index.css'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      {cloudEnabled ? (
        <AuthGate>
          <App />
        </AuthGate>
      ) : (
        <App />
      )}
    </HashRouter>
  </StrictMode>,
)
