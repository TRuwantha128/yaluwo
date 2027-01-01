import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowRight, Plane } from 'lucide-react'
import { lang } from '../../i18n/runtime.js'
import NotFound from '../NotFound'
import { Breadcrumbs } from '../../components/places'
import { Credit, Flag, OnlyHere, PinMap, SameHere, WorldCard, WorldPhoto } from '../../components/World'
import Regions from './Regions'
import VoteBox from './VoteBox'
import { Notice } from '../../components/form'
import { btn } from '../../components/ui'
import { THEMES } from '../../data/worldThemes'
import { useAuth } from '../../auth/AuthProvider'
import { describeWeather, useLiveWeather } from '../../hooks/useLiveWeather'
import { SOURCE, useRates } from '../../lib/currency'
import { likeInSriLanka } from '../../lib/myWorld'
import { useWiki } from '../../lib/wiki'
import { COUNTRY, SIDES, countryUrl, hoursFrom, kmFromColombo, nameOf, pinAt, timeThere } from '../../lib/world'

// Where the capital is, asked only for its weather
function useCapital(c) {
  const [at, setAt] = useState([])
  useEffect(() => {
    let on = true
    setAt([])
    if (!c) return
    fetch(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: c.capital.replace(/ D\.C\.$/, ''), countryCode: c.cc, count: '1' })}`).then((r) => r.json()).then((r) => { const x = r.results?.[0]; if (on && x) setAt([{ id: 'capital', lat: x.latitude, lng: x.longitude }]) }).catch(() => null)
    return () => { on = false }
  }, [c])
  return at
}
function Weather({ at }) {
  const { data } = useLiveWeather(at)
  const w = data.capital
  if (!w) return null
  const d = describeWeather(w.code)
  return <span className="inline-flex items-center gap-1.5"><d.Icon className="h-4 w-4 text-brand" /> <span translate="no">{w.temp}°C</span> <span>{d.label}</span></span>
}
const Fact = ({ label, children, note }) => <div className="border-t border-line py-4 has-[dd:empty]:hidden"><dt className="text-sm text-muted">{label}</dt><dd className="mt-0.5 font-semibold">{children}{note && <span className="block text-sm font-normal text-muted">{note}</span>}</dd></div>

// Money there in rupees, always in an amount that is easy to think about
function moneyLine([code], rates) {
  const rate = Number(rates?.[code])
  if (!rate) return null
  let n = 1
  while (n / rate < 20 && n < 1e6) n *= 10
  const rs = n / rate
  return `${n.toLocaleString('en')} ${code} ≈ Rs ${Math.round(rs).toLocaleString('en')}`
}

const moneyName = ([code, name]) => { try { const n = lang === 'en' ? name : new Intl.DisplayNames([lang], { type: 'currency' }).of(code); return n === code ? name : n } catch { return name } }

export default function CountryPage() {
  const { cc } = useParams()
  const c = COUNTRY[cc.toUpperCase()]
  const { user } = useAuth()
  const { data, error, retry } = useWiki(c?.places ?? [])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 20000); return () => clearInterval(t) }, [])
  const rates = useRates()
  const capital = useCapital(c)
  const like = useMemo(() => (c ? likeInSriLanka(c.places) : []), [c])
  if (cc.toUpperCase() === 'LK') return <Navigate to="/places" replace />
  if (!c) return <NotFound />
  const name = nameOf(c)
  const hours = hoursFrom(c.tz, now)
  const first = c.places.find((p) => data?.[p.title]?.photo)
  const big = first && data[first.title].photo
  const money = moneyLine(c.money, rates)
  const pins = c.places.map((p) => data?.[p.title]).filter((x) => x?.lat != null)
  return (
    <div className="pb-20 pt-28">
      <div className="wrap">
        <Breadcrumbs items={[['World', '/world'], [name]]} />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.55fr_1fr] lg:gap-12">
          <div>
            <div className={`relative aspect-[16/10] overflow-hidden rounded-3xl bg-surface-2 ${!data && !error ? 'animate-pulse' : ''}`}>{big && <WorldPhoto key={big.file} photo={big} large eager alt={first.name} />}{!big && (data || error) && <span className="absolute inset-0 grid place-items-center"><Flag cc={c.cc} className="w-32" /></span>}</div>
            {big && <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm text-muted"><span translate="no">{data[first.title].name ?? first.name}</span><Credit photo={big} /></div>}
          </div>
          <div>
            <div className="flex items-center gap-4"><Flag cc={c.cc} className="w-16" /><p className="font-semibold text-brand">{SIDES.find(([s]) => s === c.side)[1]}</p></div>
            <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-[-0.03em] md:text-5xl" translate="no">{name}</h1>
            <dl className="mt-6 grid grid-cols-2 gap-x-6">
              <Fact label="Capital"><span translate="no">{c.capital}</span></Fact>
              <Fact label="Time there now"><span translate="no">{timeThere(c.tz, now)}</span></Fact>
              {capital.length > 0 && <Fact label="Weather in the capital"><Weather at={capital} /></Fact>}
              <Fact label="Money" note={money && <span translate="no">{money}</span>}><span translate="no">{moneyName(c.money)}</span></Fact>
              <Fact label="Languages"><span translate="no">{c.speaks.slice(0, 4).join(', ')}</span></Fact>
              <Fact label="On the road">{c.left ? 'They drive on the left, like in Sri Lanka' : 'They drive on the right. In Sri Lanka it is the left'}</Fact>
              <Fact label="Phone code"><span translate="no">{c.dial}</span></Fact>
              {c.sos && <Fact label="Emergency number" note={c.sos.includes('/') ? 'Police / ambulance. Check it when you arrive.' : 'Check it when you arrive.'}><span translate="no">{c.sos}</span></Fact>}
            </dl>
            <Link to={`/trips/new?country=${c.cc}`} className={`${btn.primary} mb-3 mt-2`}><Plane className="h-4 w-4" /> <span>{`Make a group trip to ${name}`}</span></Link>
            <p className="mb-3"><Link to={`/trips?country=${c.cc}`} className="font-semibold text-brand underline underline-offset-4">Trips that are open now</Link></p>
            {money && <a href={SOURCE} target="_blank" rel="noreferrer" className="text-xs text-muted underline" translate="no">Rates By Exchange Rate API</a>}
          </div>
        </div>

        <section className="mt-16">
          <h2 className="text-3xl font-bold tracking-tight">Famous places</h2>
          {error && <Notice tone="warning" className="mt-5">The photos could not be loaded. <button type="button" onClick={retry} className="font-semibold underline">Try again</button></Notice>}
          <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-3">{c.places.map((p) => <WorldCard key={p.id} place={p} info={data?.[p.title]} waiting={!data && !error} />)}</div>
        </section>

        <Regions country={c} name={name} />

        <section className="mt-16 grid items-start gap-8 lg:grid-cols-[1fr_1.1fr]">
          <PinMap cc={c.cc} label={`Map of ${name} with its famous places`} pins={pins.map((x) => ({ at: (m) => pinAt(m, x.lat, x.lng) }))} className="aspect-[4/3]" />
          <div>
            <h2 className="text-3xl font-bold tracking-tight"><span>{`From ${name} to Sri Lanka`}</span></h2>
            <ul className="mt-5 space-y-3">
              <li><span>{`It is about ${kmFromColombo(c.at).toLocaleString('en')} km to Colombo by air.`}</span></li>
              <li>{hours === 0 ? 'The time is the same.' : hours < 0 ? <span>{`The clock in Sri Lanka is ${-hours} hours ahead.`}</span> : <span>{`The clock in Sri Lanka is ${hours} hours behind.`}</span>}</li>
              <li>Join with your passport and your own mobile number. You do not need a Sri Lankan number to travel.</li>
              <li>Prices are in rupees. The language menu at the top can show them in your money too.</li>
              <li><span>Check the visa rules before you buy a ticket:</span> <a href="https://www.eta.gov.lk" target="_blank" rel="noreferrer" className="font-semibold text-brand underline underline-offset-4">official visa page</a></li>
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              {!user && <Link to={`/signup?from=${c.cc}`} className={btn.primary}>Create my account</Link>}
              <Link to="/trips" className={user ? btn.primary : btn.ghost}>See trips in Sri Lanka <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>

        <section className="mt-16">
          <h2 className="text-3xl font-bold tracking-tight"><span>{`Like ${name}? See this in Sri Lanka`}</span></h2>
          <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{like.map((x) => <SameHere key={x.place.id} place={x.place} theme={x.theme} line={THEMES[x.theme].line} />)}</div>
        </section>
        <OnlyHere className="mt-14" />
        <section className="mt-10"><VoteBox key={c.cc} country={c.cc} /></section>
        <Link to="/world" className="mt-10 inline-block font-semibold text-brand underline underline-offset-4">All countries</Link>
      </div>
    </div>
  )
}
