import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { startBrowserRuntime, stopBrowserRuntime } from './runtime/browser'

startBrowserRuntime()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary onFatal={() => { void stopBrowserRuntime().catch(() => { /* Reload retains the last committed checkpoint. */ }) }}><App /></ErrorBoundary>
  </StrictMode>,
)
