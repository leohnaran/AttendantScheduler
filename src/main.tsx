import ReactDOM from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import { ConfirmProvider } from './hooks/useConfirm'
import App from './App'
import './index.css'

function renderFatalError(message: string) {
  const container = document.getElementById('root') || document.body
  container.textContent = ''
  const wrapper = document.createElement('div')
  wrapper.style.cssText = 'padding:24px;font-family:system-ui,sans-serif;max-width:600px;margin:40px auto;border:1px solid #fca5a5;background:#fef2f2;color:#991b1b;border-radius:12px;'
  const heading = document.createElement('h1')
  heading.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:700;'
  heading.textContent = 'Application failed to start'
  const detail = document.createElement('p')
  detail.style.cssText = 'margin:0;font-size:14px;white-space:pre-wrap;'
  detail.textContent = message
  wrapper.appendChild(heading)
  wrapper.appendChild(detail)
  container.appendChild(wrapper)
}

try {
  const rootElement = document.getElementById('root')
  if (rootElement) {
    const root = ReactDOM.createRoot(rootElement)
    root.render(
      <ConfirmProvider>
        <App />
        <Toaster
          position="bottom-center"
          toastOptions={{
            className: 'dark:bg-slate-800 dark:text-white',
            duration: 4000,
          }}
        />
      </ConfirmProvider>,
    )
  } else {
    console.error('Main.tsx: Root element not found')
  }
} catch (e: unknown) {
  const message = e instanceof Error ? e.message : String(e)
  console.error('Main.tsx: Render failed', e)
  renderFatalError(message)
}
