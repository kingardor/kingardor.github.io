import React, { Suspense, useEffect } from 'react'
import { useLenis } from '../shared/components/lenisContext.js'

const PAGES = {
  mint: React.lazy(() => import('../proposals/mint/index.jsx')),
  versus: React.lazy(() => import('../proposals/versus/index.jsx')),
}

/**
 * The site's design: Versus on akashjames.com and gamify., Mint in Box on
 * collector. (shared/utils/site.js picks it by hostname.)
 */
export default function EditionRoute({ edition }) {
  const lenis = useLenis()
  useEffect(() => {
    const to = (y) => {
      const l = lenis?.current
      // Lenis caches the page height; the page just mounted, so re-measure first.
      l?.resize?.()
      if (l) l.scrollTo(y, { immediate: true, force: true })
      else window.scrollTo(0, y)
    }
    // A section to land on: a plain #anchor (veronica's ⌘K, shared links)
    // or one the palette stashed before leaving the lab or classic page.
    let id = !location.hash.startsWith('#/') && location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : ''
    // Cleared once landed, not on read: effects run twice in development.
    const done = () => { try { sessionStorage.removeItem('land') } catch { /* private mode */ } }
    try { id = sessionStorage.getItem('land') || id } catch { /* private mode */ }
    if (!id) { to(0); return }
    // The page mounts lazily and lays out over a few frames: wait for the
    // section, land on it, and re-land until the page settles.
    let tries = 0
    let timer = 0
    const go = () => {
      const el = document.getElementById(id)
      const ready = el && document.documentElement.scrollHeight > window.innerHeight * 2
      if (ready) {
        const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY)
        if (Math.abs(window.scrollY - y) < 4 && tries > 2) { done(); return }
        to(y)
      }
      if (tries++ < 60) timer = setTimeout(go, ready ? 150 : 100)
      else done()
    }
    timer = setTimeout(go, 200)
    return () => clearTimeout(timer)
  }, [edition, lenis])

  const Page = PAGES[edition]
  return (
    <Suspense fallback={<div style={{ minHeight: '100svh', background: '#050505' }} />}>
      <Page />
    </Suspense>
  )
}
