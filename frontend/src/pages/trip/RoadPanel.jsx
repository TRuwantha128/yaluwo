import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { RoadForm, RoadList, useRoads } from '../../components/Roads'
import { nearRoute } from '../../lib/roads'
import { Section } from './TripPanels'

// Problems close to this route, from a few days before the trip
export default function RoadPanel({ trip, user }) {
  const [reports, setReports] = useRoads()
  const [adding, setAdding] = useState(false)
  const soon = new Date(Date.now() + 330 * 60000 + 3 * 864e5).toISOString().slice(0, 10)
  if (!reports || !['CONFIRMED', 'ONGOING'].includes(trip.status) || trip.startDate > soon) return null
  const near = nearRoute(reports, trip.stops)
  return (
    <div id="roads" className="scroll-mt-24">
      <Section title={near.length ? 'Problems on your road' : 'Roads'} text="Reports from other travellers close to your route." action={user?.verified && !adding && <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Plus className="h-4 w-4" /> <span>Report a problem</span></button>}>
        {adding && <div className="mb-5"><RoadForm stops={trip.stops} onSaved={(r) => { setReports(r); setAdding(false) }} onClose={() => setAdding(false)} /></div>}
        {near.length ? <RoadList reports={near} onChange={setReports} /> : <p className="text-muted">Nobody has reported a problem close to your route.</p>}
        <p className="mt-4"><Link to="/roads" className="font-semibold text-brand hover:underline">All road reports</Link></p>
      </Section>
    </div>
  )
}
