import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ExternalLink, Eye, Plus, Search, ShieldAlert, Sparkles, X } from 'lucide-react'
import { get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { Field, Notice, PageLoader, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import { MACHINE, lang as here, setLanguage } from '../i18n/runtime.js'
import { allLanguages, ownCode } from '../lib/languageList'
import NotFound from './NotFound'

const percent = (l) => (l.done >= l.total ? 100 : Math.min(99, Math.floor((l.done / l.total) * 100)))
function Bar({ l }) {
  const p = percent(l)
  return <div role="progressbar" aria-label={l.nameEn} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} className="h-2.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(p, l.done ? 1 : 0)}%` }} /></div>
}

function AddLanguage({ have, onClose }) {
  const navigate = useNavigate()
  const a = useAction()
  const [q, setQ] = useState('')
  const [f, setF] = useState(null) // the language that is not on the list
  const all = useMemo(allLanguages, [])
  const w = q.trim().toLowerCase()
  const hits = w ? all.filter((l) => l.nameEn.toLowerCase().includes(w) || l.name.toLowerCase().includes(w)).slice(0, 8) : []
  const start = (l) => a.run(async () => {
    if (have.includes(l.code)) return navigate(`/translate/${l.code}`)
    const { code } = await post('/languages', l)
    navigate(`/translate/${code}`)
  })
  return (
    <section className="rounded-3xl bg-surface-2 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4"><h2 className="text-xl font-bold">Which language?</h2><button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface"><X className="h-5 w-5" /></button></div>
      {f ? (
        <form onSubmit={(e) => { e.preventDefault(); start({ code: ownCode(f.nameEn), ...f }) }} className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Name in its own letters" error={a.fields.name}><input value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></Field>
          <Field label="Name in English" error={a.fields.nameEn}><input value={f.nameEn} maxLength={40} onChange={(e) => setF({ ...f, nameEn: e.target.value })} className={input} /></Field>
          <label className="flex items-center gap-3 sm:col-span-2"><input type="checkbox" checked={f.rtl} onChange={(e) => setF({ ...f, rtl: e.target.checked })} className="h-5 w-5 accent-[var(--brand-ui)]" /> <span>People write it from right to left</span></label>
          <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={a.busy || f.name.trim().length < 2 || ownCode(f.nameEn).length < 4} className={btn.primary}>Begin</button><button type="button" onClick={() => setF(null)} className={btn.ghost}>Back</button></div>
        </form>
      ) : (
        <>
          <label className="relative mt-3 block"><span className="sr-only">Search a language</span><Search className="absolute start-4 top-3.5 h-5 w-5 text-muted" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="French, हिन्दी, العربية…" className={`${input} !ps-12`} /></label>
          {hits.length > 0 && <ul className="mt-3 divide-y divide-line rounded-2xl bg-surface px-4">{hits.map((l) => <li key={l.code}><button disabled={a.busy} onClick={() => start(l)} className="flex w-full items-center justify-between gap-4 py-3 text-start"><span><b lang={l.code} translate="no">{l.name}</b> <span translate="no" className="text-muted">{l.nameEn}</span></span><span className="text-sm font-semibold text-brand">{have.includes(l.code) ? 'Open' : 'Begin'}</span></button></li>)}</ul>}
          {w && !hits.length && <p className="mt-4">We do not know this language.</p>}
          <button onClick={() => setF({ name: '', nameEn: q.trim(), rtl: false })} className="mt-4 font-semibold text-brand underline underline-offset-4">My language is not on the list</button>
        </>
      )}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
    </section>
  )
}

// /translate
export function TranslatePage() {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [add, setAdd] = useState(false)
  useEffect(() => { get('/languages').then(setD).catch(() => setD({ failed: true, total: 1, languages: [] })) }, [])
  return (
    <div className="wrap max-w-4xl pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.8rem)]">Translate Yaluwo</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Do you speak another language? Write a few sentences for the people who travel after you. Another person checks them, and then they are on the website.</p>
      <div className="mt-7">{add ? <AddLanguage have={(d?.languages ?? []).map((l) => l.code)} onClose={() => setAdd(false)} />
        : !user ? <Link to="/login?next=/translate" className={btn.primary}>Log in to add a language</Link>
          : user.verified ? <button onClick={() => setAdd(true)} className={btn.primary}><Plus className="h-4 w-4" /> <span>Add a language</span></button>
            : <Link to="/verify" className={btn.primary}>Verify your ID to add a language</Link>}</div>
      {!d ? <PageLoader /> : d.failed ? <Notice tone="warning" className="mt-8">The list cannot be loaded now. Try again in a minute.</Notice> : (
        <ul className="mt-10 divide-y divide-line border-y border-line">{d.languages.map((x) => { const l = { ...x, total: d.total }; return (
          <li key={l.code}><Link to={`/translate/${l.code}`} className="group grid items-center gap-x-6 gap-y-3 py-5 sm:grid-cols-[1fr_15rem_auto]">
            <span><b className="text-xl tracking-tight" lang={l.code} translate="no">{l.name}</b> <span className="text-muted">{l.nameEn}</span>
              <span className="block text-sm text-muted">{MACHINE.includes(l.code) ? 'A computer wrote it. Please help us to make it better.' : l.on ? 'On the website' : 'People are working on it'}{l.people > 0 && <>, <span>{l.people === 1 ? '1 person helps' : `${l.people} people help`}</span></>}</span></span>
            <span><Bar l={l} /><span className="mt-1.5 block text-sm">{`${percent(l)}% ready`}</span></span>
            <ArrowRight aria-hidden className="hidden h-5 w-5 transition group-hover:translate-x-1 sm:block" />
          </Link></li>) })}</ul>
      )}
    </div>
  )
}

// Words that stay as they are, shown so that nobody translates them
const Source = ({ text }) => <p lang="en" dir="ltr" translate="no" className="whitespace-pre-wrap text-xl font-semibold leading-relaxed sm:text-2xl">{text.split(/(\{\d+\})/).map((p, i) => (i % 2 ? <mark key={i} className="rounded-md bg-accent-soft px-1.5 text-ink">{p}</mark> : p))}</p>

function Help({ card, code, onText }) {
  const [can, setCan] = useState(false)
  const [busy, setBusy] = useState(false)
  const pair = useMemo(() => ({ sourceLanguage: 'en', targetLanguage: code }), [code])
  useEffect(() => { if ('Translator' in window) window.Translator.availability(pair).then((x) => setCan(x !== 'unavailable')).catch(() => null) }, [pair])
  if (code.startsWith('x-')) return null
  const go = async () => {
    setBusy(true)
    try { const t = await window.Translator.create(pair); onText(await t.translate(card.text)); t.destroy?.() } catch { setCan(false) } finally { setBusy(false) }
  }
  return can ? <button type="button" disabled={busy} onClick={go} className={btn.ghost}><Sparkles className="h-4 w-4" /> <span>{busy ? 'One moment…' : 'Computer idea'}</span></button>
    : <a href={`https://translate.google.com/?sl=en&tl=${code}&text=${encodeURIComponent(card.text)}&op=translate`} target="_blank" rel="noreferrer" className={btn.ghost}><ExternalLink className="h-4 w-4" /> <span>Google Translate</span></a>
}
const Careful = () => <p className="flex items-start gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm"><ShieldAlert className="h-5 w-5 shrink-0 text-accent" /> <span>This is about safety, money or the law. A person whom the team trusts reads it before it is used.</span></p>

// One text at a time. The answer goes out, and the next one comes.
function Writer({ l, q, base, onDone }) {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [text, setText] = useState('')
  const [said, setSaid] = useState(null)
  const skipped = useRef([])
  const box = useRef(null)
  const a = useAction()
  const load = useCallback(() => get(`/languages/${l.code}/cards`, { kind: 'write', q, skip: skipped.current.slice(-30).join(',') }).then(setD).catch(() => setD({ failed: true, cards: [] })), [l.code, q])
  useEffect(() => { skipped.current = []; setD(null); load() }, [load])
  const card = d?.cards[0]
  const now = card && (card.mine ?? card.live ?? base?.[card.text] ?? '')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setText(now ?? ''); a.setError('') }, [card?.word])
  if (!d) return <PageLoader />
  if (d.failed) return <Notice tone="warning">The texts cannot be loaded now. Try again in a minute.</Notice>
  if (!card) return <div className="rounded-3xl bg-brand-soft p-6 sm:p-8"><p className="text-xl font-bold">{q ? 'No text with these words' : 'Every text has an answer'}</p><p className="mt-1">{q ? 'Search in English, as it stands on the website.' : 'Now check what the others wrote.'}</p></div>
  const next = (skip) => {
    if (skip) skipped.current.push(card.word)
    const rest = d.cards.slice(1)
    if (rest.length > 2) setD({ ...d, left: d.left - (skip ? 0 : 1), cards: rest })
    else { if (!skip) skipped.current.push(card.word); load() }
    box.current?.focus()
  }
  const send = (e) => { e.preventDefault(); a.run(async () => { const { state } = await post(`/languages/${l.code}/texts`, { word: card.word, text }); setSaid(state === 'LIVE' ? 'Saved. It is on the website.' : 'Saved. Now another person checks it.'); onDone(); next(false) }) }
  const signs = card.text.match(/\{\d+\}/g) ?? []
  return (
    <form onSubmit={send} className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-8">
      <Source text={card.text} />
      {signs.length > 0 && <p className="mt-3 text-sm text-muted">{`Keep ${signs.join(' ')} in your text. A name or a number goes there.`}</p>}
      <label className="mt-5 block"><span className="text-sm font-semibold">{`Your text in ${l.nameEn}`}</span>
        <textarea ref={box} value={text} onChange={(e) => { setText(e.target.value); setSaid(null) }} lang={l.code} dir={l.rtl ? 'rtl' : 'ltr'} translate="no" spellCheck rows={Math.min(8, Math.max(2, Math.ceil(card.text.length / 55)))} className={`${input} mt-1.5 h-auto py-3 text-lg leading-relaxed`} /></label>
      {card.careful && !d.lead && <div className="mt-3"><Careful /></div>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {user ? <button disabled={a.busy || !text.trim() || text.trim() === now} className={btn.primary}>Save</button> : <Link to={`/login?next=/translate/${l.code}`} className={btn.primary}>Log in to save</Link>}
        <button type="button" onClick={() => next(true)} className={btn.ghost}>Skip</button>
        <Help key={card.word} card={card} code={l.code} onText={setText} />
      </div>
      <p role="status" className="mt-4 min-h-6 text-sm text-muted">{said ?? (q ? `${d.left} texts found` : `${d.left} texts to write`)}</p>
    </form>
  )
}

