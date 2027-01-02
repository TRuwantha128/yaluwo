import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HeartPulse, Pencil, Phone, Printer, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { Field, Notice, input } from '../components/form'
import { btn } from '../components/ui'
import { ALLERGIES, BLOOD, HEAD, ILLNESS } from '../data/medicalCard'
import { formatDate } from '../i18n/dates.js'
import { lang, tr } from '../i18n/runtime.js'
import { EMPTY, clearCard, readCard, saveCard } from '../lib/medicalCard'

const AT = { en: 0, si: 1, ta: 2 }[lang] ?? 0
// My language first and large, the other two below it
const order = [AT, ...[0, 1, 2].filter((i) => i !== AT)]
const CODE = ['en', 'si', 'ta']
function Three({ words, big = false }) {
  return <span translate="no">{order.map((i, n) => <span key={i} lang={CODE[i]} className={`block ${n ? 'text-[0.8em] font-medium opacity-90' : big ? 'font-extrabold' : 'font-bold'}`}>{words[i]}</span>)}</span>
}
function Part({ head, children }) {
  return <section className="border-t-2 border-line py-4"><h2 className="text-sm leading-snug text-muted"><Three words={head} /></h2><div className="mt-2 text-2xl leading-snug">{children}</div></section>
}
const List = ({ all, ids, more }) => <ul className="space-y-3">{all.filter(([id]) => ids.includes(id)).map(([id, ...words]) => <li key={id}><Three words={words} big /></li>)}{more && <li translate="no" className="break-words font-bold">{more}</li>}</ul>

