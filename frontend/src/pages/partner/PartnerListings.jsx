import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarX, Eye, ImagePlus, Loader2, Pause, Play, Plus, Trash2, X } from 'lucide-react'
import { get, post, put, upload } from '../../api/client'
import { useAuth } from '../../auth/AuthProvider'
import { FilePick, Field, Notice, PageLoader, StatusBadge, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { PLACES } from '../../lib/places'
import { GUIDE_TYPE, KIND, PER } from '../ServicesPages'
import { GUIDE_LANGUAGES, GUIDE_SKILLS } from '../../lib/guides'
import PartnerShell from './PartnerShell'

const NEW_ITEM = { STAY: { unit: 'NIGHT', name: '', price: '', capacity: 2, quantity: 1 }, FOOD: { unit: 'PERSON', name: '', price: '', capacity: 1, quantity: 30 }, GUIDE: { unit: 'DAY', name: 'Full day', price: '', capacity: 10, quantity: 1 }, ACTIVITY: { unit: 'PERSON', name: '', price: '', capacity: 1, quantity: 10 }, MAKER: { unit: 'PERSON', name: '', price: '', capacity: 1, quantity: 10 } }
const HINT = { STAY: 'One line for each room type.', FOOD: 'Set menus work best for groups.', GUIDE: 'Your price for a full day, and for one site visit if you do those.', ACTIVITY: 'Per person, or per group for a jeep or boat.', MAKER: 'For example: one hour of mask carving, or a home meal, per person.' }
const QTY = { NIGHT: 'Rooms like this', PERSON: 'Places a day', GROUP: 'Groups a day', DAY: 'Groups a day' }

function Chips({ label, all, on, flip }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">{all.map((x) => <button key={x} type="button" aria-pressed={on.includes(x)} onClick={() => flip(x)} className={`rounded-full px-3.5 py-2 text-sm font-medium ring-1 ring-inset ${on.includes(x) ? 'bg-ink text-bg ring-ink' : 'ring-line hover:bg-surface-2'}`}>{x}</button>)}</div>
    </fieldset>
  )
}

