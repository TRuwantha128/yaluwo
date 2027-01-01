import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check } from 'lucide-react'
import { del, get, put } from '../../api/client'
import { useAuth } from '../../auth/AuthProvider'
import { Chip, Flag } from '../../components/World'
import { useSeen } from '../../lib/wiki'
import { Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { COUNTRIES, COUNTRY, countryUrl, nameOf } from '../../lib/world'

const AS = [['TRAVELLER', 'I would travel'], ['DRIVER', 'I would drive'], ['GUIDE', 'I would guide'], ['HOST', 'I would host guests']]

// "Bring Yaluwo to my country". country: the page is about one country.
export default function VoteBox({ country = null }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [ref, seen] = useSeen()
  const [v, setV] = useState(null)
  const [pick, setPick] = useState(country ?? '')
  const [as, setAs] = useState('TRAVELLER')
  const a = useAction()
  const take = (x) => { setV(x); if (x.mine) { setAs(x.mine.as); if (!country) setPick(x.mine.country) } }
  useEffect(() => { if (seen) get('/world/votes').then(take).catch(() => setV({ total: 0, countries: [], mine: null, off: true })) }, [seen, user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const c = COUNTRY[country]
  const here = v?.countries.find((x) => x.country === country)?.votes ?? 0
  const top = v?.countries.slice(0, 5) ?? []
  const mine = v?.mine
  const same = mine && mine.country === pick && mine.as === as
  return (
    <div ref={ref} className="grid gap-8 rounded-4xl bg-surface-2 p-6 md:grid-cols-[1.3fr_1fr] md:p-10">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{c ? <span>{`Do you want Yaluwo in ${nameOf(c)}?`}</span> : 'Where should Yaluwo go next?'}</h2>
        <p className="mt-3 max-w-[58ch] text-muted">A driver from Sri Lanka cannot drive for you in another country. Each country needs its own drivers, guides, checks and prices. So we want to open one country at a time, where most people ask. A vote is a wish, not a promise.</p>
        {!country && <label className="mt-6 block max-w-sm"><span className="mb-2 block text-sm font-semibold">Country</span><select value={pick} onChange={(e) => setPick(e.target.value)} className={input} translate="no"><option value="">…</option>{[...COUNTRIES].sort((x, y) => nameOf(x).localeCompare(nameOf(y))).map((x) => <option key={x.cc} value={x.cc}>{nameOf(x)}</option>)}</select></label>}
        <div role="group" aria-label="What would you do there?" className="mt-5 flex flex-wrap gap-2">{AS.map(([id, label]) => <Chip key={id} on={as === id} onClick={() => setAs(id)}>{label}</Chip>)}</div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {user ? <button type="button" disabled={!pick || same || a.busy || user.isAdmin} onClick={() => a.run(async () => take(await put('/world/vote', { country: pick, as })))} className={btn.primary}>{same ? <><Check className="h-4 w-4" /> <span>You voted</span></> : mine ? 'Move my vote here' : 'Vote'}</button> : <Link to={`/login?next=${encodeURIComponent(pathname)}`} className={btn.primary}>Log in to vote</Link>}
          {mine && <button type="button" onClick={() => a.run(async () => take(await del('/world/vote')))} className="font-semibold text-muted underline underline-offset-4">Take my vote back</button>}
          {mine && mine.country !== pick && <span className="text-sm text-muted">{`Your vote is on ${nameOf(COUNTRY[mine.country])} now.`}</span>}
        </div>
        {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
      </div>
      <div aria-live="polite">
        {country && v && !v.off && <p className="mb-5 text-lg"><b>{here === 1 ? '1 vote' : `${here} votes`}</b> <span>for this country</span></p>}
        {top.length > 0 && <><h3 className="font-bold">Most wanted</h3><ol className="mt-3 space-y-3">{top.map((x) => <li key={x.country}><Link to={countryUrl(x.country)} className="flex items-center gap-3 font-semibold hover:underline"><Flag cc={x.country} className="w-7" /><span className="flex-1" translate="no">{nameOf(COUNTRY[x.country])}</span><span translate="no">{x.votes}</span></Link><span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-line"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(4, (x.votes / top[0].votes) * 100)}%` }} /></span></li>)}</ol></>}
        {v && !v.off && !top.length && <p className="text-muted">Nobody has voted yet. Be the first.</p>}
        {v?.off && <p className="text-muted">The votes cannot be shown right now.</p>}
      </div>
    </div>
  )
}
