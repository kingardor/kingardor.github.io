import { useEffect, useRef, useState } from 'react'
import { subscribe } from '../../shared/scroll/scrollStore.js'
import navigate from '../../shared/utils/navigate.js'
import { CHAT_SUGGESTIONS } from '../../content/index.js'
import { useVsOpen } from './fx.js'

const NARROW = '(max-width: 720px), (hover: none)'
const ASKS = [CHAT_SUGGESTIONS[0], 'What is BLUE?', CHAT_SUGGESTIONS[2]]

/** Hand a question to Veronica (veronica.akashjames.com; it pre-fills there). */
function ask(q) {
  const text = (q || '').trim()
  navigate(text ? `/chat?q=${encodeURIComponent(text.slice(0, 2000))}` : '/chat')
}

/**
 * Player 2: Veronica, ready to talk. A fighting game's open 2P slot means
 * someone is ready to play, so his web twin waits bottom right as P2.
 *
 * - Shows once the visitor is past the title (SCROLL TO START stays the one
 *   call there) and steps aside in the last section, where TALK TO THE BOSS
 *   is the call; hidden while a VS screen is open.
 * - Phones: tucks away while you read down, back when you scroll up or reach
 *   the end. A tap goes straight to her.
 * - Wide screens with a pointer: hover or focus opens a quick-ask card; the
 *   question travels to her as ?q= and pre-fills (App.jsx ToVeronica).
 * - Wears the chapter's ink as its shadow (ChapterInk updates `.vs-p2`).
 *   It arrives with one slide; nothing loops.
 */
export default function Player2() {
  const [on, setOn] = useState(false)
  const [atEnd, setAtEnd] = useState(false)
  const [q, setQ] = useState('')
  const vsOpen = useVsOpen()
  const rootRef = useRef(null)

  useEffect(() => {
    const narrow = window.matchMedia(NARROW)
    let lastY = -1
    let shown = false
    const set = (v) => { if (v !== shown) { shown = v; setOn(v) } }
    return subscribe((y) => {
      const past = y > window.innerHeight * 0.55
      const dy = lastY < 0 ? Infinity : y - lastY
      lastY = y
      if (!past) set(false)
      else if (!narrow.matches) set(true)
      else if (Math.abs(dy) > window.innerHeight * 0.9) set(true) // landed on a section, or first paint
      else if (y + window.innerHeight >= document.documentElement.scrollHeight - 80) set(true)
      else if (dy > 6) set(false)
      else if (dy < -6) set(true)
      return false
    })
  }, [])

  // The last section has its own TALK TO THE BOSS: step aside there.
  useEffect(() => {
    const end = document.getElementById('vs-continue')
    if (!end || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setAtEnd(e.isIntersecting), { threshold: 0.35 })
    io.observe(end)
    return () => io.disconnect()
  }, [])

  const shown = on && !atEnd && !vsOpen
  return (
    <div className={`vs-p2${shown ? ' is-on' : ''}`} ref={rootRef} inert={!shown || undefined}>
      <a
        className="vs-p2-plate"
        href="#/chat"
        aria-label="Talk to Veronica, Akash’s web twin. She’s online and has read the whole site."
      >
        <span className="vs-p2-face" aria-hidden="true" />
        <span className="vs-p2-body" aria-hidden="true">
          <span className="vs-p2-top"><span className="vs-p2-tag">2P</span><span className="vs-p2-name">VERONICA</span></span>
          <span className="vs-p2-st"><i /><b>READY</b> · PRESS TO TALK ▸</span>
        </span>
      </a>
      <form
        className="vs-p2-ask"
        onSubmit={(e) => { e.preventDefault(); ask(q) }}
        aria-label="Ask Veronica a question"
      >
        <p className="vs-p2-line">“Ask me anything about him. I’ve read the whole site.”</p>
        <label className="vs-sr" htmlFor="vs-p2-q">Your question for Veronica</label>
        <div className="vs-p2-field">
          <input
            id="vs-p2-q" type="text" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Type a question…" maxLength={2000} autoComplete="off"
          />
          <button type="submit">FIGHT ▸</button>
        </div>
        <div className="vs-p2-chips">
          {ASKS.map(s => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}
        </div>
      </form>
    </div>
  )
}
