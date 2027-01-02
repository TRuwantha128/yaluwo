import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, RotateCcw, ShieldCheck, ThumbsUp, UserPlus, Utensils } from 'lucide-react'
import { Avatar, btn } from '../ui'
import { tr } from '../../i18n/runtime.js'

const PEOPLE = ['You', 'Mia', 'Kenji', 'Amara', 'Leo', 'Sofia']
const nameOf = (i) => (i ? PEOPLE[i] : tr('You'))
const Face = ({ i, off = false }) => <span className={`transition ${off ? 'opacity-30 grayscale' : ''}`}><Avatar name={PEOPLE[i]} i={i} size="h-12 w-12 text-sm" ring={false} /></span>
const head = 'text-2xl font-bold tracking-tight md:text-3xl'
const press = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-semibold transition active:scale-[0.97]'

function Seats() {
  const [n, setN] = useState(2)
  const each = 900 / n
  return (
    <li className="flex flex-col rounded-4xl bg-brand p-6 text-on-brand md:p-9 lg:col-span-7">
      <h3 className={head}>More friends, lower price</h3>
      <p className="mt-2 max-w-[44ch]">People ask to join and you decide. The van and the rooms cost the same, so everyone pays less.</p>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <ul className="flex flex-wrap gap-2">{PEOPLE.map((p, i) => <li key={p}>{i < n ? <Face i={i} /> : <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-dashed border-on-brand/55"><span className="sr-only">Free seat</span></span>}</li>)}</ul>
          <button type="button" onClick={() => setN(n === 6 ? 2 : n + 1)} className={`${press} mt-6 bg-accent text-on-accent`}>{n === 6 ? <><RotateCcw className="h-4 w-4" /> <span>Start again</span></> : <><UserPlus className="h-4 w-4" /> <span>{`Let ${PEOPLE[n]} in`}</span></>}</button>
        </div>
        <p aria-live="polite" className="text-end"><span className="block text-[clamp(3.6rem,8vw,6.5rem)] font-bold leading-none tracking-tighter tabular-nums" translate="no">${each}</span><span className="mt-2 block font-semibold">for each person</span></p>
      </div>
    </li>
  )
}

function Vote() {
  const [mine, setMine] = useState(null)
  const list = [['Kyoto', 2], ['Nara', 1], ['Hakone', 2]]
  return (
    <li className="rounded-4xl bg-accent-soft p-6 md:p-9 lg:col-span-5">
      <h3 className={head}>Decide together</h3>
      <p className="mt-2">Nobody has to be the boss. Everyone gives a vote.</p>
      <div role="group" aria-label="Where do we go first?" className="mt-7 space-y-3">{list.map(([p, v], i) => {
        const votes = v + (mine === i ? 1 : 0)
        return <button key={p} type="button" aria-pressed={mine === i} onClick={() => setMine(mine === i ? null : i)} className={`relative flex min-h-14 w-full items-center justify-between overflow-hidden rounded-2xl bg-surface px-5 text-start text-lg font-bold ring-inset ${mine === i ? 'ring-2 ring-ink' : 'ring-1 ring-line hover:ring-ink'}`}><span className="absolute inset-y-0 start-0 bg-accent/35 transition-[width] duration-500" style={{ width: `${votes * 20}%` }} /><span className="relative" translate="no">{p}</span><span className="relative flex items-center gap-2 tabular-nums"><ThumbsUp className={`h-4 w-4 ${mine === i ? 'fill-current' : ''}`} /> <span translate="no">{votes}</span></span></button>
      })}</div>
    </li>
  )
}

function Bill() {
  const [ate, setAte] = useState([0, 1, 2, 3])
  const each = ate.length ? Math.round((96 / ate.length) * 100) / 100 : 0
  const owe = ate.filter((i) => i !== 2)
  return (
    <li className="rounded-4xl bg-surface-2 p-6 md:p-9 lg:col-span-5">
      <h3 className={head}>Nobody counts money</h3>
      <p className="mt-2 flex items-center gap-2"><Utensils className="h-5 w-5 shrink-0 text-brand" /> <span>Dinner was $96 and Kenji paid. Who was there?</span></p>
      <div role="group" aria-label="Who was there?" className="mt-6 flex flex-wrap gap-3">{[0, 1, 2, 3].map((i) => <button key={i} type="button" aria-pressed={ate.includes(i)} onClick={() => setAte(ate.includes(i) ? ate.filter((x) => x !== i) : [...ate, i].sort())} className="grid justify-items-center gap-1 rounded-2xl p-2 text-sm font-semibold hover:bg-surface"><Face i={i} off={!ate.includes(i)} /><span translate={i ? 'no' : undefined}>{nameOf(i)}</span></button>)}</div>
      <ul aria-live="polite" className="mt-5 min-h-[7.5rem] divide-y divide-line border-t border-line">{owe.map((i) => <li key={i} className="flex justify-between py-2"><span>{i ? <span>{`${PEOPLE[i]} gives Kenji`}</span> : <span>You give Kenji</span>}</span><b className="tabular-nums" translate="no">${each}</b></li>)}</ul>
    </li>
  )
}

function Safe() {
  const [ok, setOk] = useState(false)
  return (
    <li className="sky relative isolate flex flex-col overflow-hidden rounded-4xl p-6 md:p-9 lg:col-span-7">
      <svg viewBox="0 0 600 300" aria-hidden="true" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 -z-10 h-full w-full opacity-70"><path d="M-10 270C120 250 130 150 250 165s120 90 210 50 60-130 160-150" fill="none" stroke="var(--ray)" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" /><circle cx="470" cy="208" r="36" fill="none" stroke="var(--ray)" strokeWidth="2" className="ping" /><circle cx="470" cy="208" r="8" fill="var(--ray)" /></svg>
      <h3 className={head}>Everyone comes home</h3>
      <p className="mt-2 max-w-[44ch] text-muted">In the trip there is a live map, a safety check and an SOS button. Someone at home can follow the trip with a link.</p>
      <ul className="mt-8 flex gap-3">{[0, 1, 2, 3].map((i) => { const good = i || ok; return <li key={i} className="relative"><Face i={i} /><span className={`absolute -bottom-1 -end-1 grid h-6 w-6 place-items-center rounded-full ring-2 ring-[var(--sky)] ${good ? 'bg-success text-black' : 'bg-surface-2'}`}>{good ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span aria-hidden="true">?</span>}<span className="sr-only">{good ? 'Safe' : 'No answer yet'}</span></span></li> })}</ul>
      <div className="mt-6 flex flex-wrap items-center gap-4"><button type="button" aria-pressed={ok} onClick={() => setOk(!ok)} className={`${press} bg-brand text-on-brand`}><ShieldCheck className="h-5 w-5" /> <span>I am safe</span></button><span aria-live="polite" className="font-semibold">{ok ? 'Everyone has answered.' : 'The group waits for your answer.'}</span></div>
    </li>
  )
}

// How a trip works, to press instead of to read
export default function TryTrip() {
  return (
    <section id="how" className="wrap scroll-mt-20 pb-20 pt-10 md:pb-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><h2 className="text-[clamp(2.1rem,4.4vw,3.6rem)]">Try a trip right here</h2><p className="mt-3 max-w-[52ch] text-lg text-muted">Press the buttons. These are sample people, but every part works like this in Yaluwo.</p></div>
        <Link to="/demo" className={btn.ghost}>Open a whole practice trip</Link>
      </div>
      <ul className="mt-10 grid gap-4 md:gap-5 lg:grid-cols-12"><Seats /><Vote /><Bill /><Safe /></ul>
    </section>
  )
}
