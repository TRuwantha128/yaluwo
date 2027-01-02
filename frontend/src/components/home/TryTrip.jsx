import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, RotateCcw, ShieldCheck, UserPlus } from 'lucide-react'
import { Avatar, btn } from '../ui'
import { Credit, WorldPhoto } from '../WorldPhoto'
import { placeAt } from '../../lib/globe'
import { useSeen, useWiki } from '../../lib/wiki'
import { tr } from '../../i18n/runtime.js'

const PEOPLE = ['You', 'Mia', 'Kenji', 'Amara', 'Leo', 'Sofia']
const nameOf = (i) => (i ? PEOPLE[i] : tr('You'))
const SHOTS = ['JP.mount-fuji', 'JP.fushimi-inari-taisha', 'JP.arashiyama', 'JP.himeji-castle'].map(placeAt)
const Face = ({ i, off = false }) => <span className={`transition ${off ? 'opacity-30 grayscale' : ''}`}><Avatar name={PEOPLE[i]} i={i} size="h-12 w-12 text-sm" ring={false} /></span>
const head = 'text-2xl font-bold tracking-tight md:text-3xl'
const box = 'rounded-4xl bg-surface p-6 ring-1 ring-line md:p-8'

// One sample trip. The photo, the price and the people belong together, and every button does what it does in a real trip.
function Seats({ photo }) {
  const [n, setN] = useState(2)
  return (
    <li className="grid overflow-hidden rounded-4xl bg-surface ring-1 ring-line lg:col-span-2 lg:grid-cols-[1.15fr_1fr]">
      <div className="relative min-h-72 bg-surface-2 md:min-h-[26rem]">
        {photo && <span className="absolute inset-0"><WorldPhoto photo={photo} large /></span>}
        {photo && <Credit photo={photo} className="absolute bottom-3 start-3 max-w-[90%] truncate rounded-full bg-black/70 px-3 py-1 text-white" />}
      </div>
      <div className="flex flex-col p-6 md:p-10">
        <h3 className={head}>More friends, lower price</h3>
        <p className="mt-2 text-muted">People ask to join and you decide. The van and the rooms cost the same, so everyone pays less.</p>
        <p aria-live="polite" className="mt-7 flex items-end gap-3"><span className="text-[clamp(3.4rem,6vw,5.2rem)] font-bold leading-none tracking-tighter tabular-nums" translate="no">${900 / n}</span><span className="pb-1.5 text-muted">for each person</span></p>
        <ul className="mt-7 flex flex-wrap gap-2">{PEOPLE.map((p, i) => <li key={p}>{i < n ? <Face i={i} /> : <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-dashed border-line"><span className="sr-only">Free seat</span></span>}</li>)}</ul>
        <button type="button" onClick={() => setN(n === 6 ? 2 : n + 1)} className={`${btn.primary} mt-7 self-start`}>{n === 6 ? <><RotateCcw className="h-4 w-4" /> <span>Start again</span></> : <><UserPlus className="h-4 w-4" /> <span>{`Let ${PEOPLE[n]} in`}</span></>}</button>
      </div>
    </li>
  )
}

function Vote({ data }) {
  const [mine, setMine] = useState(null)
  const votes = [2, 1, 2].map((v, i) => v + (mine === i ? 1 : 0))
  return (
    <li className={`${box} lg:col-span-2`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1"><h3 className={head}>Where do we go first?</h3><p className="text-muted">Nobody has to be the boss. Everyone gives a vote.</p></div>
      <div role="group" aria-label="Where do we go first?" className="mt-6 grid gap-4 sm:grid-cols-3">{SHOTS.slice(1).map((p, i) => {
        const info = data?.[p.title]
        const on = mine === i
        return (
          <div key={p.id}>
            <button type="button" aria-pressed={on} onClick={() => setMine(on ? null : i)} className="group block w-full text-start">
              <span className={`relative block aspect-[4/3] overflow-hidden rounded-3xl bg-surface-2 ${on ? 'ring-4 ring-brand ring-offset-2 ring-offset-surface' : ''}`}>{info?.photo && <WorldPhoto photo={info.photo} className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />}{on && <span className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-brand text-on-brand"><Check className="h-5 w-5" strokeWidth={3} /></span>}</span>
              <span className="mt-3 flex items-baseline justify-between gap-3 font-bold"><span className="min-w-0 truncate" translate="no">{info?.name ?? p.name}</span><span className="shrink-0 text-muted tabular-nums">{votes[i] === 1 ? '1 vote' : `${votes[i]} votes`}</span></span>
              <span aria-hidden="true" className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(votes[i] / 6) * 100}%` }} /></span>
            </button>
            {info?.photo && <Credit photo={info.photo} className="mt-2 truncate text-muted" />}
          </div>
        )
      })}</div>
    </li>
  )
}

function Bill() {
  const [ate, setAte] = useState([0, 1, 2, 3])
  const each = ate.length ? Math.round((96 / ate.length) * 100) / 100 : 0
  const owe = ate.filter((i) => i !== 2)
  return (
    <li className={box}>
      <h3 className={head}>Nobody counts money</h3>
      <p className="mt-2 text-muted">Dinner was $96 and Kenji paid. Who was there?</p>
      <div role="group" aria-label="Who was there?" className="mt-6 flex flex-wrap gap-2">{[0, 1, 2, 3].map((i) => <button key={i} type="button" aria-pressed={ate.includes(i)} onClick={() => setAte(ate.includes(i) ? ate.filter((x) => x !== i) : [...ate, i].sort())} className="grid justify-items-center gap-1 rounded-2xl p-2 text-sm font-semibold hover:bg-surface-2"><Face i={i} off={!ate.includes(i)} /><span translate="no">{nameOf(i)}</span></button>)}</div>
      <ul aria-live="polite" className="mt-5 min-h-[7.5rem] divide-y divide-line border-t border-line">{owe.map((i) => <li key={i} className="flex justify-between py-2.5"><span>{i ? <span>{`${PEOPLE[i]} gives Kenji`}</span> : <span>You give Kenji</span>}</span><b className="tabular-nums" translate="no">${each}</b></li>)}</ul>
    </li>
  )
}

function Safe() {
  const [ok, setOk] = useState(false)
  return (
    <li className={`${box} flex flex-col`}>
      <h3 className={head}>Everyone comes home</h3>
      <p className="mt-2 text-muted">In the trip there is a live map, a safety check and an SOS button. Someone at home can follow the trip with a link.</p>
      <ul className="mt-6 divide-y divide-line border-y border-line">{[0, 1, 2].map((i) => { const good = i || ok; return <li key={i} className="flex items-center gap-3 py-2.5"><Avatar name={PEOPLE[i]} i={i} size="h-9 w-9 text-xs" ring={false} /><b className="flex-1" translate="no">{nameOf(i)}</b><span className={good ? 'flex items-center gap-1.5 font-semibold text-success' : 'text-muted'}>{good ? <><Check className="h-4 w-4" strokeWidth={3} /> <span>Safe</span></> : <span>No answer yet</span>}</span></li> })}</ul>
      <div className="mt-auto flex flex-wrap items-center gap-4 pt-6"><button type="button" aria-pressed={ok} onClick={() => setOk(!ok)} className={btn.primary}><ShieldCheck className="h-5 w-5" /> <span>I am safe</span></button><span aria-live="polite" className="text-muted">{ok ? 'Everyone has answered.' : 'The group waits for your answer.'}</span></div>
    </li>
  )
}

// How a trip works, to press instead of to read
export default function TryTrip() {
  const [ref, seen] = useSeen('600px')
  const { data } = useWiki(useMemo(() => (seen ? SHOTS : []), [seen]))
  return (
    <section ref={ref} id="how" className="scroll-mt-20 bg-surface-2 py-20 md:py-28">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div><h2 className="text-[clamp(2.1rem,4.4vw,3.6rem)]">Try a trip right here</h2><p className="mt-3 max-w-[52ch] text-lg text-muted">Press the buttons. These are sample people, but every part works like this in Yaluwo.</p></div>
          <Link to="/demo" className={btn.ghost}>Open a whole practice trip</Link>
        </div>
        <ul className="mt-10 grid gap-5 lg:grid-cols-2"><Seats photo={data?.[SHOTS[0].title]?.photo} /><Vote data={data} /><Bill /><Safe /></ul>
      </div>
    </section>
  )
}
