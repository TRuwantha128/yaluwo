import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { PageLoader, Notice } from '../components/form'
import { RoadForm, RoadList, useRoads } from '../components/Roads'
import PageHero from '../components/PageHero'
import { btn } from '../components/ui'
import { asPins } from '../lib/roads'
import LiveMap from '../maps/Map'

// Road problems on the whole island, from travellers
export default function RoadsPage() {
  const { user } = useAuth()
  const [reports, setReports] = useRoads()
  const [adding, setAdding] = useState(false)
  return (
    <div className="wrap max-w-6xl pb-20 pt-28">
      <PageHero bleed width="max-w-6xl" title="Roads today" text="Floods, landslides and closed roads that travellers reported in the last days.">
        {user?.verified ? !adding && <button onClick={() => setAdding(true)} className={btn.primary}>Report a problem</button> : !user && <Link to="/login" className={btn.ghost}>Log in to report a problem</Link>}
      </PageHero>
      {!reports ? <PageLoader /> : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <LiveMap people={asPins(reports)} className="h-[360px] rounded-3xl ring-1 ring-line lg:h-[560px]" label="Map of road problems" />
          <div>
            {adding && <div className="mb-6"><RoadForm onSaved={(r) => { setReports(r); setAdding(false) }} onClose={() => setAdding(false)} /></div>}
            {reports.length ? <RoadList reports={reports} onChange={setReports} /> : <Notice tone="success">Nobody has reported a problem. That does not mean that every road is open: ask your driver in heavy rain.</Notice>}
          </div>
        </div>
      )}
      <p className="mt-8 text-sm text-muted">Reports come from travellers and are not official. For official warnings call the Disaster Management Centre on 117.</p>
    </div>
  )
}