function Checker({ l, onDone }) {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const a = useAction()
  const skipped = useRef([])
  const load = useCallback(() => get(`/languages/${l.code}/cards`, { kind: 'check', skip: skipped.current.slice(-30).join(',') }).then(setD).catch(() => setD({ failed: true, cards: [] })), [l.code])
  useEffect(() => { load() }, [load])
  if (!d) return <PageLoader />
  if (d.failed) return <Notice tone="warning">The texts cannot be loaded now. Try again in a minute.</Notice>
  const card = d.cards[0]
  if (!card) return <div className="rounded-3xl bg-brand-soft p-6 sm:p-8"><p className="text-xl font-bold">Nothing to check now</p><p className="mt-1">Invite a friend who speaks this language, and check each other.</p></div>
  const next = () => (d.cards.length > 1 ? setD({ ...d, left: d.left - 1, cards: d.cards.slice(1) }) : load())
  const vote = (good) => a.run(async () => { await post(`/languages/texts/${card.id}/vote`, { good }); onDone(); next() })
  return (
    <div className="rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-8">
      <Source text={card.text} />
      <p lang={l.code} dir={l.rtl ? 'rtl' : 'ltr'} translate="no" className="mt-5 whitespace-pre-wrap rounded-2xl bg-surface-2 p-4 text-xl leading-relaxed">{card.answer}</p>
      {card.careful && !d.lead && <div className="mt-3"><Careful /></div>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <div className="mt-5 flex flex-wrap gap-2">
        {!user ? <Link to={`/login?next=/translate/${l.code}`} className={btn.primary}>Log in to check</Link> : !user.verified && !user.isAdmin ? <Link to="/verify" className={btn.primary}>Verify your ID to check texts</Link> : <><button disabled={a.busy} onClick={() => vote(true)} className={btn.primary}><Check className="h-4 w-4" /> <span>Good</span></button><button disabled={a.busy} onClick={() => vote(false)} className={btn.ghost}><X className="h-4 w-4" /> <span>Wrong</span></button></>}
        <button onClick={() => { skipped.current.push(card.id); next() }} className={btn.ghost}>I am not sure</button>
      </div>
      <p className="mt-4 text-sm text-muted">{d.left === 1 ? '1 text to check' : `${d.left} texts to check`}</p>
    </div>
  )
}

// /translate/:code
export function TranslateLanguagePage() {
  const { code } = useParams()
  const [d, setD] = useState(null)
  const [people, setPeople] = useState([])
  const [base, setBase] = useState(null)
  const [tab, setTab] = useState('write')
  const [q, setQ] = useState('')
  const [find, setFind] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => get('/languages').then(setD).catch(() => setD({ failed: true, languages: [] })), [])
  useEffect(() => { load(); get(`/languages/${code}/people`).then((r) => setPeople(r.people)).catch(() => null) }, [code, load])
  // The words that are on the website now, to make them better
  useEffect(() => {
    const file = { si: () => import('../i18n/si.json'), ta: () => import('../i18n/ta.json'), de: () => import('../i18n/de.json') }[code]
    if (file) file().then((m) => setBase(m.default)); else setBase(null)
  }, [code])
  useEffect(() => { const t = setTimeout(() => setFind(q.trim()), 400); return () => clearTimeout(t) }, [q])
  if (!d) return <PageLoader />
  if (d.failed) return <div className="wrap max-w-3xl pt-28"><Notice tone="warning">The list cannot be loaded now. Try again in a minute.</Notice></div>
  const l = d.languages.find((x) => x.code === code)
  if (!l) return <NotFound />
  const full = { ...l, total: d.total }
  const look = async () => { setBusy(true); if (!(await setLanguage(code))) setBusy(false) }
  return (
    <div className="wrap max-w-3xl pb-20 pt-28">
      <Link to="/translate" className="inline-flex items-center gap-2 font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> <span>All languages</span></Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]" lang={code} translate="no">{l.name}</h1>
        {(l.improved > 0 || l.builtIn) && here !== code && <button disabled={busy} onClick={look} className={btn.ghost}><Eye className="h-4 w-4" /> <span>{busy ? 'One moment…' : 'See the website in this language'}</span></button>}
      </div>
      <div className="mt-5"><Bar l={full} /><p className="mt-2 text-sm text-muted"><span>{`${percent(full)}% ready`}</span>, <span>{`${l.waiting} wait for a check`}</span></p></div>
      <div role="tablist" aria-label="What do you want to do?" className="mt-8 inline-flex rounded-2xl bg-surface-2 p-1">{[['write', 'Write'], ['check', 'Check']].map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-xl px-5 py-2.5 font-semibold ${tab === k ? 'bg-surface shadow-sm' : 'text-muted'}`}>{label}</button>)}</div>
      {tab === 'write' && <label className="relative mt-4 block"><span className="sr-only">Search a text</span><Search className="absolute start-4 top-3.5 h-5 w-5 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a text, to change it" className={`${input} !ps-12`} /></label>}
      <div className="mt-5">{tab === 'write' ? <Writer key={code} l={l} q={find} base={base} onDone={load} /> : <Checker key={code} l={l} onDone={load} />}</div>
      {people.length > 0 && <section className="mt-10"><h2 className="text-xl font-bold">Thank you</h2><p className="mt-2" translate="no">{people.map((p) => `${p.name} (${p.n})`).join(', ')}</p></section>}
    </div>
  )
}
