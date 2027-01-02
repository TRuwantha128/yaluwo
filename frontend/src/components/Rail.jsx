import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calm')

// A row of cards that goes on past the edge. A finger swipes it; a mouse gets an arrow on each side that has more.
// `middle` says how far down the middle of the photos is.
export default function Rail({ label, middle = '7.5rem', className = '', children }) {
  const row = useRef(null)
  const [more, setMore] = useState([false, false])
  const look = () => {
    const el = row.current
    if (!el) return
    const at = Math.abs(el.scrollLeft) // it counts down from 0 in right-to-left languages
    const next = [at > 8, at < el.scrollWidth - el.clientWidth - 8]
    setMore((old) => (old[0] === next[0] && old[1] === next[1] ? old : next))
  }
  useEffect(() => {
    look()
    const o = new ResizeObserver(look)
    o.observe(row.current)
    return () => o.disconnect()
  }, [children])
  const go = (way) => {
    const el = row.current
    const side = getComputedStyle(el).direction === 'rtl' ? -1 : 1
    el.scrollBy({ left: way * side * el.clientWidth * 0.75, behavior: calm() ? 'auto' : 'smooth' })
  }
  const arrow = 'absolute z-10 hidden h-14 w-14 -translate-y-1/2 place-items-center rounded-full bg-surface text-ink shadow-[0_10px_30px_-6px_rgba(0,0,0,0.45)] ring-1 ring-line transition hover:bg-brand hover:text-on-brand disabled:invisible disabled:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:grid'
  return (
    <div className="relative">
      <ul ref={row} onScroll={look} tabIndex={0} aria-label={label} className={`rail flex snap-x scroll-pl-[var(--edge)] overflow-x-auto px-[var(--edge)] ${className}`}>{children}</ul>
      <button type="button" disabled={!more[0]} onClick={() => go(-1)} aria-label="Places before" style={{ top: middle }} className={`${arrow} start-3 lg:start-5`}><ChevronLeft className="h-7 w-7" /></button>
      <button type="button" disabled={!more[1]} onClick={() => go(1)} aria-label="More places" style={{ top: middle }} className={`${arrow} end-3 lg:end-5`}><ChevronRight className="h-7 w-7" /></button>
    </div>
  )
}
