import { useEffect, useRef, useState } from 'react'
import { Download, ImagePlus, Mail, Share2, X } from 'lucide-react'
import { Field, Notice, input } from '../../components/form'
import { btn } from '../../components/ui'
import { formatDate } from '../../i18n/dates.js'
import { lang, tr } from '../../i18n/runtime.js'
import { loadImage, saveFile, wrapText } from '../../lib/canvas'

const dayOf = (trip, day) => { const d = new Date(`${String(trip.startDate).slice(0, 10)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + day - 1); return d }
const EDGE = 48

// The photo with a white edge, the place and a few words below it, and a postmark with the date
async function draw(canvas, { src, place, words, from, date }) {
  await document.fonts.ready
  const img = await loadImage(src)
  const tall = img.height > img.width
  const W = (canvas.width = tall ? 1080 : 1500)
  const H = (canvas.height = tall ? 1440 : 1180)
  const g = canvas.getContext('2d')
  const css = getComputedStyle(document.documentElement)
  const family = css.getPropertyValue('--font-sans') || 'sans-serif'
  const brand = css.getPropertyValue('--brand').trim() || '#00627a'
  const line = lang === 'en' ? 1.2 : 1.45
  const photo = H - EDGE - 320
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, H)
  const w = W - EDGE * 2
  const h = photo - EDGE
  const k = Math.max(w / img.width, h / img.height)
  g.save(); g.beginPath(); g.rect(EDGE, EDGE, w, h); g.clip()
  g.drawImage(img, EDGE + (w - img.width * k) / 2, EDGE + (h - img.height * k) / 2, img.width * k, img.height * k)
  g.restore()

  // The postmark: two rings with the date, and the waves that cross the stamp
  const r = 108
  const cx = W - EDGE - r - 8
  const cy = photo + 168
  const dark = '#10212a'
  g.save()
  g.translate(cx, cy); g.rotate(-0.14)
  g.strokeStyle = brand; g.fillStyle = brand; g.lineWidth = 5
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke()
  g.lineWidth = 2.5
  g.beginPath(); g.arc(0, 0, r - 13, 0, 7); g.stroke()
  g.textAlign = 'center'
  g.font = `800 50px ${family}`
  g.fillText(formatDate(date, { day: 'numeric' }), 0, 12)
  g.font = `700 27px ${family}`
  g.fillText(formatDate(date, { month: 'short' }), 0, -38)
  g.fillText(formatDate(date, { year: 'numeric' }), 0, 48)
  g.lineWidth = 4
  for (let i = 0; i < 4; i++) {
    g.beginPath()
    for (let x = 0; x <= 120; x += 4) g[x ? 'lineTo' : 'moveTo'](-r - 128 + x, -42 + i * 28 + Math.sin(x / 15) * 6)
    g.stroke()
  }
  g.restore()

  const room = W - EDGE * 2 - r * 2 - 190
  g.fillStyle = dark
  g.textBaseline = 'alphabetic'
  let size = 84
  do { g.font = `800 ${size}px ${family}`; size -= 4 } while (g.measureText(place).width > room && size > 40)
  let y = photo + 96
  g.fillText(wrapText(g, place, room, 1)[0], EDGE, y)
  g.font = `500 36px ${family}`
  y += 62
  for (const l of words ? wrapText(g, words, room, 2) : []) { g.fillText(l, EDGE, y); y += 36 * line }
  g.font = `600 28px ${family}`
  g.fillStyle = '#4b5c65'
  g.fillText(wrapText(g, from, room, 1)[0], EDGE, H - EDGE - 6)
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9))
}

// A postcard of the trip, made on this phone. Photos that are only for the group are not offered here.
export default function Postcard({ trip, photos }) {
  const box = useRef(null)
  const canvas = useRef(null)
  const pick = useRef(null)
  const ready = photos.filter((p) => p.inStory && !p.keptOut)
  const places = [...new Set(trip.stops.slice(1).map((s) => s.name))]
  const [open, setOpen] = useState(false)
  const [mine, setMine] = useState(null) // a photo from the phone; it is not sent anywhere
  const [f, setF] = useState(null)
  const [file, setFile] = useState(null)
  const [failed, setFailed] = useState(false)
  const first = ready[0]
  const start = () => { setF({ id: first?.id ?? null, place: places[0] ?? trip.title, words: first?.caption ?? '' }); setFailed(false); setFile(null); setOpen(true) }
  useEffect(() => { if (open) box.current.showModal() }, [open])
  useEffect(() => () => { if (mine) URL.revokeObjectURL(mine) }, [mine])
  const chosen = f && ready.find((p) => p.id === f.id)
  const src = chosen?.url ?? (f?.id === 'mine' ? mine : null)
  const words = (f?.words ?? '').trim()
  useEffect(() => {
    if (!open || !src) return
    let on = true
    // After a short rest, so it is not drawn again for every letter
    const t = setTimeout(() => {
      const days = Math.max(1, trip.stops.reduce((n, s) => n + (s.nights || 0), 1))
      const today = Math.round((Date.now() - dayOf(trip, 1)) / 864e5) + 1
      draw(canvas.current, { src, place: tr(f.place), words, from: `${trip.title} · ${window.location.host}`, date: dayOf(trip, chosen?.day ?? Math.min(Math.max(today, 1), days)) })
        .then((b) => on && (setFailed(false), setFile(new File([b], `postcard-${trip.code}.jpg`, { type: 'image/jpeg' })))).catch(() => on && (setFile(null), setFailed(true)))
    }, 250)
    return () => { on = false; clearTimeout(t) }
  }, [open, src, f?.place, words]) // eslint-disable-line react-hooks/exhaustive-deps
  const canSend = file && navigator.canShare?.({ files: [file] })
  return (
    <>
      <button type="button" onClick={start} className={btn.ghost}><Mail className="h-4 w-4" /> <span>Make a postcard</span></button>
      {open && (
        <dialog ref={box} onClose={() => setOpen(false)} onClick={(e) => e.target === box.current && box.current.close()} aria-label="Make a postcard" data-lenis-prevent className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(38rem,calc(100vw-1.5rem))] overflow-y-auto rounded-3xl bg-surface p-5 text-ink backdrop:bg-black/60 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-bold tracking-tight">Make a postcard</h2><button type="button" onClick={() => box.current.close()} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-surface-2"><X className="h-5 w-5" /></button></div>
          <div className="mt-4">
            {src ? <canvas ref={canvas} role="img" aria-label={tr('Your postcard')} className="mx-auto max-h-[46vh] max-w-full rounded-lg shadow-[0_2px_14px_rgb(0_0_0/0.18)]" /> : <p className="rounded-2xl bg-surface-2 p-5 text-muted">Choose a photo first. Photos that are only for your group are not shown here.</p>}
          </div>
          <input ref={pick} type="file" accept="image/*" className="sr-only" aria-label="Choose a photo from this phone" tabIndex={-1} onChange={(e) => { const x = e.target.files?.[0]; if (x) { setMine(URL.createObjectURL(x)); setF({ ...f, id: 'mine' }) } e.target.value = '' }} />
          <div role="group" aria-label="Photo" className="mt-4 flex gap-2 overflow-x-auto p-1">
            {ready.map((p) => <button key={p.id} type="button" aria-pressed={f.id === p.id} onClick={() => setF({ ...f, id: p.id, words: !f.words || ready.some((x) => x.caption === f.words) ? p.caption ?? '' : f.words })} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ${f.id === p.id ? 'ring-3 ring-brand' : ''}`}><img src={p.url} alt={p.caption || `Photo by ${p.by}, day ${p.day}`} className="h-full w-full object-cover" /></button>)}
            <button type="button" onClick={() => pick.current.click()} className={`inline-flex h-16 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-inset ${f.id === 'mine' ? 'ring-2 ring-brand' : 'ring-line'}`}><ImagePlus className="h-4 w-4" /> <span>From this phone</span></button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Place"><select value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} className={input}>{(places.length ? places : [trip.title]).map((p) => <option key={p} value={p}>{tr(p)}</option>)}</select></Field>
            <Field label="A few words (optional)"><input value={f.words} maxLength={90} onChange={(e) => setF({ ...f, words: e.target.value })} className={input} /></Field>
          </div>
          {failed && <Notice tone="danger" className="mt-4">This photo could not be opened. Choose another one.</Notice>}
          <div className="mt-5 flex flex-wrap gap-2">
            {canSend && <button type="button" onClick={() => navigator.share({ files: [file] }).catch(() => null)} className={btn.primary}><Share2 className="h-4 w-4" /> <span>Send</span></button>}
            <button type="button" disabled={!file || !src} onClick={() => saveFile(file)} className={canSend ? btn.ghost : btn.primary}><Download className="h-4 w-4" /> <span>Save the picture</span></button>
          </div>
          <p className="mt-3 text-sm text-muted">The postcard is made on this phone and is not sent to Yaluwo. Ask the people in the photo before you send it.</p>
        </dialog>
      )}
    </>
  )
}
