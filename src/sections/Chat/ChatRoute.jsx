import React, { Suspense } from 'react'
import useVeronica from './useVeronica.js'
import { SITE } from '../../shared/utils/site.js'

const SKINS = {
  mint: React.lazy(() => import('./skins/mint/MintChat.jsx')),
  versus: React.lazy(() => import('./skins/versus/VersusChat.jsx')),
  classic: React.lazy(() => import('./ChatPage.jsx')),
}

/**
 * `?skin=mint|versus|classic` (in the query, or the hash on older links),
 * else Versus, the main design. Links from collector.akashjames.com ask for
 * Mint, so she wears the box the visitor came from.
 */
function pickSkin() {
  const m = location.search.match(/[?&]skin=(mint|versus|classic)\b/) || location.hash.match(/[?&]skin=(mint|versus|classic)\b/)
  return m?.[1] || 'versus'
}

// Mounts with the skin (same Suspense boundary): tells the boot loader the
// chat is on screen.
function Mounted() {
  React.useEffect(() => { window.__chatMounted?.() }, [])
  return null
}

/**
 * Veronica, at veronica.akashjames.com. The engine lives here, above the
 * skin. Skins receive { v, skin }.
 */
export default function ChatRoute() {
  const v = useVeronica()
  const [skin] = React.useState(pickSkin)
  React.useEffect(() => {
    if (SITE === 'veronica') document.title = 'Veronica · Akash James’s web twin'
  }, [])
  const Skin = SKINS[skin]
  return (
    <Suspense fallback={<div style={{ minHeight: '100svh', background: '#050505' }} />}>
      <Skin v={v} skin={skin} />
      <Mounted />
    </Suspense>
  )
}