function Basics({ kinds, listing, onSaved, onCancel }) {
  const start = PLACES.find((p) => listing && Math.abs(p.lat - listing.lat) < 0.001 && Math.abs(p.lng - listing.lng) < 0.001) ?? PLACES.find((p) => p.id === 'kandy') ?? PLACES[0]
  const [f, setF] = useState({ kind: listing?.kind ?? kinds[0], name: listing?.name ?? '', description: listing?.description ?? '', base: start.id, lat: listing?.lat ?? start.lat, lng: listing?.lng ?? start.lng, guideType: listing?.details.guideType ?? '', languages: listing?.details.languages?.join(', ') ?? '', bring: listing?.details.bring ?? '', years: listing?.details.years ?? '', skills: listing?.details.skills ?? [], drives: listing?.details.drives ?? false })
  const speaks = f.languages.split(',').map((x) => x.trim()).filter(Boolean)
  const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])
  const a = useAction()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = (e) => {
    e.preventDefault()
    const body = { kind: f.kind, name: f.name, description: f.description, placeName: PLACES.find((p) => p.id === f.base).name, lat: f.lat, lng: f.lng, details: { ...(f.kind === 'GUIDE' && { guideType: f.guideType || undefined, years: f.years === '' ? undefined : Number(f.years), skills: f.skills, drives: f.drives }), languages: f.languages.split(',').map((x) => x.trim()).filter(Boolean), bring: f.bring || undefined } }
    a.run(async () => onSaved((listing ? await put(`/partner/listings/${listing.id}`, body) : await post('/partner/listings', body)).listing))
  }
  const here = () => navigator.geolocation?.getCurrentPosition((p) => setF((x) => ({ ...x, lat: p.coords.latitude, lng: p.coords.longitude })), () => a.setError('Your location could not be read. The town centre is used instead.'))
  return (
    <form onSubmit={save} className="grid gap-4 rounded-3xl bg-surface p-6 ring-1 ring-line sm:grid-cols-2">
      {!listing && kinds.length > 1 && <Field label="What do you offer?"><select value={f.kind} onChange={set('kind')} className={input}>{kinds.map((k) => <option key={k} value={k}>{{ STAY: 'Rooms (hotel, cabana, villa)', FOOD: 'Restaurant', MAKER: 'Village or craft visit' }[k] ?? KIND[k][0]}</option>)}</select></Field>}
      {f.kind === 'GUIDE' && <Field label="SLTDA guide type" error={a.fields.guideType}><select value={f.guideType} onChange={set('guideType')} className={input}><option value="">Choose</option>{Object.entries(GUIDE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>}
      <Field label="Name" error={a.fields.name}><input value={f.name} onChange={set('name')} className={input} maxLength={120} /></Field>
      <Field label="Nearest town" hint="groups passing here see you">
        <select value={f.base} onChange={(e) => { const p = PLACES.find((x) => x.id === e.target.value); setF({ ...f, base: p.id, lat: p.lat, lng: p.lng }) }} className={input}>{PLACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <button type="button" onClick={here} className="mt-2 text-sm font-semibold text-brand hover:underline">I am there now: use my exact location</button>
      </Field>
      <Field label="Description" hint="no phone numbers or links" error={a.fields.description} className="sm:col-span-2"><textarea value={f.description} onChange={set('description')} rows={4} maxLength={2000} className={`${input} h-auto py-3`} /></Field>
      {f.kind === 'GUIDE' && (
        <>
          <Chips label="Languages you guide in" all={GUIDE_LANGUAGES} on={speaks} flip={(x) => setF({ ...f, languages: flip(speaks, x).join(', ') })} />
          <Chips label="What you know best" all={GUIDE_SKILLS} on={f.skills} flip={(x) => setF({ ...f, skills: flip(f.skills, x) })} />
          <Field label="Years as a guide"><input type="number" min={0} max={60} value={f.years} onChange={set('years')} className={input} /></Field>
          <label className="flex items-center gap-3 self-end pb-3 font-semibold"><input type="checkbox" checked={f.drives} onChange={(e) => setF({ ...f, drives: e.target.checked })} className="h-5 w-5 accent-[var(--brand)]" /> <span>I can also drive the group</span></label>
        </>
      )}
      {['ACTIVITY', 'MAKER'].includes(f.kind) && <Field label="Languages" hint="separate with commas"><input value={f.languages} onChange={set('languages')} className={input} placeholder="English, Sinhala" /></Field>}
      {['ACTIVITY', 'MAKER'].includes(f.kind) && <Field label="What to bring"><input value={f.bring} onChange={set('bring')} className={input} placeholder="Towel, sunscreen" /></Field>}
      {a.error && <Notice tone="danger" className="sm:col-span-2">{a.error}</Notice>}
      <div className="flex gap-2 sm:col-span-2"><button type="button" onClick={onCancel} className={btn.ghost}>Cancel</button><button disabled={a.busy} className={btn.primary}>{a.busy && <Loader2 className="h-4 w-4 animate-spin" />} Save</button></div>
    </form>
  )
}

function Items({ l, units, onSaved }) {
  const [rows, setRows] = useState(l.items.filter((i) => i.active).length ? l.items.filter((i) => i.active) : [NEW_ITEM[l.kind]])
  const [saved, setSaved] = useState(false)
  const a = useAction()
  const set = (n, k, v) => { setSaved(false); setRows(rows.map((r, i) => (i === n ? { ...r, [k]: v } : r))) }
  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="font-bold">What guests can book</p>
      <p className="text-sm text-muted">{HINT[l.kind]}</p>
      <ul className="mt-4 space-y-3">
        {rows.map((r, n) => (
          <li key={r.id ?? `n${n}`} className="grid items-end gap-3 rounded-2xl bg-surface-2 p-4 sm:grid-cols-[2fr_1.2fr_1.2fr_1fr_1fr_auto]">
            <Field label="Name"><input value={r.name} onChange={(e) => set(n, 'name', e.target.value)} className={input} /></Field>
            <Field label="Price (Rs)"><input type="number" min={100} value={r.price} onChange={(e) => set(n, 'price', e.target.value)} className={input} /></Field>
            <Field label="Priced"><select value={r.unit} onChange={(e) => set(n, 'unit', e.target.value)} className={input}>{units.map((u) => <option key={u} value={u}>{PER[u]}</option>)}</select></Field>
            <Field label="People each">{r.unit === 'PERSON' ? <input disabled value="1" className={input} /> : <input type="number" min={1} value={r.capacity} onChange={(e) => set(n, 'capacity', e.target.value)} className={input} />}</Field>
            <Field label={QTY[r.unit]}><input type="number" min={1} value={r.quantity} onChange={(e) => set(n, 'quantity', e.target.value)} className={input} /></Field>
            <button type="button" onClick={() => setRows(rows.filter((_, i) => i !== n))} disabled={rows.length === 1} className="grid h-12 w-12 place-items-center rounded-2xl text-muted hover:text-danger disabled:opacity-30" aria-label={`Remove ${r.name || 'item'}`}><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setRows([...rows, NEW_ITEM[l.kind]])} className={btn.ghost}><Plus className="h-4 w-4" /> Add another</button>
        <button type="button" disabled={a.busy} onClick={() => a.run(async () => { onSaved((await put(`/partner/listings/${l.id}/items`, { items: rows.map((r) => ({ ...r, capacity: r.unit === 'PERSON' ? 1 : r.capacity })) })).listing); setSaved(true) })} className={btn.primary}>{saved ? 'Saved' : 'Save prices'}</button>
      </div>
    </div>
  )
}

function ListingEditor({ l, minPhotos, units, onSaved }) {
  const [editing, setEditing] = useState(false)
  const [doc, setDoc] = useState({ number: '', expiresOn: '', document: null, permit: null })
  const [day, setDay] = useState('')
  const a = useAction()
  const save = (fn) => a.run(async () => onSaved((await fn()).listing))
  const guide = l.kind === 'GUIDE'
  const ready = l.photos.length >= minPhotos && l.items.some((i) => i.active)
  if (editing) return <li><Basics listing={l} kinds={[l.kind]} onCancel={() => setEditing(false)} onSaved={(x) => { onSaved(x); setEditing(false) }} /></li>
  return (
    <li className="rounded-3xl bg-surface p-6 ring-1 ring-line">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-lg font-bold">{l.name}</p><p className="text-sm text-muted">{KIND[l.kind][0]} · {l.placeName}</p></div>
        <div className="flex items-center gap-3"><StatusBadge status={l.status} /><button onClick={() => setEditing(true)} className="text-sm font-semibold text-brand hover:underline">Edit</button><Link to={`/listings/${l.id}`} className="text-muted hover:text-ink" aria-label="See the public page"><Eye className="h-5 w-5" /></Link></div>
      </div>
      {l.rejectReason && <Notice tone="warning" className="mt-3">{l.rejectReason}</Notice>}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {l.photos.map((p) => <div key={p.key} className="group relative"><img src={p.url} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" /><button onClick={() => save(() => post(`/partner/listings/${l.id}/photos/remove`, { key: p.key }))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-lg bg-night/80 text-white" aria-label="Remove this photo"><X className="h-4 w-4" /></button></div>)}
        <label className="grid aspect-[4/3] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-center text-xs font-semibold text-muted hover:border-brand hover:text-brand"><span><ImagePlus className="mx-auto mb-1 h-5 w-5" />{l.photos.length < minPhotos ? `${minPhotos - l.photos.length} more needed` : 'Add photos'}</span><input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => e.target.files?.length && save(() => upload(`/partner/listings/${l.id}/photos`, { photos: [...e.target.files] }))} /></label>
      </div>
      <Items key={l.items.map((i) => i.id).join()} l={l} units={units} onSaved={onSaved} />
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
      {['DRAFT', 'REJECTED'].includes(l.status) && (
        <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <p className="font-bold sm:col-span-2">{guide ? 'Your SLTDA licence' : l.kind === 'MAKER' ? 'Business registration, or a letter from your Grama Niladhari' : 'Business registration'}<span className="block text-sm font-normal text-muted">Checked by a person. Travellers never see it.</span></p>
          <Field label={guide ? 'Licence number' : l.kind === 'MAKER' ? 'Number on the paper' : 'Registration number'} error={a.fields.number}><input value={doc.number} onChange={(e) => setDoc({ ...doc, number: e.target.value })} className={input} /></Field>
          <Field label="Expiry date" hint={guide ? undefined : 'if it has one'} error={a.fields.expiresOn}><input type="date" value={doc.expiresOn} onChange={(e) => setDoc({ ...doc, expiresOn: e.target.value })} className={input} /></Field>
          <FilePick label={guide ? 'Photo of the licence' : l.kind === 'MAKER' ? 'Photo of the paper' : 'Registration document'} value={doc.document} onChange={(x) => setDoc({ ...doc, document: x })} error={a.fields.document} />
          {l.kind !== 'GUIDE' && <FilePick label="Other permit" hint="SLTDA, trade or park permit" value={doc.permit} onChange={(x) => setDoc({ ...doc, permit: x })} />}
          <button disabled={a.busy || !ready || !doc.number || !doc.document} onClick={() => save(() => upload(`/partner/listings/${l.id}/submit`, { ...doc, expiresOn: doc.expiresOn || null }))} className={`${btn.accent} sm:col-span-2`}>{ready ? 'Send for checking' : `Add ${minPhotos} photos and save a price first`}</button>
        </div>
      )}
      {l.status === 'PENDING' && <Notice className="mt-4">Yaluwo is checking this listing (within 24 hours).</Notice>}
      {['APPROVED', 'PAUSED'].includes(l.status) && (
        <div className="mt-6 flex flex-wrap items-end gap-3 border-t border-line pt-5">
          <Field label="Close a day" hint="bookings already accepted stay"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={input} /></Field>
          <button disabled={!day} onClick={() => save(async () => { const r = await put(`/partner/listings/${l.id}/closed`, { date: day, closed: true }); setDay(''); return r })} className={btn.ghost}><CalendarX className="h-4 w-4" /> Close</button>
          <span className="flex-1" />
          <button onClick={() => save(() => post(`/partner/listings/${l.id}/pause`, { paused: l.status === 'APPROVED' }))} className={btn.ghost}>{l.status === 'APPROVED' ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Take bookings again</>}</button>
          {l.closed.length > 0 && <p className="flex w-full flex-wrap gap-2 text-sm">{l.closed.map((d) => <button key={d} onClick={() => save(() => put(`/partner/listings/${l.id}/closed`, { date: d, closed: false }))} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 font-semibold" aria-label={`Open ${d} again`}>{d} <X className="h-3.5 w-3.5" /></button>)}</p>}
        </div>
      )}
    </li>
  )
}

export default function PartnerListings() {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [adding, setAdding] = useState(false)
  useEffect(() => { get('/partner/listings').then(setD) }, [])
  if (!d) return <PageLoader />
  const saved = (l) => setD((x) => ({ ...x, listings: x.listings.some((y) => y.id === l.id) ? x.listings.map((y) => (y.id === l.id ? l : y)) : [...x.listings, l] }))
  return (
    <PartnerShell title="Your listings" text="Photos, prices and one document. A person checks each listing before travellers see it." action={!adding && <button onClick={() => setAdding(true)} className={btn.primary}><Plus className="h-4 w-4" /> Add a listing</button>}>
      {!user.verified && <Notice tone="warning" className="mb-6">You can prepare everything now. To send it for checking, <Link to="/verify" className="font-semibold underline">verify your own ID</Link> first.</Notice>}
      {adding && <div className="mb-6"><Basics kinds={d.kinds} onCancel={() => setAdding(false)} onSaved={(l) => { saved(l); setAdding(false) }} /></div>}
      {d.listings.length === 0 && !adding ? <Notice>No listings yet. Add your first one.</Notice> : <ul className="space-y-5">{d.listings.map((l) => <ListingEditor key={l.id} l={l} minPhotos={d.minPhotos} units={d.units[l.kind]} onSaved={saved} />)}</ul>}
    </PartnerShell>
  )
}
