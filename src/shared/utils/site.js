/**
 * Which site this is. One Worker serves every hostname; the app picks by name:
 *
 *   akashjames.com, www., gamify.   → 'gamify'    Versus, the main design
 *   collector.akashjames.com        → 'collector' Mint in Box
 *   veronica.akashjames.com         → 'veronica'  the chat, full screen
 *
 * Anywhere else (localhost, workers.dev) it is the main site, and
 * `?site=collector|veronica|gamify` picks one for testing. public/boot.js
 * makes the same call before the bundle loads (it picks the loading screen).
 */
const ZONE = 'akashjames.com'
const SITES = ['gamify', 'collector', 'veronica']

export function siteOf(loc) {
  const forced = loc.search.match(/[?&]site=(gamify|collector|veronica)\b/)
  if (forced) return forced[1]
  const sub = loc.hostname.endsWith(`.${ZONE}`) ? loc.hostname.slice(0, -ZONE.length - 1) : ''
  return SITES.includes(sub) ? sub : 'gamify'
}

export const SITE = typeof window === 'undefined' ? 'gamify' : siteOf(window.location)

/** The design this site shows: Mint in Box on collector, Versus everywhere else. */
export const EDITION = SITE === 'collector' ? 'mint' : 'versus'

/**
 * Address of another site, with query params. In production that is its own
 * subdomain (gamify is the bare domain); elsewhere it is this origin with
 * `?site=`, so the whole set can be tried on localhost or workers.dev.
 */
export function siteUrl(site, params = {}) {
  const query = Object.entries(params).filter(([, v]) => v != null && v !== '')
  if (typeof window !== 'undefined' && !window.location.hostname.endsWith(ZONE)) {
    if (site !== 'gamify') query.unshift(['site', site])
    const qs = new URLSearchParams(query).toString()
    return `${window.location.origin}/${qs ? `?${qs}` : ''}`
  }
  const qs = new URLSearchParams(query).toString()
  return `https://${site === 'gamify' ? '' : `${site}.`}${ZONE}/${qs ? `?${qs}` : ''}`
}
