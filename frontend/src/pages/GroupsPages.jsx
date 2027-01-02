import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, BadgeCheck, Copy, GraduationCap, MessageCircle, Plus, Users } from 'lucide-react'
import { del, get, post, put } from '../api/client'
import { listTrips } from '../api/trips'
import { useAuth } from '../auth/AuthProvider'
import { KINDS, kindName } from '../components/Groups'
import TripCard from '../components/TripCard'
import { Field, Notice, PageLoader, input, useAction } from '../components/form'
import { btn } from '../components/ui'
import { tr } from '../i18n/runtime.js'
import NotFound from './NotFound'

const peopleText = (n) => (n === 1 ? '1 person' : `${n} people`)

function GroupForm({ start, onSave, onClose, save }) {
  const [f, setF] = useState(start ?? { name: '', kind: 'COMPANY' })
  const a = useAction()
  return (
    <form onSubmit={(e) => { e.preventDefault(); a.run(() => onSave(f)) }} className="grid gap-4 rounded-3xl bg-surface-2 p-5 sm:grid-cols-2 sm:p-6">
      <Field label="Name of the group" error={a.fields.name}><input value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></Field>
      <Field label="What is it?"><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={input}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      {a.error && <Notice tone="danger" className="sm:col-span-2">{a.error}</Notice>}
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={a.busy || f.name.trim().length < 3} className={btn.primary}>{save}</button><button type="button" onClick={onClose} className={btn.ghost}>Cancel</button></div>
    </form>
  )
}

// /groups: the closed groups of this person
export function GroupsPage() {
  const navigate = useNavigate()
  const [list, setList] = useState(null)
  const [form, setForm] = useState(false)
  useEffect(() => { get('/circles').then((r) => setList(r.circles)).catch(() => setList([])) }, [])
  return (
    <div className="wrap max-w-4xl pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">Groups</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">For your office, class, club or family. The trips of a group are seen only by its own people.</p>
      <div className="mt-8">{form ? <GroupForm save="Make the group" onClose={() => setForm(false)} onSave={async (f) => navigate(`/groups/${(await post('/circles', f)).code}`)} /> : <button onClick={() => setForm(true)} className={btn.primary}><Plus className="h-4 w-4" /> <span>Make a group</span></button>}</div>
      {!list ? <PageLoader /> : list.length > 0 && (
        <ul className="mt-8 divide-y divide-line rounded-3xl bg-surface px-5 ring-1 ring-line sm:px-6">{list.map((g) => (
          <li key={g.code}><Link to={`/groups/${g.code}`} className="group flex items-center gap-4 py-5">
            <span className="min-w-0 flex-1"><b className="block truncate text-xl tracking-tight" translate="no">{g.name}</b><span className="text-muted"><span>{kindName(g.kind)}</span>, <span>{peopleText(g.people)}</span></span></span>
            {g.lead && <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">You lead it</span>}
            <ArrowRight aria-hidden className="h-5 w-5 transition group-hover:translate-x-1" />
          </Link></li>
        ))}</ul>
      )}
      <p className="mt-8 flex items-start gap-3 text-muted"><GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-brand" /><span><span>Are you at a university? It has its own group already.</span> <Link to="/me/profile#campus" className="font-semibold text-brand underline underline-offset-4">Confirm my university email</Link></span></p>
    </div>
  )
}

// /groups/:code
export function GroupPage() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [g, setG] = useState(undefined)
  const [trips, setTrips] = useState([])
  const [edit, setEdit] = useState(false)
  const [sure, setSure] = useState(null)
  const [copied, setCopied] = useState(false)
  const a = useAction()
  useEffect(() => {
    setG(undefined)
    get(`/circles/${code}`).then(setG).catch(() => setG(null))
    listTrips({ circle: code }).then(setTrips).catch(() => null)
  }, [code])
  if (g === undefined) return <PageLoader />
  if (!g) return <NotFound />
  const link = `${window.location.origin}/groups/join/${g.joinKey}`
  const text = `${tr(`Join our group on Yaluwo: ${g.name}`)} ${link}`
  const gone = { leave: ['Leave the group?', 'You no longer see its trips. Trips that you joined stay.', 'Leave the group', () => post(`/circles/${code}/leave`)], end: ['End the group for everyone?', 'The trips stay, but only people with the link of a trip can open it.', 'End the group', () => del(`/circles/${code}`)] }[sure]
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <p className="font-semibold text-brand">{kindName(g.kind)}</p>
      <h1 className="mt-1 text-[clamp(2.2rem,5vw,3.6rem)]" translate="no">{g.name}</h1>
      {edit && <div className="mt-6"><GroupForm start={{ name: g.name, kind: g.kind }} save="Save" onClose={() => setEdit(false)} onSave={async (f) => { setG(await put(`/circles/${code}`, f)); setEdit(false) }} /></div>}
      <div className="mt-6 flex flex-wrap gap-2"><Link to={`/trips/new?group=${g.code}`} className={btn.primary}><Plus className="h-4 w-4" /> <span>Create a trip for this group</span></Link>{g.lead && !edit && <button onClick={() => setEdit(true)} className={btn.ghost}>Change the name</button>}</div>

      <section className="mt-12">
        <h2 className="text-2xl font-bold tracking-tight">Trips of this group</h2>
        {trips.length ? <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{trips.map((t) => <TripCard key={t.id} trip={t} />)}</div> : <p className="mt-2 text-muted">No open trips yet. When somebody makes one, everybody in the group gets a message.</p>}
      </section>

      <div className="mt-12 grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Users className="h-5 w-5 text-brand" /> <span>{peopleText(g.people.length)}</span></h2>
          <ul className="mt-3 divide-y divide-line">{g.people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              {p.photo ? <img src={p.photo} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft font-bold text-brand" translate="no">{p.name[0]}</span>}
              <span className="min-w-0 flex-1"><b className="inline-flex items-center gap-1.5"><span translate="no">{p.name}</span>{p.verified && <BadgeCheck className="h-4 w-4 text-brand" aria-label="ID checked" role="img" />}</b>{p.lead && <span className="block text-sm text-muted">Leads the group</span>}</span>
              {g.lead && !p.me && <button disabled={a.busy} aria-label={tr(`Take out ${p.name}`)} onClick={() => a.run(async () => { setG(await del(`/circles/${code}/people/${p.id}`)); setCopied(false) })} className="text-sm font-semibold text-danger hover:underline">Take out</button>}
            </li>
          ))}</ul>
          {g.lead && g.people.length > 1 && <p className="mt-3 text-sm text-muted">When you take somebody out, the link changes too.</p>}
        </section>
        <section className="rounded-3xl bg-brand-soft p-6">
          <h2 className="text-xl font-bold">Bring people in</h2>
          <p className="mt-1">Send this link only to people who belong to the group.</p>
          <p className="mt-4 truncate rounded-2xl bg-surface px-4 py-3 text-sm" translate="no">{link}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={btn.primary}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
            <button onClick={async () => { await navigator.clipboard?.writeText(link); setCopied(true) }} className={btn.ghost}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
          </div>
          {g.lead && <button disabled={a.busy} onClick={() => a.run(async () => { setG(await post(`/circles/${code}/new-link`)); setCopied(false) })} className="mt-4 font-semibold underline underline-offset-4">Make a new link</button>}
        </section>
      </div>
      {a.error && <Notice tone="danger" className="mt-6">{a.error}</Notice>}
      <div className="mt-10 border-t border-line pt-6">
        {gone ? (
          <div className="max-w-xl"><p className="text-lg font-bold">{gone[0]}</p><p className="mt-1 text-muted">{gone[1]}</p><div className="mt-4 flex flex-wrap gap-2"><button disabled={a.busy} onClick={() => a.run(async () => { await gone[3](); navigate('/groups') })} className={btn.accent}>{gone[2]}</button><button onClick={() => setSure(null)} className={btn.ghost}>Cancel</button></div></div>
        ) : <div className="flex flex-wrap gap-6 font-semibold text-danger"><button onClick={() => setSure('leave')} className="hover:underline">Leave the group</button>{g.lead && <button onClick={() => setSure('end')} className="hover:underline">End the group</button>}</div>}
      </div>
    </div>
  )
}

