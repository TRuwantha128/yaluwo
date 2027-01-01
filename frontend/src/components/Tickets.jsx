import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { formatDate } from '../i18n/dates.js'
import { useRates } from '../lib/currency'
import { rs } from '../lib/format'
import { PLACE_BY_ID, placeUrl } from '../lib/places'
import { priceOf, setWho, ticketFor, ticketsOf, useWho } from '../lib/tickets'
import About from './About'

const month = (ym) => formatDate(`${ym}-15`, { month: 'long', year: 'numeric' })
export const ticketText = (p) => (!p ? 'Ask at the gate' : p.usd ? `$${p.usd}` : p.rs === 0 ? 'Free' : rs(p.rs))
const Checked = ({ t, own }) => (
  <span className="block text-sm text-muted"><span>{own ? `Price of the ticket office, ${month(t.seen)}` : `From travel guides, ${month(t.seen)}`}</span>. <a href={t.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline"><span>{t.seller}</span><ExternalLink className="h-3 w-3" aria-hidden /></a></span>
)

// Sri Lankans and visitors pay different prices at almost every gate
export function WhoPays({ className = '' }) {
  const who = useWho()
  return (
    <div role="group" aria-label="Who buys the ticket?" className={`inline-flex rounded-full bg-surface-2 p-1 text-sm font-semibold ${className}`}>
      {[['LK', 'Sri Lankan'], ['FX', 'From another country']].map(([k, label]) => <button key={k} type="button" aria-pressed={who === k} onClick={() => setWho(k)} className={`rounded-full px-3.5 py-1.5 ${who === k ? 'bg-ink text-bg' : ''}`}>{label}</button>)}
    </div>
  )
}

// On the page of one place
export function PlaceTicket({ place, className = '' }) {
  const rates = useRates()
  const t = ticketFor(place.id)
  if (!t) return null
  const [lk, fx] = ['LK', 'FX'].map((who) => priceOf(t, who, rates?.USD))
  return (
    <div className={className}>
      <p className="font-semibold">Entrance ticket</p>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        {[['Sri Lankan', lk], ['From another country', fx]].map(([label, p]) => <div key={label} className="flex flex-col-reverse justify-end rounded-2xl bg-surface-2 px-4 py-3"><dt className="text-sm text-muted">{label}</dt><dd className="text-xl font-bold tabular-nums">{ticketText(p)}<About rs={p?.rs} className="block text-sm font-normal text-muted" /></dd></div>)}
      </dl>
      <p className="mt-2 text-sm text-muted">{t.park ? 'For one adult, with tax. The jeep and the service charge are extra.' : 'For one adult.'}</p>
      {t.own && <Checked t={t} own />}
      {t.own && <p className="text-sm text-muted">The price for Sri Lankans is from travel guides.</p>}
      {!t.own && <Checked t={t} />}
    </div>
  )
}

// All tickets of a route
export function TicketList({ ids }) {
  const who = useWho()
  const rates = useRates()
  const { rows, total, unknown } = ticketsOf(ids, who, rates?.USD)
  if (!rows.length) return null
  return (
    <div>
      <WhoPays />
      <ul className="mt-4 divide-y divide-line">
        {rows.map((t) => (
          <li key={t.id} className="flex items-start justify-between gap-4 py-3">
            <span className="min-w-0"><Link to={placeUrl(PLACE_BY_ID[t.id])} className="font-semibold hover:underline">{PLACE_BY_ID[t.id].name}</Link><Checked t={t} own={t.own && who === 'FX'} /></span>
            <b className="shrink-0 text-right tabular-nums">{ticketText(t.price)}</b>
          </li>
        ))}
      </ul>
      <p className="mt-1 flex items-start justify-between gap-4 border-t border-line pt-3 text-xl font-bold"><span>Each person, about</span><span className="text-right tabular-nums">{rs(total)}<About rs={total} className="block text-sm font-normal text-muted" /></span></p>
      {unknown > 0 && <p className="text-sm text-muted">Places without a price are not counted.</p>}
      <p className="mt-2 text-sm text-muted">{rows.some((t) => t.park) ? 'Prices change, so look at the official page before you go. In a national park the jeep and the service charge are extra.' : 'Prices change, so look at the official page before you go.'}</p>
    </div>
  )
}
