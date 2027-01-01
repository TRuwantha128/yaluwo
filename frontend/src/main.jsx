import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/mona-sans/wdth.css'
import 'lenis/dist/lenis.css'
import './index.css'
import './lib/install.js' // first: the browser offers the app only once, early
import App from './App.jsx'
import { ThemeProvider } from './theme/ThemeProvider'
import MapsProvider from './maps/MapsProvider'
import { loadLanguage } from './i18n/runtime.js'
import { AuthProvider } from './auth/AuthProvider'
import ServerWaking from './components/ServerWaking'

// Offline support, on the published site only
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => null))

loadLanguage().then(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <ServerWaking />
        <AuthProvider>
          <MapsProvider>
            <App />
          </MapsProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
))
