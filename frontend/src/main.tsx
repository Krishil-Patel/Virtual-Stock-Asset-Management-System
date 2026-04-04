import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

try {
  const raw = localStorage.getItem('tl-theme')
  if (raw != null) {
    const t = JSON.parse(raw) as string
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
  }
} catch {
  /* ignore */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
