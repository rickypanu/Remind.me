import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme.css'
import './design.css'
import './site.css'
import './studio.css'
import App from './App.jsx'
import { ThemeProvider } from './theme/ThemeContext.jsx'
import { I18nProvider } from './i18n/index.jsx'
import { warmUpServer } from './utils/warmup'
import { initInstallCapture } from './utils/install'
import { applyLook } from './utils/look'
import { installErrorReporter } from './utils/errorReporter'

installErrorReporter() // browser crashes go to /admin (our own server, no third party)
applyLook() // font, card style and spacing the visitor chose
initInstallCapture() // catch the browser's one-time install offer before React starts
warmUpServer() // wake a sleeping API now, while the page is still loading

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <App />
      </I18nProvider>
    </ThemeProvider>
  </StrictMode>,
)
