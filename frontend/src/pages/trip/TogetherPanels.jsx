import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Check, Compass, FileSpreadsheet, ScanLine, Heart, Leaf, Plus, Receipt, Trash2, X } from 'lucide-react'
import { del, get, post, upload } from '../../api/client'
import { useLive } from '../../auth/AuthProvider'
import { Countdown, Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { carbonSaved } from '../../lib/green'
import { packingFor } from '../../lib/packing'
import { rs } from '../../lib/format'
import { CURRENCIES, SOURCE, paidIn, useRates } from '../../lib/currency'
import { expenseFile } from '../../lib/expenseFile'
import { saveFile } from '../../lib/canvas'
import { COUNTRY } from '../../lib/world'
import { tr } from '../../i18n/runtime.js'
import { GUIDE_TYPE, ListingPhoto } from '../ServicesPages'
import { Section } from './TripPanels'

const CATEGORIES = [['FOOD', 'Food'], ['TICKETS', 'Tickets'], ['FUEL', 'Fuel'], ['STAY', 'Rooms'], ['OTHER', 'Other']]
const money = (n) => `Rs ${Number(n).toLocaleString('en-LK', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`

function NewExpense({ trip, book, onSaved, close }) {
  const a = useAction()
  const here = book.people.filter((p) => p.here)
  const [photo, setPhoto] = useState(null)
  const rates = useRates()
  const there = COUNTRY[trip.country]?.money?.[0]
  // On a trip abroad people pay in the money of that country
  const [f, setF] = useState({ title: '', amount: '', currency: there ?? 'LKR', rupees: '', category: 'FOOD', paidBy: book.me, sharedWith: here.map((p) => p.id) })
  const [scan, setScan] = useState(null) // null, a number (per cent), or what was read
  const choose = async (file) => {
    setPhoto(file)
    if (!file) return setScan(null)
    setScan(0)
    try {
      const { scanBill } = await import('../../lib/bill')
      const read = await scanBill(file, setScan)
      setScan(read)
      // What the person typed already is never changed
      if (read.total) setF((x) => (x.amount ? x : { ...x, amount: String(read.total) }))
    } catch { setScan({ total: null, others: [] }) }
  }
  const flip = (id) => setF({ ...f, sharedWith: f.sharedWith.includes(id) ? f.sharedWith.filter((x) => x !== id) : [...f.sharedWith, id] })
  const rate = f.currency === 'LKR' ? 1 : Number(rates?.[f.currency]) || null
  const total = Number(f.rupees) || (Number(f.amount) > 0 && rate ? Number(f.amount) / rate : 0)
  const each = f.sharedWith.length && total ? total / f.sharedWith.length : 0
  const kinds = [...new Set(['LKR', there, ...CURRENCIES.map(([c]) => c)])].filter(Boolean)
  const send = { title: f.title, category: f.category, paidBy: f.paidBy, sharedWith: f.sharedWith, amount: Number(f.amount), ...(f.currency !== 'LKR' && { currency: f.currency, ...(Number(f.rupees) > 0 && { rupees: Number(f.rupees) }) }) }
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { onSaved(await post(`/trips/${trip.code}/expenses`, send), photo); close() }) }} className="space-y-4 rounded-2xl bg-surface-2 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="What was it for?" error={a.fields.title}><input autoFocus value={f.title} maxLength={80} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Lunch in Kandy" className={input} /></Field>
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <Field label="Amount" error={a.fields.amount}><input type="number" inputMode="decimal" min={0.01} step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={input} /></Field>
          <Field label="Money"><select translate="no" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value, rupees: '' })} className={input}>{kinds.map((c) => <option key={c} value={c}>{c === 'LKR' ? 'Rs' : c}</option>)}</select></Field>
        </div>
        <Field label="Kind"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} className={input}>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Who paid?"><select value={f.paidBy} onChange={(e) => setF({ ...f, paidBy: e.target.value })} className={input}>{here.map((p) => <option key={p.id} value={p.id}>{p.id === book.me ? tr('Me') : p.name}</option>)}</select></Field>
      </div>
      {f.currency !== 'LKR' && <div className="grid items-start gap-3 sm:grid-cols-2">
        <p className="text-sm">{rate ? <>{Number(f.amount) > 0 && <b className="block text-lg tabular-nums">{`About ${rs(Number(f.amount) / rate)}`}</b>}<span className="text-muted">With the rate of today. It is saved with this expense and does not change later.</span> <a href={SOURCE} target="_blank" rel="noreferrer" translate="no" className="text-muted underline">Rates By Exchange Rate API</a></> : <span>There is no exchange rate today. Write the rupees too.</span>}</p>
        <Field label={rate ? 'Rupees your bank took (optional)' : 'In rupees'} error={a.fields.rupees}><input type="number" inputMode="decimal" min={1} step="0.01" value={f.rupees} onChange={(e) => setF({ ...f, rupees: e.target.value })} className={input} /></Field>
      </div>}
      <fieldset>
        <legend className="text-sm font-semibold">Shared by</legend>
        <div className="mt-2 flex flex-wrap gap-2">{here.map((p) => <button key={p.id} type="button" aria-pressed={f.sharedWith.includes(p.id)} onClick={() => flip(p.id)} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold ring-1 ring-inset ${f.sharedWith.includes(p.id) ? 'bg-ink text-bg ring-ink' : 'bg-surface ring-line'}`}>{f.sharedWith.includes(p.id) && <Check className="h-3.5 w-3.5" />}<span>{p.id === book.me ? tr('Me') : p.name}</span></button>)}</div>
        {each > 0 && <p className="mt-2 text-sm text-muted">{money(Math.round(each * 100) / 100)} each</p>}
      </fieldset>
      <label className={`${btn.ghost} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>{photo ? <Camera className="h-4 w-4" /> : <ScanLine className="h-4 w-4" />} <span>{photo ? 'Bill photo added' : 'Scan the bill (optional)'}</span><input type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0] ?? null)} /></label>
      <div aria-live="polite" className="text-sm empty:hidden">
        {typeof scan === 'number' && <p className="text-muted"><span>{scan ? `Reading the bill: ${scan}%` : 'Getting ready to read the bill. The first time this loads about 7 MB.'}</span></p>}
        {scan?.total > 0 && <div><p className="font-semibold"><span>{scan.sure ? 'The total was read from the bill. Check it.' : 'No total was found on the bill. Is it one of these?'}</span></p><div className="mt-2 flex flex-wrap gap-2">{[scan.total, ...scan.others].map((n) => <button key={n} type="button" aria-pressed={Number(f.amount) === n} onClick={() => setF({ ...f, amount: String(n) })} translate="no" className={`rounded-full px-4 py-2 font-semibold tabular-nums ring-1 ring-inset ${Number(f.amount) === n ? 'bg-brand text-on-brand ring-brand' : 'bg-surface ring-line'}`}>{n.toLocaleString('en')}</button>)}</div></div>}
        {scan !== null && typeof scan === 'object' && !scan.total && <p className="text-muted">The amount could not be read. Write it yourself. The photo is still added.</p>}
      </div>
      {a.error && <Notice tone="danger">{a.error}</Notice>}
      <div className="flex gap-2"><button disabled={a.busy || f.title.trim().length < 2 || !(total >= 1) || !f.sharedWith.length} className={btn.primary}>Add expense</button><button type="button" onClick={close} className={btn.ghost}>Cancel</button></div>
    </form>
  )
}