// /groups/join/:key
export function GroupJoinPage() {
  const { key } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [g, setG] = useState(undefined)
  const a = useAction()
  useEffect(() => { get(`/circles/join/${key}`).then((x) => (x.code ? navigate(`/groups/${x.code}`, { replace: true }) : setG(x))).catch(() => setG(null)) }, [key, navigate])
  if (g === undefined) return <PageLoader />
  const next = encodeURIComponent(`/groups/join/${key}`)
  return (
    <div className="wrap max-w-2xl pb-24 pt-32">
      <Users className="h-10 w-10 text-brand" />
      {!g ? (
        <><h1 className="mt-4 text-[clamp(2rem,5vw,3.2rem)]">This link does not work any more</h1><p className="mt-4 text-lg text-muted">Ask the person who sent it for the new link.</p><Link to="/groups" className={`${btn.primary} mt-6`}>My groups</Link></>
      ) : (
        <>
          <p className="mt-4 text-lg text-muted">You are invited to this group</p>
          <h1 className="mt-1 text-[clamp(2rem,5vw,3.2rem)]" translate="no">{g.name}</h1>
          <p className="mt-3 text-lg"><span>{kindName(g.kind)}</span>, <span>{peopleText(g.people)}</span></p>
          <p className="mt-4 text-muted">The others in the group see your first name and your photo.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {user ? <button disabled={a.busy} onClick={() => a.run(async () => navigate(`/groups/${(await post(`/circles/join/${key}`)).code}`))} className={btn.primary}>Join the group</button>
              : <><Link to={`/login?next=${next}`} className={btn.primary}>Log in to join</Link><Link to="/signup" className={btn.ghost}>Sign up</Link></>}
          </div>
          {!user && <p className="mt-4 text-sm text-muted">New here? Sign up, then open this link again.</p>}
          {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
        </>
      )}
    </div>
  )
}
