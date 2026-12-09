import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './report.css'
import App from './App.tsx'
import { applyTheme, initialTheme } from './theme.ts'

applyTheme(initialTheme()) // before the first render, so nothing flashes in the wrong colors

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