// Lunch, tickets, tuk-tuks: who paid, and who gives whom how much at the end
export function ExpensesPanel({ trip }) {
  const [book, setBook] = useState(null)
  const [adding, setAdding] = useState(false)
  const [all, setAll] = useState(false)
  const a = useAction()
  const load = () => get(`/trips/${trip.code}/expenses`).then(setBook).catch(() => null)
  useEffect(() => { load() }, [trip.code, trip.status])
  useLive((type, n) => type === 'notification' && n.type === 'PAYBACK' && load())
  if (!book || (!book.open && !book.expenses.length)) return null
  const addBill = (id, photo) => a.run(async () => setBook(await upload(`/expenses/${id}/bill`, { photo })))
  // The expense is safe first; the newest one is on top of the list
  const saved = (b, photo) => { setBook(b); if (photo) addBill(b.expenses[0].id, photo) }
  const name = (id) => (id === book.me ? tr('you') : book.people.find((p) => p.id === id)?.name)
  const mine = book.people.find((p) => p.id === book.me)?.balance ?? 0
  const shown = all ? book.expenses : book.expenses.slice(0, 5)
  return (
    <div id="expenses" className="scroll-mt-24">
      <Section title="Shared expenses" text="Food, tickets and other things you pay on the way. What is booked on Yaluwo is not part of this." action={book.open && !adding && <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Plus className="h-4 w-4" /> <span>Add</span></button>}>
        {adding && <div className="mb-6"><NewExpense trip={trip} book={book} onSaved={saved} close={() => setAdding(false)} /></div>}
        {!book.expenses.length && !adding ? <p className="text-muted">Write down who paid for what. Yaluwo works out who owes whom.</p> : book.expenses.length > 0 && (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className={`text-3xl font-bold tracking-tight ${mine < 0 ? 'text-danger' : 'text-brand'}`}>{mine === 0 ? 'You are even' : mine > 0 ? `You get back ${money(mine)}` : `You owe ${money(-mine)}`}</p>
              <p className="text-sm text-muted">The group spent {money(book.total)}</p>
            </div>
            {book.settle.length > 0 && (
              <ul className="mt-4 space-y-2">{book.settle.map((s) => (
                <li key={`${s.from}-${s.to}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3">
                  {s.from === book.me ? <span>You give <b>{name(s.to)}</b> {money(s.amount)}</span> : s.to === book.me ? <span><b>{name(s.from)}</b> gives you {money(s.amount)}</span> : <span><b>{name(s.from)}</b> gives <b>{name(s.to)}</b> {money(s.amount)}</span>}
                  {s.to === book.me && book.open && <button disabled={a.busy} onClick={() => a.run(async () => setBook(await post(`/trips/${trip.code}/paybacks`, { from: s.from, amount: s.amount })))} className={`${btn.primary} !px-3.5 !py-2 text-sm`}><Check className="h-4 w-4" /> <span>I got it</span></button>}
                </li>
              ))}</ul>
            )}
            <ul className="mt-5 divide-y divide-line">{shown.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{x.kind === 'PAYBACK' ? tr('Paid back') : x.title}</b>
                  <span className="text-sm text-muted">{x.kind === 'PAYBACK' ? `${name(x.paidBy)} → ${name(x.sharedWith[0])}` : `${name(x.paidBy)} · ${tr(CATEGORIES.find(([k]) => k === x.category)?.[1])} · ${x.sharedWith.map(name).join(', ')}`}</span>
                </span>
                {x.bill ? <a href={x.bill} target="_blank" rel="noreferrer" aria-label={`See the bill: ${x.title}`} title="See the bill" className="shrink-0"><img src={x.bill} alt="" className="h-11 w-11 rounded-lg object-cover ring-1 ring-line" /></a>
                  : x.canRemove && book.open && x.kind === 'EXPENSE' && <label title="Add a photo of the bill" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted focus-within:ring-2 focus-within:ring-brand hover:bg-surface-2"><Receipt className="h-4 w-4" /><input type="file" accept="image/*" aria-label={`Add a photo of the bill: ${x.title}`} className="sr-only" onChange={(e) => e.target.files?.[0] && addBill(x.id, e.target.files[0])} /></label>}
                <span className="shrink-0 text-right tabular-nums"><b className="block font-semibold">{money(x.amount)}</b>{x.currency && <span translate="no" className="block text-sm text-muted">{paidIn(x.paid, x.currency)}</span>}</span>
                {x.canRemove && book.open && <button disabled={a.busy} onClick={() => a.run(async () => setBook(await del(`/expenses/${x.id}`)))} aria-label={`Remove ${x.title}`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="h-4 w-4" /></button>}
              </li>
            ))}</ul>
            <button type="button" onClick={() => saveFile(new File([expenseFile({ book, title: `${trip.title} (${trip.code})`, kinds: Object.fromEntries(CATEGORIES), tr })], `expenses-${trip.code}.csv`, { type: 'text/csv' }))} className={`${btn.ghost} mt-4 text-sm`}><FileSpreadsheet className="h-4 w-4" /> <span>Download for Excel</span></button>
            {book.expenses.length > 5 && <button onClick={() => setAll(!all)} className="mt-2 text-sm font-semibold text-brand hover:underline">{all ? 'Show fewer' : `Show all ${book.expenses.length}`}</button>}
          </>
        )}
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      </Section>
    </div>
  )
}

// My own list (ticks stay on this phone) and the things one person brings for everyone
export function PackingPanel({ trip }) {
  const ideas = useMemo(() => packingFor(trip.stops), [trip.stops])
  const key = `yaluwo.packed.${trip.code}`
  const [packed, setPacked] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) ?? [] } catch { return [] } })
  const [items, setItems] = useState(null)
  const [name, setName] = useState('')
  const a = useAction()
  const over = ['COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status)
  useEffect(() => { get(`/trips/${trip.code}/items`).then((r) => setItems(r.items)).catch(() => setItems([])) }, [trip.code])
  if (over || !items) return null
  const tick = (id) => {
    const next = packed.includes(id) ? packed.filter((x) => x !== id) : [...packed, id]
    setPacked(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* only for this visit */ }
  }
  const send = (fn) => a.run(async () => setItems((await fn()).items))
  const add = (names) => send(() => post(`/trips/${trip.code}/items`, { names }))
  const left = ideas.group.filter((g) => !items.some((i) => i.name.toLowerCase() === g.toLowerCase()))
  const done = ideas.mine.filter(([id]) => packed.includes(id)).length
  return (
    <div id="packing" className="scroll-mt-24">
      <Section title="What to pack" text="Made for the places on this route.">
        <p className="flex items-baseline justify-between font-bold"><span>For you</span><span className="text-sm font-normal text-muted">{done} of {ideas.mine.length} packed</span></p>
        <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">{ideas.mine.map(([id, text]) => (
          <li key={id}><label className="flex cursor-pointer items-center gap-3 py-2"><input type="checkbox" checked={packed.includes(id)} onChange={() => tick(id)} className="h-5 w-5 shrink-0 accent-[var(--brand)]" /><span className={packed.includes(id) ? 'text-muted line-through' : ''}>{text}</span></label></li>
        ))}</ul>
        <p className="mt-6 font-bold">One is enough for the group</p>
        {items.length > 0 && <ul className="mt-2 divide-y divide-line">{items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1"><span className="font-semibold">{i.name}</span>{i.by && <span className="block text-sm text-muted">{i.mine ? 'You bring it' : `${i.by} brings it`}</span>}</span>
            {(!i.by || i.mine) && <button disabled={a.busy} onClick={() => send(() => post(`/items/${i.id}/bring`, { bring: !i.mine }))} className={`${i.mine ? btn.ghost : btn.primary} !px-3.5 !py-2 text-sm`}>{i.mine ? 'I can not' : 'I bring it'}</button>}
            {i.canRemove && <button disabled={a.busy} onClick={() => send(() => del(`/items/${i.id}`))} aria-label={`Remove ${tr(i.name)}`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-2"><X className="h-4 w-4" /></button>}
          </li>
        ))}</ul>}
        {left.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{left.map((g) => <button key={g} disabled={a.busy} onClick={() => add([g])} className="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium ring-1 ring-inset ring-line hover:bg-surface-2"><Plus className="h-3.5 w-3.5" /> <span>{g}</span></button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim().length > 1) { add([name.trim()]); setName('') } }} className="mt-3 flex gap-2"><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-label="Something else" placeholder="Something else" className={input} /><button disabled={a.busy || name.trim().length < 2} className={btn.ghost}>Add</button></form>
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      </Section>
    </div>
  )
}

// Offers from guides (organiser), and the guide's note once the trip is confirmed
export function GuidePanel({ trip, reload }) {
  const [offers, setOffers] = useState([])
  const a = useAction()
  const organiser = trip.viewer.role === 'ORGANISER'
  const choosing = ['OPEN', 'FULL', 'BOOKING'].includes(trip.status)
  const guide = trip.bookings?.find((b) => b.kind === 'GUIDE' && ['ACCEPTED', 'COMPLETED'].includes(b.status))
  const load = () => choosing && get(`/trips/${trip.code}/guide-offers`).then((r) => setOffers(r.offers)).catch(() => null)
  useEffect(() => { load() }, [trip.code, trip.status, trip.bookings?.length])
  useLive((type, n) => type === 'notification' && n.type === 'GUIDE_OFFER' && load())
  if (guide) return (
    <div id="guide" className="scroll-mt-24">
      <Section title="Your guide">
        <p><Link to={`/listings/${guide.listing.id}`} className="text-lg font-bold hover:underline">{guide.partner.firstName}</Link><span className="text-muted">, {guide.listing.name}</span></p>
        {guide.partner.phone && <p className="mt-1"><a href={`tel:${guide.partner.phone}`} className="font-semibold text-brand hover:underline">{guide.partner.phone}</a></p>}
        {guide.partnerNote && <blockquote className="mt-4 whitespace-pre-line rounded-2xl bg-brand-soft px-5 py-4">{guide.partnerNote}</blockquote>}
      </Section>
    </div>
  )
  if (!choosing || (!offers.length && !organiser)) return null
  return (
    <div id="guide" className="scroll-mt-24">
      <Section title="A guide for your trip" text={offers.length ? 'These licensed guides want to lead your group.' : undefined}>
        {offers.length === 0 ? <p className="text-muted">Optional. Licensed guides can see this trip and send you an offer. You can also <Link to="/guides" className="font-semibold text-brand hover:underline">look at the guides</Link> and book one after you lock the group.</p> : (
          <ul className="space-y-3">{offers.map((o) => (
            <li key={o.id} className="flex flex-wrap gap-4 rounded-2xl bg-surface-2 p-4">
              <ListingPhoto l={o.guide} className="h-24 w-20 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p><Link to={`/listings/${o.guide.id}`} className="text-lg font-bold hover:underline">{o.guide.host.firstName}</Link></p>
                <p className="text-sm text-muted">{tr(GUIDE_TYPE[o.guide.details.guideType])}{o.guide.details.languages?.length ? ` · ${o.guide.details.languages.map(tr).join(', ')}` : ''}</p>
                {o.note && <p className="mt-1.5">“{o.note}”</p>}
              </div>
              <div className="text-right"><b className="text-xl">{rs(o.price)}</b><span className="block text-sm text-muted">{rs(Math.ceil(o.price / trip.members.length))} each</span><Countdown to={o.validUntil} className="text-xs" /></div>
              {organiser && <div className="w-full">{trip.status === 'BOOKING' ? <button disabled={a.busy} onClick={() => a.run(async () => { await post(`/guide-offers/${o.id}/accept`); reload() })} className={btn.primary}><Compass className="h-4 w-4" /> <span>Choose this guide</span></button> : <p className="text-sm text-muted">You can choose a guide after you lock the group.</p>}</div>}
            </li>
          ))}</ul>
        )}
        {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      </Section>
    </div>
  )
}

const TOPIC = { budget: 'budget', pace: 'pace of the day', wake_time: 'mornings' }
export function MatchBox({ trip, user }) {
  const likes = trip.likes ?? []
  const none = trip.match == null
  if (none && !likes.length) return user && trip.viewer.role === 'VISITOR' ? <p className="mt-4 rounded-2xl bg-surface-2 px-4 py-3 text-sm">See how well this group fits you. <Link to="/me/profile#likes" className="font-semibold text-brand hover:underline">Tell us what you like</Link></p> : null
  const { good = [], talk = [] } = trip.matchWhy ?? {}
  return (
    <div className="mt-4 rounded-2xl bg-brand-soft px-4 py-3">
      <p className="font-semibold text-brand">{none ? 'This trip fits what you like' : trip.match >= 75 ? `Good match: ${trip.match}%` : `${trip.match}% match with the group`}</p>
      {likes.length > 0 && <p className="mt-1 flex items-start gap-1.5 text-sm"><Heart className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> <span>{`You like: ${likes.map(tr).join(', ')}`}</span></p>}
      {good.length > 0 && <p className="mt-1 text-sm">You agree on: {good.map((k) => tr(TOPIC[k])).join(', ')}</p>}
      {talk.length > 0 && <p className="mt-0.5 text-sm text-muted">Good to talk about first: {talk.map((k) => tr(TOPIC[k])).join(', ')}</p>}
      {none && <p className="mt-1 text-sm"><Link to="/me/profile#style" className="font-semibold text-brand hover:underline">Answer 6 questions</Link> <span>to see how well the group fits you too.</span></p>}
    </div>
  )
}

export function GreenLine({ trip }) {
  const saved = carbonSaved({ km: Number(trip.km), people: trip.members.length, vehicle: trip.vehicle })
  if (!saved) return null
  return (
    <details className="mt-4 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-success"><Leaf className="h-4 w-4" /> <span>Sharing saves about {saved.kg} kg of CO₂</span></summary>
      <p className="mt-1.5 text-muted">One vehicle for {trip.members.length} people instead of {saved.cars} cars with two people each, over {Math.round(trip.km)} km. An estimate from average fuel use.</p>
    </details>
  )
}
