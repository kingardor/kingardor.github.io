import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './shared/utils/prefetch.js' // kick off API fetches during loader window
import App from './App.jsx'
import { LenisProvider } from './shared/components/SmoothScroll'
import { SITE } from './shared/utils/site.js'
import { applyLite } from './shared/utils/lite.js'

applyLite() // phones, tablets, no GPU: lighter rendering (see lite.js)
// The bundle is in: one step of the loading screen's progress (public/boot.js).
window.__loaderStep?.('app', 1)

const loader = document.getElementById('loader')
const rootEl = document.getElementById('root')

const MIN_MS = 1700 // minimum loader display time so CSS animations complete

// veronica.akashjames.com: hold the loader until the chat (route + skin) has
// mounted, so the wipe never opens onto an empty fallback. ChatRoute calls it.
const chatReadyPromise = new Promise(resolve => {
  if (SITE !== 'veronica') { resolve(); return }
  window.__chatMounted = () => { window.__loaderStep?.('chat', 1); resolve() }
  setTimeout(resolve, 5000)
})

// Resolved by HeroSection.jsx once the display font is usable; 4s safety-release
const heroReadyPromise = new Promise(resolve => {
  window.__resolveHeroReady = resolve
  setTimeout(resolve, 4000)
})

// Wait for the opening act's coarse frames (see sequenceStore) on the first
// home visit — never longer than STORY_CAP_MS from boot, however slow the link.
const STORY_CAP_MS = 5000
// The chat: veronica.akashjames.com, or a #/chat link on its way there.
const isChat = () => SITE === 'veronica' || location.hash.startsWith('#/chat')
// Pages without the story film: the chat, and the /lab index of design proposals
const noFilm = () => isChat() || /^#\/lab(\/bench)?\/?$/.test(location.hash)
const storyReady = new Promise(resolve => {
  if (!loader || window.__PRERENDER || noFilm()) { resolve(); return }
  const sinceBoot = Date.now() - (window.__LOADER_START ?? Date.now())
  const timer = setTimeout(finish, Math.max(0, STORY_CAP_MS - sinceBoot))
  function finish() {
    clearTimeout(timer)
    window.removeEventListener('hashchange', routeChanged)
    delete window.__storyProgress
    resolve()
  }
  function routeChanged() { if (isChat()) finish() }
  window.addEventListener('hashchange', routeChanged)
  window.__storyProgress = (done, total) => {
    window.__loaderStep?.('stage', done / total)
    if (done >= total) finish()
  }
})

const app = (
  <StrictMode>
    <LenisProvider>
      <App />
    </LenisProvider>
  </StrictMode>
)

// The prerendered markup in #root exists for crawlers and no-JS visitors. It is
// a snapshot taken after effects ran (live clock, fetched data, finished
// intros), so it can never match a first client render — hydrating it always
// failed (React #418) and re-rendered anyway. Render fresh instead: React
// replaces the snapshot on first commit, hidden under the loader.
createRoot(rootEl).render(app)

// Skip loader dismissal during build-time prerender so the snapshot includes the
// loader div. window.__PRERENDER is injected by prerender.mjs via evaluateOnNewDocument
// and is never present in real browsers.
if (loader && !window.__PRERENDER) {
  const elapsed = Date.now() - (window.__LOADER_START ?? Date.now())
  const remaining = Math.max(0, MIN_MS - elapsed)
  Promise.all([
    new Promise(r => setTimeout(r, remaining)),
    isChat() ? chatReadyPromise : heroReadyPromise,
    storyReady,
  ]).then(() => {
    // 100%, a beat on READY (the Versus screen calls FIGHT!), then out.
    const hold = window.__loaderStep?.('done') || 0
    setTimeout(() => {
      loader.classList.add('is-out')
      loader.style.pointerEvents = 'none'
      setTimeout(() => loader.remove(), 650)
    }, hold)
  })
}
