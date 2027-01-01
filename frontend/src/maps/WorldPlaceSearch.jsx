import { useEffect, useId, useState } from 'react'
import { Loader2, MapPin, Search } from 'lucide-react'
import { get } from '../api/client'
import { readPlaces } from '../lib/wiki'
import { kindOfTheme } from '../lib/regions'

const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const worldRef = (cc, title) => { const r = `w:${cc}:${title}`; return r.length <= 60 ? r : null }
// A stop needs a point on the map. Places of our own choice may not have one yet: Wikipedia knows it.
export async function toStop(p) {
  let { lat, lng } = p
  if (lat == null) { const x = (await readPlaces([{ title: p.title }]))[p.title]; lat = x?.lat; lng = x?.lng }
  if (lat == null) throw new Error('This place has no point on the map. Choose the town next to it.')
  return { name: p.name, lat, lng, placeId: null, placeRef: worldRef(p.cc, p.title), kind: p.kind ?? kindOfTheme(p.theme) }
}

// A place in one country: from our list first, then any town or sight by name
export default function WorldPlaceSearch({ cc, list, onSelect, placeholder }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState([])
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const box = useId()
  useEffect(() => {
    if (q.trim().length < 3) { setFound([]); return }
    let on = true
    const t = setTimeout(() => get('/places/search', { q: q.trim(), country: cc }).then((r) => on && setFound(r.places)).catch(() => on && setFound([])), 300)
    return () => { on = false; clearTimeout(t) }
  }, [q, cc])
  const w = plain(q.trim())
  const own = w.length < 2 ? [] : list.map((p) => [plain(p.name).startsWith(w) ? 0 : plain(p.name).includes(w) ? 1 : 9, p]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).slice(0, 6).map(([, p]) => ({ key: p.id, name: p.name, sub: p.about, place: p }))
  const options = [...own, ...found.filter((f) => !own.some((o) => plain(o.name) === plain(f.name))).slice(0, 6).map((f) => ({ key: f.placeId, name: f.name, sub: f.sub, osm: f }))]
  const choose = async (o) => {
    setOpen(false); setQ(''); setError('')
    if (o.osm) { onSelect({ name: o.osm.name, lat: o.osm.lat, lng: o.osm.lng, placeId: null, placeRef: null, kind: 'city' }); return }
    setBusy(true)
    try { onSelect(await toStop(o.place)) } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const key = (e) => {
    if (e.key === 'Escape') setOpen(false)
    if (!options.length) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((x) => (x + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length) }
    if (e.key === 'Enter') { e.preventDefault(); choose(options[at] ?? options[0]) }
  }
  const showing = open && options.length > 0
  return (
    <div className="relative">
      <div className="flex items-center gap-3 rounded-2xl bg-surface px-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand">
        {busy ? <Loader2 className="h-5 w-5 animate-spin text-brand" /> : <Search className="h-5 w-5 text-muted" />}
        <input value={q} role="combobox" aria-expanded={showing} aria-controls={box} aria-autocomplete="list" aria-activedescendant={showing ? `${box}-${at}` : undefined} aria-label={placeholder} placeholder={placeholder} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} onKeyDown={key} autoComplete="off" className="h-13 w-full bg-transparent text-sm font-medium outline-none placeholder:text-muted" />
      </div>
      <ul id={box} role="listbox" aria-label="Places" hidden={!showing} className="absolute inset-x-0 top-[3.6rem] z-20 max-h-80 overflow-y-auto rounded-2xl bg-surface p-2 shadow-[0_24px_60px_-16px_rgba(11,43,54,0.35)] ring-1 ring-line" data-lenis-prevent>
        {options.map((o, i) => <li key={o.key ?? i} id={`${box}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); choose(o) }} onMouseMove={() => setAt(i)} className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${i === at ? 'bg-surface-2' : ''}`}><MapPin className="h-4 w-4 shrink-0 text-brand" /><span className="min-w-0" translate="no"><span className="block truncate font-semibold">{o.name}</span>{o.sub && <span className="block truncate text-sm text-muted">{o.sub}</span>}</span></li>)}
      </ul>
      {error && <p className="mt-2 text-sm font-medium text-danger" role="alert">{error}</p>}
    </div>
  )
}
