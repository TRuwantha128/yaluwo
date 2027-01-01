import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Flag } from '../../components/World'
import { COUNTRY, hoursFrom, nameOf } from '../../lib/world'
import { Section } from './TripPanels'

// What everybody checks before a trip to another country
export default function AbroadPanel({ trip }) {
  const c = COUNTRY[trip.country]
  if (!c) return null
  const h = hoursFrom(c.tz)
  return (
    <Section id="before" title="Before you fly" text="Everyone checks this for themselves. The rules depend on your own passport.">
      <ul className="list-disc space-y-2 pl-5">
        <li><b>Passport.</b> <span>Many countries want it to be valid for six more months.</span></li>
        <li><b>Visa.</b> <span>Look at the website of the embassy or the immigration office of the country, not at an agent. Do it before you buy the ticket.</span></li>
        <li><b>Insurance.</b> <span>Buy travel insurance that pays for a hospital and for the flight home.</span></li>
        <li><b>Tickets.</b> <span>The name on the ticket must be the same as in the passport.</span></li>
        <li><b>Medicines.</b> <span>Ask if yours are allowed there, and take the prescription with you.</span></li>
      </ul>
      <div className="mt-5 rounded-2xl bg-surface-2 p-4">
        <p className="flex items-center gap-3 font-bold"><Flag cc={c.cc} /> <span translate="no">{nameOf(c)}</span></p>
        <ul className="mt-2 space-y-1 text-sm">
          <li>{h === 0 ? 'The same time as in Sri Lanka.' : h > 0 ? <span>{`${h} hours ahead of Sri Lanka.`}</span> : <span>{`${-h} hours behind Sri Lanka.`}</span>}</li>
          <li>{c.left ? 'They drive on the left, like in Sri Lanka' : 'They drive on the right. In Sri Lanka it is the left'}</li>
          {c.sos && <li><span>Emergency number</span> <b translate="no">{c.sos}</b></li>}
        </ul>
        <Link to={`/world/${c.cc.toLowerCase()}`} className="mt-3 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><span>Money, weather and places</span> <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </Section>
  )
}
