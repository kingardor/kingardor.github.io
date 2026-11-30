/**
 * prerender.mjs — build-time HTML snapshot for SEO
 *
 * Requires PUPPETEER_EXECUTABLE_PATH env var pointing to a modern Chrome/Chromium.
 * In GitHub Actions this is provided by browser-actions/setup-chrome.
 * Locally you can skip this script — it only matters for the production deploy.
 *
 * Usage:
 *   PUPPETEER_EXECUTABLE_PATH=/path/to/chrome node scripts/prerender.mjs
 */

import puppeteer from 'puppeteer-core'
import { createServer } from 'http'
import { createReadStream, writeFileSync, existsSync } from 'fs'
import { join, extname, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIST = join(__dirname, '..', 'dist')
const PORT = 45679

// ── Sanity checks ────────────────────────────────────────────────────────────

const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
if (!executablePath) {
  console.warn('⚠️  PUPPETEER_EXECUTABLE_PATH not set — skipping prerender.')
  process.exit(0)
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('❌  dist/index.html not found. Run npm run build first.')
  process.exit(1)
}

// ── Minimal static file server ────────────────────────────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.mjs':  'application/javascript',
  '.css':  'text/css',
  '.svg':  'image/svg+xml',
  '.webp': 'image/webp',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.ico':  'image/x-icon',
  '.json': 'application/json',
  '.woff2':'font/woff2',
  '.woff': 'font/woff',
  '.txt':  'text/plain',
  '.xml':  'application/xml',
}

const server = createServer((req, res) => {
  let url = req.url.split('?')[0]
  if (url === '/') url = '/index.html'
  const file = join(DIST, url)
  if (!existsSync(file)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    createReadStream(join(DIST, 'index.html')).pipe(res)
    return
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
  createReadStream(file).pipe(res)
})

await new Promise(resolve => server.listen(PORT, '127.0.0.1', resolve))
console.log(`🌐  Serving dist on http://127.0.0.1:${PORT}`)

// ── Puppeteer snapshot ────────────────────────────────────────────────────────

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-webgl'],
})

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 800 })

  // Log page errors as warnings (non-fatal)
  page.on('pageerror', err => console.warn('  ⚠️  page error (non-fatal):', err.message.slice(0, 120)))

  // Tell main.jsx not to dismiss the loader during prerender so the snapshot
  // always includes the #loader div. Real browsers never have this flag set.
  await page.evaluateOnNewDocument(() => { window.__PRERENDER = true })

  // Use 'load' (not 'networkidle0') so we don't wait for YouTube/GitHub/CounterAPI
  // calls, which can take 2–3 s and push us past the loader's 1700 ms minimum
  await page.goto(`http://127.0.0.1:${PORT}/`, {
    waitUntil: 'load',
    timeout: 30_000,
  })

  // Snapshot once React has rendered the real page — before async API calls
  // finish and while #loader is still in the DOM. `/` is Versus (the main
  // design), which is lazy-loaded, so wait for its content, not just the first
  // child of #root (that would be the Suspense placeholder).
  await page.waitForFunction(
    () => document.getElementById('root')?.children.length > 0,
    { timeout: 10_000 }
  )
  await page.waitForFunction(
    () => document.querySelector('.vs-root, .ob-hero, .lab-root'),
    { timeout: 10_000 }
  ).catch(() => console.warn('  ⚠️  page content not found in 10 s; snapshotting what rendered'))

  // Classes that describe the machine taking the snapshot, not the visitor:
  // headless Chrome counts as lite, and a shipped `is-lite` once switched lite
  // CSS on for every desktop. main.jsx sets these for the real device.
  await page.evaluate(() => {
    document.documentElement.classList.remove('is-lite', 'lenis', 'lenis-stopped')
    document.documentElement.removeAttribute('data-site')
    document.documentElement.removeAttribute('data-ld')
  })
  const html = await page.content()
  writeFileSync(join(DIST, 'index.html'), html, 'utf8')
  console.log('✅  Pre-rendered / → dist/index.html')
} finally {
  await browser.close()
  server.close()
}
