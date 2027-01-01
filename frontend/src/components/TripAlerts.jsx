import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Trash2 } from 'lucide-react'
import { del, get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { NEXT_MONTHS, rs } from '../lib/format'
import { searchPlaces } from '../lib/places'
import { TRIP_ACCESS, accessName } from '../lib/access'
import { Field, Notice, input, useAction } from './form'
import { btn } from './ui'

const monthName = (m) => NEXT_MONTHS.find((x) => x.value === m)?.label ?? m

// "Tell me when a trip like this opens": uses what is already chosen in the search
export default function TripAlerts({ place, month, tag, women, access }) {
  const { user } = useAuth()
  const a = useAction()
  const [alerts, setAlerts] = useState([])
  const [open, setOpen] = useState(false)
  const [maxPrice, setMaxPrice] = useState('')
  const [email, setEmail] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (user) get('/me/alerts').then((r) => setAlerts(r.alerts)).catch(() => null) }, [user])
  useEffect(() => setSaved(false), [place, month, tag, women, access])
  const wish = [place, month && monthName(month), tag, women && 'Women only', access && accessName(TRIP_ACCESS, access)].filter(Boolean)
  const save = () => a.run(async () => {
    const q = place.trim().toLowerCase()
    const spot = q && searchPlaces(place, 5).find((p) => p.name?.toLowerCase() === q)
    const r = await post('/me/alerts', { place: place.trim() || undefined, lat: spot?.lat ?? null, lng: spot?.lng ?? null, month: month || undefined, tag: tag || undefined, women, access: access || undefined, maxPrice: maxPrice ? Number(maxPrice) : undefined, email })
    setAlerts(r.alerts)
    setSaved(true)
    setOpen(false)
  })
  return (
    <section id="alerts" className="mt-5 scroll-mt-28 rounded-3xl bg-surface p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Bell className="h-6 w-6 shrink-0 text-brand" />
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="font-bold">Tell me about new trips</h2>
          <p className="text-muted">{wish.length ? wish.map((w, i) => <span key={i}>{i > 0 && ', '}<span>{w}</span></span>) : 'Choose a place or a month above, or only a highest price.'}</p>
        </div>
        {!user ? <Link to="/login?next=/trips" className={btn.ghost}>Log in to save this</Link> : !open && <button onClick={() => setOpen(true)} className={btn.primary}>Make an alert</button>}
      </div>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); save() }} className="mt-4 grid items-end gap-4 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Highest price for each person (optional)" error={a.fields.maxPrice}><input type="number" min={500} step={500} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="15000" className={input} /></Field>
          <label className="flex h-12 items-center gap-3 rounded-2xl bg-surface-2 px-4 font-medium"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="h-5 w-5 accent-[var(--brand-ui)]" /> <span>Also by email</span></label>
          <div className="flex gap-2"><button disabled={a.busy || (!wish.length && !maxPrice)} className={btn.primary}>Save</button><button type="button" onClick={() => setOpen(false)} className={btn.ghost}>Cancel</button></div>
        </form>
      )}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
      {saved && <p role="status" className="mt-4 font-semibold text-success">Saved. You get a message when a new trip or an empty van fits.</p>}
      {alerts.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">{alerts.map((x) => (
          <li key={x.id} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1"><b>{[x.place, x.month && monthName(x.month), x.tag, x.women && 'Women only', x.access && accessName(TRIP_ACCESS, x.access), x.maxPrice && `up to ${rs(x.maxPrice)}`].filter(Boolean).map((w, i) => <span key={i}>{i > 0 && ', '}<span>{w}</span></span>)}</b><span className="block text-sm text-muted">{x.found === 0 ? 'Nothing found yet' : x.found === 1 ? 'Found 1 so far' : `Found ${x.found} so far`}{x.email && <>, <span>also by email</span></>}</span></span>
            <button aria-label="Delete this alert" disabled={a.busy} onClick={() => a.run(async () => setAlerts((await del(`/me/alerts/${x.id}`)).alerts))} className="rounded-full p-2.5 text-muted hover:text-danger"><Trash2 className="h-5 w-5" /></button>
          </li>
        ))}</ul>
      )}
    </section>
  )
}
