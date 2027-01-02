import { useState } from 'react'
import { Check, Loader2, Mic, Square } from 'lucide-react'
import { post } from '../api/client'
import { planFromTalk } from '../helper/talk'
import { useVoice } from '../helper/useVoice'
import { dateRange, nightsText, rs } from '../lib/format'
import { tr } from '../i18n/runtime.js'
import { btn } from './ui'

const TRY = ['3 days in Ella with 4 friends, Rs 80,000', 'Beaches and whales for a weekend', 'Temples and trains, 5 days from Colombo']

// Say or type the trip; the plan appears, and only fills the form when the person agrees
export default function TalkPlan({ earliest, maxGroup, onUse }) {
  const [text, setText] = useState('')
  const [plan, setPlan] = useState(null)
  const [cost, setCost] = useState(null)
  const [lost, setLost] = useState(false)
  const [busy, setBusy] = useState(false)
  const make = async (said) => {
    const p = planFromTalk(said, { earliest })
    setLost(!p)
    setPlan(p)
    setCost(null)
    if (!p) return
    const seats = Math.min(maxGroup, Math.max(2, p.people ?? 4))
    setBusy(true)
    const route = await post('/routes/compute', { stops: p.stops.map(({ name, lat, lng, nights }) => ({ name, lat, lng, nights })), seats, flexible: false }).catch(() => null)
    const cheapest = route?.prices?.toSorted?.((a, b) => a.total - b.total)[0] ?? route?.prices?.[0]
    setCost(cheapest ? { seats, each: cheapest.perPersonWithFee, all: cheapest.perPersonWithFee * seats, vehicle: cheapest.name } : null)
    setBusy(false)
  }
  const voice = useVoice((t, done) => { setText(t); if (done) make(t) })
  const limit = plan?.budget && cost ? plan.budget.amount - (plan.budget.each ? cost.each : cost.all) : null
  return (
    <section id="talk" aria-label="Plan by talking" className="mb-8 max-w-4xl scroll-mt-28 rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="text-xl font-bold">Say your trip</h2>
      <p className="mt-1 text-muted">Places, days, people and money, in any order. Yaluwo fills in the rest.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) make(text) }} className="mt-4">
        <div className="flex items-end gap-2 rounded-3xl bg-surface-2 p-2 ps-4 focus-within:outline-2 focus-within:outline-brand">
          <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (text.trim()) make(text) } }} rows={3} maxLength={300} aria-label="Your trip in your own words" placeholder={voice.listening ? 'Listening' : '3 days in Ella with 4 friends, Rs 80,000'} className="min-h-12 min-w-0 flex-1 resize-none bg-transparent py-2 text-lg outline-none placeholder:text-muted" />
          {voice.can && <button type="button" onClick={voice.toggle} aria-pressed={voice.listening} aria-label={voice.listening ? 'Stop listening' : 'Speak'} className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${voice.listening ? 'bg-accent text-on-accent' : 'bg-brand text-on-brand hover:bg-brand-strong'}`}>{voice.listening ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}</button>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button disabled={!text.trim() || busy} className={btn.primary}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} <span>Make the plan</span></button>
          {!plan && TRY.map((t) => <button key={t} type="button" onClick={() => { setText(tr(t)); make(tr(t)) }} className="rounded-full px-3.5 py-2 text-start text-sm font-medium ring-1 ring-inset ring-line hover:bg-surface-2">{t}</button>)}
        </div>
      </form>
      <div aria-live="polite">
        {lost && <p className="mt-4 font-semibold">I did not catch a place or a kind of trip. Try: 3 days in Ella with 4 friends.</p>}
        {plan && (
          <div className="mt-5 border-t border-line pt-5">
            <p className="text-lg font-bold">{plan.stops.map((s) => tr(s.name)).join(' → ')}</p>
            <ul className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
              <li className="rounded-full bg-brand-soft px-3.5 py-1.5">{`${plan.days} days`}</li>
              <li className="rounded-full bg-brand-soft px-3.5 py-1.5">{`${plan.people ?? 4} people`}</li>
              {plan.startDate && <li className="rounded-full bg-brand-soft px-3.5 py-1.5">{dateRange(plan.startDate, plan.stops)}</li>}
              {plan.womenOnly && <li className="rounded-full bg-brand-soft px-3.5 py-1.5">Women only</li>}
              {plan.stops.filter((s) => s.nights > 0).map((s) => <li key={s.placeRef} className="rounded-full bg-surface-2 px-3.5 py-1.5"><span>{s.name}</span>: <span>{nightsText(s.nights)}</span></li>)}
            </ul>
            {cost && <p className="mt-4">{`Transport is about ${rs(Math.round(cost.each))} each, ${rs(Math.round(cost.all))} for the group.`} <span className="text-muted">Rooms and food are extra.</span></p>}
            {limit != null && <p className={`mt-1 font-semibold ${limit >= 0 ? 'text-success' : 'text-accent'}`}>{limit >= 0 ? `${rs(Math.round(limit))} of your money is left for rooms and food.` : `That is ${rs(Math.round(-limit))} more than you said. More people or fewer days makes it cheaper.`}</p>}
            {!plan.startDate && <p className="mt-1 text-sm text-muted">You choose the date in the next step.</p>}
            <button type="button" onClick={() => onUse(plan)} className={`${btn.accent} mt-4`}><Check className="h-4 w-4" /> <span>Use this plan</span></button>
          </div>
        )}
      </div>
    </section>
  )
}
