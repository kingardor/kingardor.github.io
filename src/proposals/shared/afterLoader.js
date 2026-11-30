/**
 * Run `fn` once the boot loading screen starts leaving (main.jsx adds
 * `is-out` to #loader, then removes it), or now if it's already gone. Title
 * entrances use it so they play as the loader wipes away, not hidden under it.
 * Returns a cancel function.
 */
export default function afterLoader(fn) {
  const el = typeof document !== 'undefined' && document.getElementById('loader')
  if (!el || el.classList.contains('is-out') || window.__PRERENDER) { fn(); return () => {} }
  let done = false
  const go = () => { if (done) return; done = true; obs.disconnect(); clearTimeout(cap); fn() }
  const obs = new MutationObserver(() => {
    if (!document.getElementById('loader') || el.classList.contains('is-out')) go()
  })
  obs.observe(el, { attributes: true, attributeFilter: ['class'] })
  obs.observe(document.body, { childList: true })
  const cap = setTimeout(go, 8000) // never wait forever
  return () => { done = true; obs.disconnect(); clearTimeout(cap) }
}
