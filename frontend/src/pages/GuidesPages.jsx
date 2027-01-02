import About from '../components/About'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BadgeCheck, Languages, MapPin, Search, Star } from 'lucide-react'
import { get, post } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { settingOf, useConfig } from '../config/useConfig'
import { Notice, PageLoader, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import PageHero from '../components/PageHero'
import { GUIDE_LANGUAGES, GUIDE_SKILLS, LICENCES, isGuide } from '../lib/guides'
import { rs } from '../lib/format'
import { PLACE_BY_ID } from '../lib/places'
import { tr } from '../i18n/runtime.js'
import { GUIDE_TYPE, ListingPhoto } from './ServicesPages'

export function GuideCard({ g }) {
  return (
    <Link to={`/listings/${g.id}`} className="group block">
      <ListingPhoto l={g} className="aspect-[4/5] w-full rounded-3xl" />
      <div className="mt-3.5 flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{g.host.firstName}</h3>
        {g.rating ? <span className="inline-flex items-center gap-1 font-semibold"><Star className="h-4 w-4 fill-accent text-accent" /> {Number(g.rating).toFixed(1)}</span> : <span className="text-sm text-muted">New</span>}
      </div>
      <p className="line-clamp-1 text-muted">{g.name}</p>
      <p className="mt-1.5 flex items-center gap-1.5 text-sm"><BadgeCheck className="h-4 w-4 shrink-0 text-brand" /> <span>{GUIDE_TYPE[g.details.guideType]}</span></p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin className="h-4 w-4 shrink-0" /> <span>{g.place}</span></p>
      {g.details.languages?.length > 0 && <p className="mt-1 flex items-start gap-1.5 text-sm text-muted"><Languages className="mt-0.5 h-4 w-4 shrink-0" /> <span>{g.details.languages.map(tr).join(', ')}</span></p>}
      <p className="mt-2"><b className="text-lg">{rs(g.from)}</b> <span className="text-sm text-muted">a day for the whole group</span><About rs={g.from} /></p>
    </Link>
  )
}

// Find a licensed guide: by language, by what they know, by dates
export function GuidesPage() {
  const [guides, setGuides] = useState(null)
  const [f, setF] = useState({ q: '', language: '', skill: '', type: '', from: '', to: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  useEffect(() => {
    if (f.to && f.from && f.to < f.from) return
    get('/guides', f.from ? { from: f.from, to: f.to || f.from } : {}).then((r) => { setGuides(r.guides); setError('') }).catch((e) => { setError(e.message); setGuides([]) })
  }, [f.from, f.to])
  const shown = useMemo(() => (guides ?? []).filter((g) => {
    const q = f.q.trim().toLowerCase()
    return (!q || [g.name, g.place, tr(g.place), g.host.firstName].some((x) => x.toLowerCase().includes(q)))
      && (!f.language || g.details.languages?.some((l) => l.toLowerCase() === f.language.toLowerCase())) && (!f.skill || g.details.skills?.includes(f.skill)) && (!f.type || g.details.guideType === f.type)
  }), [guides, f])
  const today = new Date().toISOString().slice(0, 10)
  const box = 'flex items-center gap-3 rounded-2xl bg-surface px-4'
  const field = 'h-12 w-full bg-transparent text-sm font-medium outline-none placeholder:text-muted'
  return (
    <div className="pb-20">
      <PageHero title="Find a guide" text="Every guide here has shown a government licence and their own ID to a person at Yaluwo.">
        <div className="day grid gap-2 rounded-3xl bg-surface-2 p-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <label className={box}><Search className="h-5 w-5 shrink-0 text-muted" /><input value={f.q} onChange={set('q')} aria-label="Name or town" placeholder="Name or town" className={field} /></label>
          <label className={box}><select value={f.language} onChange={set('language')} aria-label="Language" className={field}><option value="">Any language</option>{GUIDE_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
          <label className={box}><span className="shrink-0 text-sm text-muted">From</span><input type="date" min={today} value={f.from} onChange={set('from')} className={field} /></label>
          <label className={box}><span className="shrink-0 text-sm text-muted">To</span><input type="date" min={f.from || today} value={f.to} onChange={set('to')} disabled={!f.from} className={`${field} disabled:opacity-50`} /></label>
        </div>
      </PageHero>
      <div className="wrap">
        <div role="group" aria-label="What the guide knows best" className="scrollbar-none mt-6 flex gap-2 overflow-x-auto pb-1">
          {GUIDE_SKILLS.map((s) => <button key={s} aria-pressed={f.skill === s} onClick={() => setF({ ...f, skill: f.skill === s ? '' : s })} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${f.skill === s ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}>{s}</button>)}
        </div>
        {error && <Notice tone="danger" className="mt-6">{error}</Notice>}
        <h2 className="sr-only">Guides</h2>
        {!guides ? <PageLoader /> : shown.length ? (
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{shown.map((g) => <GuideCard key={g.id} g={g} />)}</div>
        ) : (
          <div className="mt-8 grid overflow-hidden rounded-4xl bg-brand-soft md:grid-cols-2"><div className="self-center p-8 sm:p-12">
            <h3 className="text-3xl font-bold tracking-tight md:text-4xl">{guides.length ? 'No guide fits all of that' : 'The first guides are joining now'}</h3>
            <p className="mt-2 max-w-lg text-muted">{guides.length ? 'Try other dates or another language.' : 'Are you a licensed guide? You can be the first one people see.'}</p>
            {guides.length ? <button onClick={() => setF({ q: '', language: '', skill: '', type: '', from: '', to: '' })} className={`${btn.ghost} mt-6`}>Show all guides</button> : <Link to="/guides/join" className={`${btn.primary} mt-6`}>Guide with Yaluwo</Link>}
          </div><img src={(PLACE_BY_ID['adams'] ?? PLACE_BY_ID.sigiriya).photos[0].src} alt="" loading="lazy" className="h-64 w-full object-cover md:h-full md:max-h-[26rem]" /></div>
        )}
        {guides?.length > 0 && <p className="mt-14 text-muted">Are you a licensed guide? <Link to="/guides/join" className="font-semibold text-brand underline-offset-4 hover:underline">Guide with Yaluwo</Link></p>}
      </div>
    </div>
  )
}

// The page a guide lands on: what it is, what they earn, how to start, and the guide login
export function GuideJoinPage() {
  const { user, reloadUser, setMode } = useAuth()
  const navigate = useNavigate()
  const config = useConfig()
  const a = useAction()
  const [price, setPrice] = useState(12000)
  const [days, setDays] = useState(3)
  const pct = Number(settingOf(config, 'fees.commission_pct', 10))
  const photo = PLACE_BY_ID['adams']?.photos?.[0] ?? PLACE_BY_ID.sigiriya.photos[0]
  const total = Math.max(0, Number(price) || 0) * days
  const guide = isGuide(user)
  const add = () => a.run(async () => { await post('/me/guide'); await reloadUser(); setMode('partner'); navigate('/partner?welcome=1') })
  return (
    <div className="pb-20">
      <section className="wrap grid items-end gap-8 pt-28 md:pt-32 lg:grid-cols-[1.05fr_1fr]">
        <div className="lg:pb-8">
          <h1 className="text-[clamp(2.4rem,5.4vw,4.4rem)]">You know the island. We bring the group.</h1>
          <p className="mt-4 max-w-[46ch] text-lg text-muted">Yaluwo is for guides with an SLTDA licence. Groups see your profile, you choose the trips and your price, and your money is held safely until the trip is done.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {guide ? <Link to="/partner" className={btn.primary}>Open my guide desk <ArrowRight className="h-4 w-4" /></Link> : user ? <button onClick={add} disabled={a.busy} className={btn.primary}>Add a guide desk to my account</button> : (
              <><Link to="/signup?role=GUIDE" className={btn.primary}>Become a guide</Link><Link to="/login?as=guide" className={btn.ghost}>Guide login</Link></>
            )}
          </div>
          {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
        </div>
        <img src={photo.src} alt="" className="h-72 w-full rounded-3xl object-cover sm:h-96 lg:h-[30rem]" style={{ backgroundColor: photo.c }} />
      </section>

      <section className="wrap mt-16 grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div>
          <h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">What you earn</h2>
          <p className="mt-3 text-muted">You set one price for a full day, for the whole group.</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold">Your day price (Rs)<input type="number" min={500} step={500} value={price} onChange={(e) => setPrice(e.target.value)} className={`${input} mt-1.5`} /></label>
            <label className="text-sm font-semibold">Days on the trip<input type="number" min={1} max={14} value={days} onChange={(e) => setDays(Math.max(1, Math.min(14, Number(e.target.value) || 1)))} className={`${input} mt-1.5`} /></label>
          </div>
          <dl className="mt-5 divide-y divide-line" aria-live="polite">
            <div className="flex justify-between py-3"><dt className="text-muted">The group pays</dt><dd className="font-semibold">{rs(total)}</dd></div>
            <div className="flex justify-between py-3"><dt className="text-muted">Yaluwo commission, {pct}%</dt><dd className="font-semibold">{rs(Math.round(total * pct / 100))}</dd></div>
            <div className="flex items-baseline justify-between py-3"><dt className="font-semibold">You receive</dt><dd className="text-3xl font-bold tracking-tight text-brand">{rs(Math.round(total * (1 - pct / 100)))}</dd></div>
          </dl>
          <p className="text-sm text-muted">No joining fee and no monthly fee.</p>
        </div>
        <div>
          <h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">How to start</h2>
          <ol className="mt-6 space-y-5">
            {[['Make your account', 'With your email and mobile number. Choose Tour guide.'], ['Show your ID', 'The camera takes your face and both sides of your NIC.'], ['Make your profile', 'Languages, what you know best, photos and your day price.'], ['Send your SLTDA licence', 'A person checks it, normally within 24 hours.'], ['Choose your trips', 'Send offers to groups, or wait for them to ask you.']].map(([t, x], i) => (
              <li key={t} className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand font-bold text-on-brand">{i + 1}</span><span><b className="block">{t}</b><span className="text-muted">{x}</span></span></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mt-16 bg-surface-2 py-14">
        <div className="wrap grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">Which licence do you have?</h2>
            <dl className="mt-6 divide-y divide-line border-y border-line">{LICENCES.map(([id, name, text]) => <div key={id} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr]"><dt className="font-semibold">{name}</dt><dd className="text-muted">{text}</dd></div>)}</dl>
            <p className="mt-4 text-sm text-muted">No licence yet? Only guides licensed by the Sri Lanka Tourism Development Authority can be listed. Their website explains the courses: <a href="https://www.sltda.gov.lk" target="_blank" rel="noreferrer" className="font-semibold text-brand underline">sltda.gov.lk</a></p>
          </div>
          <div>
            <h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">Your guide desk</h2>
            <ul className="mt-6 space-y-4">
              {[['Trips that fit your licence', 'You only see groups you may lead, on days you are free.'], ['A calendar', 'Close the days you do not work. Booked days fill in by themselves.'], ['A sheet for each trip', 'Route, day plan, who is coming, languages and meals, ready to print.'], ['A note to your group', 'Tell everyone when to meet and what to wear.'], ['Reviews', 'Groups rate you after the trip, and you rate them.']].map(([t, x]) => <li key={t}><b className="block">{t}</b><span className="text-muted">{x}</span></li>)}
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}
