import { useState } from 'react'
import { Copy, MessageCircle, TrendingDown } from 'lucide-react'
import { btn } from './ui'
import { rs } from '../lib/format'
import { tripUrl } from '../lib/private'
import { priceSteps } from '../lib/share'
import { tr } from '../i18n/runtime.js'

// "3 people: Rs 7,000 each. One more: Rs 5,250." A reason to invite a friend.
export default function PriceMeter({ trip, inside }) {
  const [copied, setCopied] = useState(false)
  const p = priceSteps(trip)
  if (!p) return null
  const link = tripUrl(trip)
  const text = `${tr(`Come with us: ${trip.title}. One more person and each of us pays ${rs(p.next)}.`)} ${link}`
  return (
    <section aria-label="Price for each person" className="mt-5 border-t border-line pt-5">
      <h2 className="flex items-center gap-2 font-bold"><TrendingDown className="h-5 w-5 text-success" /> <span>The price falls with every seat</span></h2>
      <ul className="mt-3 space-y-2">
        {[[p.people === 1 ? '1 person now' : `${p.people} people now`, p.now], [`${p.people + 1} people`, p.next], ...(p.seats > p.people + 1 ? [[`All ${p.seats} seats`, p.full]] : [])].map(([label, price], i) => (
          <li key={i}>
            <div className="flex justify-between gap-3"><span className={i ? 'text-muted' : 'font-semibold'}>{label}</span><span className="font-bold tabular-nums">{rs(price)}</span></div>
            <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-surface-2"><div className={`h-2 rounded-full ${i ? 'bg-success' : 'bg-ink'}`} style={{ width: `${Math.max(4, (price / p.now) * 100)}%` }} /></div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Each person, for transport and the booking fee. An estimate until a driver is booked.</p>
      {inside && (
        <div className="mt-4 rounded-2xl bg-brand-soft p-4">
          <p className="font-semibold">{`One more friend saves each of you ${rs(p.saves)}`}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={btn.primary}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
            <button onClick={async () => { await navigator.clipboard?.writeText(text); setCopied(true) }} className={btn.ghost}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
          </div>
        </div>
      )}
    </section>
  )
}
