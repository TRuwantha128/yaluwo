import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Footprints, X } from 'lucide-react'
import { btn } from './ui'

// Two minutes through the best parts. The person presses Next; nothing moves by itself.
const STEPS = [
  ['/', null, 'People share the trip', 'Yaluwo brings people together for one trip. Everyone has shown who they are, and everyone pays a part.'],
  ['/meet', null, 'Find a fair place', 'Friends in different countries choose where they live. Yaluwo finds countries that are fair for everyone.'],
  ['/trips', null, 'Find a trip', 'Every trip shows the price for one person. The more people join, the less each one pays.'],
  ['/world', null, 'The whole world', 'Press a country. Every one has its regions, places and photos.'],
  ['/world/jp', 'regions', 'Region by region', 'In every country you choose a region and see its places. A group can plan a trip there, with flights together.'],
  ['/world/ch/matterhorn', 'same', 'The same feeling', 'You like the Matterhorn? We show you places with the same feeling in other countries.'],
  ['/world/guess', null, 'A game for the way', 'Eight photos. Who knows the world best? Send the same photos to a friend.'],
  ['/card', null, 'Safe on the way', 'An emergency card for your phone. In a trip there is also a live map, a safety check and an SOS button.'],
  ['/impact', null, 'Good for the world', 'Fewer cars on the road, and work for local drivers and guides.'],
]
const KEY = 'yaluwo.tour'
const read = () => { try { const n = sessionStorage.getItem(KEY); return n === null ? null : Number(n) } catch { return null } }
const EVENT = 'yaluwo:tour'
export const startTour = () => window.dispatchEvent(new Event(EVENT))
export const TourButton = ({ className = '' }) => <button type="button" onClick={startTour} className={`${btn.ghost} ${className}`}><Footprints className="h-4 w-4" /> <span>Two-minute tour</span></button>

export default function Tour() {
  const [at, setAt] = useState(read)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const go = (n) => {
    setAt(n)
    try { n === null ? sessionStorage.removeItem(KEY) : sessionStorage.setItem(KEY, String(n)) } catch { /* only this page then */ }
    if (n !== null) navigate(STEPS[n][1] ? `${STEPS[n][0]}#${STEPS[n][1]}` : STEPS[n][0])
  }
  useEffect(() => { const start = () => go(0); window.addEventListener(EVENT, start); return () => window.removeEventListener(EVENT, start) }) // eslint-disable-line react-hooks/exhaustive-deps
  // Parts that load late: look for them a few times
  useEffect(() => {
    const part = at === null ? null : STEPS[at]?.[1]
    if (!part) return
    let tries = 0
    const t = setInterval(() => { const el = document.getElementById(part); if (el) { clearInterval(t); setTimeout(() => window.scrollTo({ top: document.getElementById(part).getBoundingClientRect().top + window.scrollY - 100 }), 700) } else if (++tries > 30) clearInterval(t) }, 150)
    return () => clearInterval(t)
  }, [at, pathname])
  if (at === null || !STEPS[at]) return null
  const [, , title, text] = STEPS[at]
  const last = at === STEPS.length - 1
  return (
    <aside aria-label="Tour" className="fixed inset-x-3 bottom-[5.25rem] z-[60] mx-auto max-w-lg rounded-3xl bg-ink p-5 text-bg shadow-[0_24px_70px_-16px_rgba(0,0,0,0.55)] md:bottom-6 print:hidden">
      <div aria-live="polite">
        <div className="flex items-start justify-between gap-4"><p className="text-xl font-bold">{title}</p><button type="button" onClick={() => go(null)} className="-me-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-bg/15"><X className="h-5 w-5" /><span className="sr-only">End the tour</span></button></div>
        <p className="mt-1">{text}</p>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-sm" translate="no">{at + 1} / {STEPS.length}</span>
        <span className="flex gap-2">{at > 0 && <button type="button" onClick={() => go(at - 1)} className="rounded-2xl px-4 py-2.5 font-semibold ring-1 ring-inset ring-bg/50 hover:bg-bg/15">Back</button>}{last ? <button type="button" onClick={() => { go(null); navigate('/demo') }} className="rounded-2xl bg-bg px-5 py-2.5 font-semibold text-ink">Open the practice trip</button> : <button type="button" onClick={() => go(at + 1)} className="rounded-2xl bg-bg px-5 py-2.5 font-semibold text-ink">Next</button>}</span>
      </div>
    </aside>
  )
}
