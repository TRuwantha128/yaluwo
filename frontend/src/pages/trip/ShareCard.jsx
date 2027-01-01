import { useEffect, useRef, useState } from 'react'
import { Copy, Download, MessageCircle, Share2 } from 'lucide-react'
import { btn } from '../../components/ui'
import { dateRange, rs, tripDays } from '../../lib/format'
import { PLACES, distanceKm } from '../../lib/places'
import { tripUrl } from '../../lib/private'
import { lang, tr } from '../../i18n/runtime.js'

const W = 1080
const H = 1350
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src })
// The best photo near the route, for a trip without its own cover
function photoFor(trip) {
  for (const s of [...trip.stops.slice(1), trip.stops[0]]) {
    const p = PLACES.filter((x) => x.photos[0] && distanceKm(s, x) < 25).sort((a, b) => distanceKm(s, a) - distanceKm(s, b))[0]
    if (p) return p.photos[0].src
  }
  return PLACES.find((p) => p.id === 'nine-arch').photos[0].src
}
function wrapText(g, text, width, max) {
  const lines = ['']
  for (const w of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${w}` : w
    if (g.measureText(next).width <= width || !lines.at(-1)) lines[lines.length - 1] = next
    else lines.push(w)
  }
  if (lines.length > max) { lines.length = max; lines[max - 1] = `${lines[max - 1].replace(/[\s,]+\S*$/, '')}…` }
  return lines
}

async function draw(canvas, trip) {
  await document.fonts.ready
  const g = canvas.getContext('2d')
  const css = getComputedStyle(document.documentElement)
  const family = css.getPropertyValue('--font-sans') || 'sans-serif'
  const brand = css.getPropertyValue('--brand').trim() || '#00627a'
  const font = (size, weight = 700) => { g.font = `${weight} ${size}px ${family}` }
  const img = await (trip.cover ? load(trip.cover).catch(() => load(photoFor(trip))) : load(photoFor(trip)))
  const cut = 800
  const k = Math.max(W / img.width, cut / img.height)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, H)
  g.save(); g.beginPath(); g.rect(0, 0, W, cut); g.clip()
  g.drawImage(img, (W - img.width * k) / 2, (cut - img.height * k) / 2, img.width * k, img.height * k)
  g.restore()
  g.fillStyle = brand
  g.fillRect(0, cut, W, H - cut)
  g.fillStyle = '#ffffff'
  g.textBaseline = 'alphabetic'
  const tall = lang === 'en' ? 1.12 : 1.4
  let y = cut + 92
  font(trip.title.length > 28 ? 58 : 70, 800)
  const size = trip.title.length > 28 ? 58 : 70
  for (const l of wrapText(g, trip.title, W - 140, 2)) { g.fillText(l, 70, y); y += size * tall }
  font(36, 500)
  const names = trip.stops.map((s) => tr(s.name)).filter((n, i, all) => n !== all[i - 1])
  y += 4
  for (const l of wrapText(g, names.join('  ›  '), W - 140, 2)) { g.fillText(l, 70, y); y += 36 * (tall + 0.18) }
  font(36, 700)
  g.fillText(`${dateRange(trip.startDate, trip.stops)}, ${tr(`${tripDays(trip.stops)} days`)}`, 70, y + 8)
  // Price on the left, seats on the right, on one line at the bottom
  const base = H - 118
  if (trip.price) {
    font(66, 800); g.fillText(tr(rs(Math.round(trip.price))), 70, base)
    font(30, 500); g.fillText(tr('each, about'), 70, base + 46)
  }
  g.textAlign = 'right'
  const left = trip.seatsLeft
  font(44, 700); g.fillText(['OPEN', 'FULL'].includes(trip.status) ? (left > 0 ? tr(left === 1 ? '1 seat left' : `${left} seats left`) : tr('Full')) : '', W - 70, base)
  font(30, 500); g.fillText(window.location.host, W - 70, base + 46)
  g.textAlign = 'left'
  if (trip.womenOnly) {
    font(34, 700)
    const t = tr('Women only'); const w = g.measureText(t).width + 56
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(48, 48, w, 72, 36); g.fill()
    g.fillStyle = '#10212a'; g.fillText(t, 76, 96)
  }
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9))
}

// A picture with the route, dates, price and seats, ready for WhatsApp and Facebook
export default function ShareCard({ trip }) {
  const box = useRef(null)
  const canvas = useRef(null)
  const [file, setFile] = useState(null)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  const url = tripUrl(trip)
  useEffect(() => {
    if (!open) return
    box.current.showModal()
    draw(canvas.current, trip).then((b) => setFile(new File([b], `${trip.code}.jpg`, { type: 'image/jpeg' }))).catch(() => setFailed(true))
  }, [open])
  const text = `${trip.title}\n${trip.stops.map((s) => tr(s.name)).join(' › ')}\n${dateRange(trip.startDate, trip.stops)}\n${url}`
  const canSend = file && navigator.canShare?.({ files: [file] })
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand"><Share2 className="h-4 w-4" /> <span>Share</span></button>
      {open && (
        <dialog ref={box} onClose={() => setOpen(false)} onClick={(e) => e.target === box.current && box.current.close()} aria-label="Share this trip" className="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-3xl bg-surface p-5 text-ink ring-1 ring-line backdrop:bg-black/50" data-lenis-prevent>
          <h2 className="text-xl font-bold">Share this trip</h2>
          {!failed && <canvas ref={canvas} width={W} height={H} role="img" aria-label={trip.title} className="mt-4 max-h-[52vh] w-auto max-w-full rounded-2xl bg-surface-2" />}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={`${btn.primary} !px-3`}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
            {canSend ? <button onClick={() => navigator.share({ files: [file], text }).catch(() => null)} className={`${btn.ghost} !px-3`}><Share2 className="h-4 w-4" /> <span>Send picture</span></button> : <button disabled={!file} onClick={save} className={`${btn.ghost} !px-3`}><Download className="h-4 w-4" /> <span>Save picture</span></button>}
            <button onClick={async () => { await navigator.clipboard?.writeText(url); setCopied(true) }} className={`${btn.ghost} !px-3`}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
            <button onClick={() => box.current.close()} className={`${btn.ghost} !px-3`}>Close</button>
          </div>
        </dialog>
      )}
    </>
  )
}
