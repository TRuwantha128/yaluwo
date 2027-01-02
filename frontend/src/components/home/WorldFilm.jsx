import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { Flag } from '../World'
import { Credit, WorldPhoto, small as smallPhoto } from '../WorldPhoto'
import { useTheme } from '../../theme/ThemeProvider'
import { countryName, countryOf, ccOf, placeAt, urlOf } from '../../lib/globe'
import { useWiki } from '../../lib/wiki'

// The film behind the first screen: one flight around the Earth with eight stops, made for Yaluwo from NASA pictures
// (scripts/film). It has no sound and no words, so one file works for every language; the names and photos on top are live.
const STOPS = ['PE.machu-picchu', 'FR.eiffel-tower', 'EG.great-pyramid-of-giza', 'IN.taj-mahal', 'LK.sigiriya', 'JP.mount-fuji', 'AU.sydney-opera-house', 'US.grand-canyon'].map(placeAt)
const SECONDS = 5.5 // from one stop to the next, as in the film
const EARLY = 1 // the card turns a little before the camera arrives
export const stopAt = (t) => Math.floor((t + EARLY) / SECONDS) % STOPS.length

const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function WorldFilm() {
  const { display } = useTheme()
  const video = useRef(null)
  const box = useRef(null)
  const [small] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  const [src, setSrc] = useState(null)
  const [stop, setStop] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [wish, setWish] = useState(() => !quiet()) // what the visitor wants: a film that moves, or not
  const [seen, setSeen] = useState(true)
  const [held, setHeld] = useState(false) // someone is reading the card
  const { data } = useWiki(useMemo(() => (display.lite ? [] : STOPS.filter((p) => p.cc)), [display.lite]))
  const name = `/media/film/world-${small ? 'tall' : 'wide'}`
  const moves = wish && !display.calm && !display.lite

  // The page itself comes first; the film is fetched when everything else is there
  useEffect(() => {
    if (!moves || src) return
    let id
    const start = () => { id = setTimeout(() => setSrc(`${name}.mp4`), 300) }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => { clearTimeout(id); window.removeEventListener('load', start) }
  }, [moves, src, name])
  useEffect(() => {
    const o = new IntersectionObserver(([x]) => setSeen(x.isIntersecting), { threshold: 0.15 })
    o.observe(box.current)
    return () => o.disconnect()
  }, [])
  useEffect(() => {
    const v = video.current
    if (!v || !src) return
    if (moves && seen && !held) v.play().catch(() => null)
    else v.pause()
  }, [src, moves, seen, held])

  // The next photo is fetched before its turn
  useEffect(() => {
    const next = STOPS[(stop + 1) % STOPS.length]
    const url = next.cc ? smallPhoto(data?.[next.title]?.photo ?? {}) : next.photos?.[0]?.sm
    if (src && url) Object.assign(new Image(), { referrerPolicy: 'no-referrer-when-downgrade', src: url })
  }, [stop, data, src])

  const press = () => {
    if (moves && playing) return setWish(false)
    setWish(true)
    if (src) video.current?.play().catch(() => null)
  }
  const p = STOPS[stop]
  const info = p.cc ? data?.[p.title] : null
  const own = p.photos?.[0]
  const wait = { onPointerEnter: (e) => e.pointerType === 'mouse' && setHeld(true), onPointerLeave: () => setHeld(false), onFocus: (e) => e.target.matches(':focus-visible') && setHeld(true), onBlur: () => setHeld(false) }
  return (
    <>
      <div ref={box} className="absolute inset-0 overflow-hidden bg-[#03070f]" aria-hidden="true">
        <video ref={video} src={src ?? undefined} poster={`${name}.webp`} muted loop playsInline preload="auto" tabIndex={-1} disablePictureInPicture disableRemotePlayback
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setStop(stopAt(e.currentTarget.currentTime))}
          className="h-full w-full object-cover object-[50%_66%] md:object-[66%_50%]" />
        <span className="world-shade absolute inset-0" />
      </div>
      {!display.lite && (
        <div className="world-card absolute bottom-16 end-[var(--edge)] start-[var(--edge)] z-10 md:bottom-auto md:left-auto md:right-[var(--edge)] md:top-1/2 md:w-56 lg:w-64 min-[106rem]:right-[calc(var(--edge)*0.5)] min-[106rem]:w-72" {...wait}>
          <article key={p.id} className="world-turn flex items-center gap-3 rounded-3xl bg-[#0a1620]/90 p-2 text-white ring-1 ring-white/20 md:block md:p-2.5">
            <Link to={urlOf(p)} className="group contents">
              <span className="relative block h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-white/10 md:aspect-[4/3] md:h-auto md:w-full">
                {own ? <img src={own.sm} alt="" className="h-full w-full object-cover" /> : info?.photo ? <WorldPhoto photo={info.photo} eager /> : <span className="absolute inset-0 grid place-items-center"><Flag cc={ccOf(p)} className="w-12" /></span>}
              </span>
              <span className="block min-w-0 flex-1 md:px-1.5 md:pt-3">
                <span className="block text-lg font-bold leading-snug group-hover:underline group-hover:underline-offset-4" translate={p.cc ? 'no' : undefined}>{info?.name ?? p.name}</span>
                <span className="mt-1 flex items-center gap-2 text-white/85"><Flag cc={ccOf(p)} className="w-5" /> <span translate="no">{countryName(countryOf(ccOf(p)))}</span></span>
              </span>
            </Link>
            {info?.photo && <Credit photo={info.photo} className="hidden truncate px-1.5 pb-1 pt-2 text-white/80 md:block" />}
          </article>
        </div>
      )}
      <div className="absolute bottom-3 end-[var(--edge)] z-10 flex items-center gap-3 text-sm text-white/85 md:bottom-5">
        <span>Earth pictures: NASA</span>
        {!display.lite && !display.calm && <button type="button" onClick={press} aria-label={moves && playing ? 'Stop the film' : 'Play the film'} className="grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/35 hover:bg-black/80">{moves && (playing || held) ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>}
      </div>
    </>
  )
}
