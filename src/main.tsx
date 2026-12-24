import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { secureContext } from './config'
import { announceUpdate, onControllerChange, setWaitingWorker } from './lib/updates'
import { ensureDictionary, readLang } from './lib/i18n'
import './styles.css'

/* Russian readers get the dictionary chunk before the first paint; English never downloads it */
async function boot() {
  await ensureDictionary(readLang())
  ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
}
void boot()

/* offline is a nice bonus, never a reason to fail startup */
if ('serviceWorker' in navigator && secureContext(window.location.protocol, window.location.hostname)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((registration) => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(registration.waiting)
        announceUpdate()
      }
      registration.addEventListener('updatefound', () => {
        const next = registration.installing
        if (!next) return
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) {
            setWaitingWorker(next)
            announceUpdate()
          }
        })
      })
    }).catch(() => {})
  })
  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
}
