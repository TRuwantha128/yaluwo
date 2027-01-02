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
import { countryName, everyCountry } from '../../lib/globe'
import { useIsland } from '../../lib/where'
import { kmBetween, spotOf } from '../../lib/meet'
import { COUNTRY, SIDES, countryUrl, hoursFrom, kmFromColombo, nameOf, pinAt, timeThere } from '../../lib/world'
import Rays from '../../components/Rays'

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

// Money there in rupees for people from Sri Lanka, in dollars for the others, always in an amount that is easy to think about
function moneyLine([code], rates, island) {
  const rate = Number(rates?.[code])
  if (!rate) return null
  let n = 1
  while (n / rate < 20 && n < 1e6) n *= 10
  const rs = n / rate
  if (!island) return rates.USD && code !== 'USD' ? `${n.toLocaleString('en')} ${code} ≈ $${(rs * rates.USD).toFixed(rs * rates.USD < 10 ? 2 : 0)}` : null
  return `${n.toLocaleString('en')} ${code} ≈ Rs ${Math.round(rs).toLocaleString('en')}`
}

const moneyName = ([code, name]) => { try { const n = lang === 'en' ? name : new Intl.DisplayNames([lang], { type: 'currency' }).of(code); return n === code ? name : n } catch { return name } }

function FromHere({ c, name, hours, user }) {
  return (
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
  )
}
// The countries around it, and how far they are from each other
function Near({ c, name }) {
  const list = useMemo(() => everyCountry().filter((x) => x.cc !== c.cc).map((x) => ({ x, km: kmBetween(c.at, spotOf(x.cc)) })).sort((a, b) => a.km - b.km).slice(0, 6), [c])
  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight"><span>{`Close to ${name}`}</span></h2>
      <p className="mt-2 text-lg text-muted">Put two countries in one journey, or meet friends who live next door.</p>
      <ul className="mt-5 grid gap-x-6 sm:grid-cols-2">{list.map(({ x, km }) => <li key={x.cc} className="border-t border-line"><Link to={countryUrl(x.cc)} className="group flex items-center gap-3 py-3.5"><Flag cc={x.cc} /><b className="min-w-0 flex-1 group-hover:underline" translate="no">{countryName(x)}</b><span className="text-sm text-muted" translate="no">{(Math.round(km / 50) * 50).toLocaleString('en')} km</span></Link></li>)}</ul>
      <Link to="/meet" className={`${btn.ghost} mt-7`}><span>Where can we meet?</span> <ArrowRight className="h-4 w-4" /></Link>
    </div>
  )
}

export default function CountryPage() {
  const { cc } = useParams()
  const c = COUNTRY[cc.toUpperCase()]
  const { user } = useAuth()
  const island = useIsland()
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
  const money = moneyLine(c.money, rates, island)
  const pins = c.places.map((p) => data?.[p.title]).filter((x) => x?.lat != null)
  return (
    <div className="pb-20">
      <header className="sky relative isolate overflow-hidden">
        <div className={`absolute inset-0 -z-10 md:start-[30%] ${!data && !error ? 'animate-pulse bg-surface' : ''}`}>{big ? <WorldPhoto key={big.file} photo={big} large eager alt={first.name} /> : (data || error) && <Rays seed={c.cc} className="h-full w-full" />}</div>
        <span aria-hidden="true" className="country-shade absolute inset-0 -z-10" />
        <div className="wrap flex min-h-[34rem] flex-col pb-10 pt-28 md:min-h-[min(44rem,88svh)] md:pb-14">
          <Breadcrumbs items={[['World', '/world'], [name]]} />
          <div className="mt-auto pt-24">
            <p className="flex items-center gap-3 font-semibold"><Flag cc={c.cc} className="w-12" /> <span>{SIDES.find(([s]) => s === c.side)[1]}</span></p>
            <h1 className="mt-4 max-w-[12ch] text-[clamp(2.8rem,8vw,7rem)] !leading-[0.96]" translate="no">{name}</h1>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={`/trips/new?country=${c.cc}`} className={btn.primary}><Plane className="h-4 w-4" /> <span>{`Make a group trip to ${name}`}</span></Link>
              <Link to={`/trips?country=${c.cc}`} className={btn.ghost}>Trips that are open now</Link>
            </div>
            {big && <p className="mt-6 flex flex-wrap gap-x-4 text-sm text-white/85"><span translate="no">{data[first.title].name ?? first.name}</span><Credit photo={big} /></p>}
          </div>
        </div>
      </header>
      <div className="wrap">
        <dl className="mt-10 grid grid-cols-2 gap-x-6 md:grid-cols-4 md:gap-x-8">
              <Fact label="Capital"><span translate="no">{c.capital}</span></Fact>
              <Fact label="Time there now"><span translate="no">{timeThere(c.tz, now)}</span></Fact>
              {capital.length > 0 && <Fact label="Weather in the capital"><Weather at={capital} /></Fact>}
              <Fact label="Money" note={money && <span translate="no">{money}</span>}><span translate="no">{moneyName(c.money)}</span></Fact>
              <Fact label="Languages"><span translate="no">{c.speaks.slice(0, 4).join(', ')}</span></Fact>
              <Fact label="On the road">{c.left ? 'They drive on the left' : 'They drive on the right'}</Fact>
              <Fact label="Phone code"><span translate="no">{c.dial}</span></Fact>
              {c.sos && <Fact label="Emergency number" note={c.sos.includes('/') ? 'Police / ambulance. Check it when you arrive.' : 'Check it when you arrive.'}><span translate="no">{c.sos}</span></Fact>}
        </dl>
        {money && <a href={SOURCE} target="_blank" rel="noreferrer" className="text-xs text-muted underline" translate="no">Rates By Exchange Rate API</a>}

        <section className="mt-16">
          <h2 className="text-3xl font-bold tracking-tight">Famous places</h2>
          {error && <Notice tone="warning" className="mt-5">The photos could not be loaded. <button type="button" onClick={retry} className="font-semibold underline">Try again</button></Notice>}
          <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-3">{c.places.map((p) => <WorldCard key={p.id} place={p} info={data?.[p.title]} waiting={!data && !error} />)}</div>
        </section>

        <Regions country={c} name={name} />

        <section className="mt-16 grid items-start gap-8 lg:grid-cols-[1fr_1.1fr]">
          <PinMap cc={c.cc} label={`Map of ${name} with its famous places`} pins={pins.map((x) => ({ at: (m) => pinAt(m, x.lat, x.lng) }))} className="aspect-[4/3]" />
          {island ? <FromHere c={c} name={name} hours={hours} user={user} /> : <Near c={c} name={name} />}
        </section>

        {island && <section className="mt-16">
          <h2 className="text-3xl font-bold tracking-tight"><span>{`Like ${name}? See this in Sri Lanka`}</span></h2>
          <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{like.map((x) => <SameHere key={x.place.id} place={x.place} theme={x.theme} line={THEMES[x.theme].line} />)}</div>
        </section>}
        <OnlyHere className="mt-14" />
        <section className="mt-10"><VoteBox key={c.cc} country={c.cc} /></section>
        <Link to="/world" className="mt-10 inline-block font-semibold text-brand underline underline-offset-4">All countries</Link>
      </div>
    </div>
  )
}