function Card({ card, onEdit, onRemove }) {
  const [sure, setSure] = useState(false)
  return (
    <>
      <article className="print-keep overflow-hidden rounded-3xl bg-surface ring-2 ring-danger">
        <div className="flex items-center gap-4 bg-danger px-5 py-4 text-white dark:text-black"><HeartPulse className="h-9 w-9 shrink-0" aria-hidden="true" /><h1 className="text-xl leading-snug"><Three words={HEAD.title} big /></h1></div>
        <div className="px-5 pb-5">
          <div className="flex items-start justify-between gap-4 py-4">
            <p translate="no" className="min-w-0 break-words text-3xl font-bold leading-tight">{card.name}</p>
            {card.blood && <div className="shrink-0 rounded-2xl bg-danger px-4 py-2 text-center text-white dark:text-black"><p translate="no" className="text-4xl font-extrabold">{card.blood}</p><p className="text-xs"><Three words={HEAD.blood} /></p></div>}
          </div>
          {(card.allergies.length > 0 || card.allergyMore) && <Part head={HEAD.allergies}><List all={ALLERGIES} ids={card.allergies} more={card.allergyMore} /></Part>}
          {(card.illness.length > 0 || card.illnessMore) && <Part head={HEAD.illness}><List all={ILLNESS} ids={card.illness} more={card.illnessMore} /></Part>}
          {card.medicines && <Part head={HEAD.medicines}><p translate="no" className="whitespace-pre-line break-words font-bold">{card.medicines}</p></Part>}
          {card.phone && <Part head={HEAD.call}><a href={`tel:${card.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-3 rounded-2xl bg-danger px-5 py-4 text-xl font-bold text-white dark:text-black"><Phone className="h-6 w-6 shrink-0" /> <span translate="no" className="min-w-0 break-words">{[card.family, card.phone].filter(Boolean).join(' ')}</span></a></Part>}
        </div>
      </article>
      <p className="no-print mt-3 text-sm text-muted"><span>{`Written by the traveller, not by a doctor. Saved on ${formatDate(new Date(card.savedAt), { day: 'numeric', month: 'long', year: 'numeric' })}.`}</span></p>
      <div className="no-print mt-5 flex flex-wrap gap-2">
        <a href="tel:1990" className="inline-flex items-center gap-2 rounded-2xl bg-danger px-5 py-3 font-bold text-white dark:text-black"><Phone className="h-4 w-4" /> <span>Ambulance 1990 (free)</span></a>
        <button type="button" onClick={onEdit} className={btn.ghost}><Pencil className="h-4 w-4" /> <span>Change</span></button>
        <button type="button" onClick={() => window.print()} className={btn.ghost}><Printer className="h-4 w-4" /> <span>Print</span></button>
        {sure ? <button type="button" onClick={onRemove} className="inline-flex items-center gap-2 rounded-2xl bg-danger px-5 py-3 font-semibold text-white dark:text-black"><Trash2 className="h-4 w-4" /> <span>Yes, remove it</span></button>
          : <button type="button" onClick={() => setSure(true)} className={`${btn.ghost} text-danger`}><Trash2 className="h-4 w-4" /> <span>Remove the card</span></button>}
      </div>
    </>
  )
}

function Ticks({ title, all, ids, onChange }) {
  return (
    <fieldset>
      <legend className="font-semibold">{title}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{all.map(([id, ...words]) => <label key={id} className={`flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 ring-1 ring-inset ${ids.includes(id) ? 'bg-brand-soft ring-brand' : 'bg-surface ring-line'}`}><input type="checkbox" checked={ids.includes(id)} onChange={() => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])} className="h-5 w-5 shrink-0 accent-[var(--brand-ui)]" /> <span translate="no">{AT ? words[AT] : tr(words[0])}</span></label>)}</div>
    </fieldset>
  )
}

// What a doctor must know if I cannot speak. It works without internet and without an account.
export default function CardPage() {
  const { user } = useAuth()
  const [card, setCard] = useState(readCard)
  const [f, setF] = useState(null)
  const [failed, setFailed] = useState(false)
  const now = f ?? (card ? null : { ...EMPTY, name: user?.fullName ?? '' })
  const set = (k) => (v) => setF({ ...now, [k]: v?.target ? v.target.value : v })
  const save = (e) => {
    e.preventDefault()
    const next = { ...now, name: now.name.trim() }
    if (!saveCard(next)) return setFailed(true)
    setCard(readCard()); setF(null); setFailed(false); window.scrollTo({ top: 0 })
  }
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20 pt-28">
      {card && !f ? <Card card={card} onEdit={() => setF(card)} onRemove={() => { clearCard(); setCard(null) }} /> : (
        <>
          <h1 className="text-4xl">Emergency card</h1>
          <p className="mt-3 text-lg text-muted">If you cannot speak, this tells a doctor what matters, in Sinhala, Tamil and English. It opens without internet.</p>
          <Notice className="mt-5">The card stays only on this phone. Yaluwo never sees it. Logging out removes it.</Notice>
          <form onSubmit={save} className="mt-7 space-y-6">
            <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
              <Field label="Name"><input value={now.name} maxLength={80} onChange={set('name')} autoComplete="name" className={input} /></Field>
              <Field label="Blood group"><select value={now.blood} onChange={set('blood')} className={input}><option value="">Not sure</option>{BLOOD.map((b) => <option key={b} value={b} translate="no">{b}</option>)}</select></Field>
            </div>
            <Ticks title="Allergies" all={ALLERGIES} ids={now.allergies} onChange={set('allergies')} />
            <Field label="Other allergies (optional)"><input value={now.allergyMore} maxLength={160} onChange={set('allergyMore')} className={input} /></Field>
            <Ticks title="Illness" all={ILLNESS} ids={now.illness} onChange={set('illness')} />
            <Field label="Other illness (optional)"><input value={now.illnessMore} maxLength={160} onChange={set('illnessMore')} className={input} /></Field>
            <Field label="Medicines you take (optional)" hint="copy the name from the packet"><textarea value={now.medicines} maxLength={300} rows={3} onChange={set('medicines')} className={`${input} !h-auto py-3`} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Somebody in your family"><input value={now.family} maxLength={60} onChange={set('family')} className={input} /></Field>
              <Field label="Their mobile number"><input type="tel" value={now.phone} maxLength={20} onChange={set('phone')} className={input} /></Field>
            </div>
            {failed && <Notice tone="danger">This browser blocks storage, so the card cannot be kept. Try a normal window, not a private one.</Notice>}
            <div className="flex flex-wrap gap-2"><button disabled={now.name.trim().length < 2} className={btn.primary}>Save on this phone</button>{card && <button type="button" onClick={() => setF(null)} className={btn.ghost}>Cancel</button>}</div>
            <p className="text-sm text-muted">Ask your doctor if you are not sure about a medicine or an illness. Keep a printed copy in your bag too: a phone can be locked or empty.</p>
          </form>
        </>
      )}
      <p className="no-print mt-8"><Link to="/help-near" className="font-semibold text-brand underline underline-offset-4">Hospital and police near me</Link></p>
    </div>
  )
}
