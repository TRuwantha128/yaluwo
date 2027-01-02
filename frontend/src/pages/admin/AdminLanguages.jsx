import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { del, get, post, put } from '../../api/client'
import { Notice, PageLoader, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { PageTitle } from './AdminShell'

function Row({ l, total, leads, setLeads, reload }) {
  const a = useAction()
  const [email, setEmail] = useState(null)
  const [sure, setSure] = useState(false)
  const part = Math.floor((l.done / total) * 100)
  const turn = () => { if (!l.on && part < 60 && !sure) return setSure(true); setSure(false); return a.run(async () => { await put(`/admin/languages/${l.code}`, { on: !l.on }); await reload() }) }
  return (
    <li className="rounded-3xl bg-surface p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-lg font-bold"><span lang={l.code}>{l.name}</span> <span className="font-normal text-muted">{l.nameEn}</span></p><p className="text-sm text-muted">{l.builtIn ? `Comes with the website, ${l.improved} texts made better by people` : `${l.done} of ${total} texts (${part}%)`}, {l.waiting} wait for a check</p></div>
        <div className="flex flex-wrap gap-2"><Link to={`/translate/${l.code}`} className={btn.ghost}>Open and check</Link>{!l.builtIn && <button disabled={a.busy} onClick={turn} className={l.on ? btn.ghost : btn.primary}>{l.on ? 'Switch off' : 'Put on the website'}</button>}</div>
      </div>
      {sure && <Notice tone="warning" className="mt-4"><p>Only {part}% is translated. The rest of the website stays in English. Put it on the website anyway?</p><div className="mt-2 flex gap-3 font-semibold"><button onClick={turn} className="text-brand hover:underline">Yes</button><button onClick={() => setSure(false)} className="hover:underline">No</button></div></Notice>}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><b>Trusted people:</b>{leads.length ? leads.map((p) => <span key={p.id}>{p.name} <button onClick={() => a.run(async () => setLeads((await del(`/admin/languages/${l.code}/leads/${p.id}`)).leads))} className="font-semibold text-danger hover:underline">remove</button></span>) : <span className="text-muted">nobody yet, so the team checks safety and money texts</span>}{email === null && <button onClick={() => setEmail('')} className="font-semibold text-brand hover:underline">Add</button>}</div>
      {email !== null && <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { setLeads((await post(`/admin/languages/${l.code}/leads`, { email })).leads); setEmail(null) }) }} className="mt-3 flex flex-wrap gap-2"><input type="email" required aria-label="Email of a person with a checked ID" placeholder="Email of a person with a checked ID" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} max-w-sm`} /><button disabled={a.busy} className={btn.primary}>Trust this person</button><button type="button" onClick={() => setEmail(null)} className={btn.ghost}>Cancel</button></form>}
      {!l.builtIn && !l.on && l.done === 0 && <button onClick={() => a.run(async () => { await del(`/admin/languages/${l.code}`); await reload() })} className="mt-3 text-sm font-semibold text-danger hover:underline">Remove this empty language</button>}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </li>
  )
}

export default function AdminLanguages() {
  const [d, setD] = useState(null)
  const [leads, setLeads] = useState({})
  const load = async () => { const [x, y] = await Promise.all([get('/languages'), get('/admin/languages')]); setD(x); setLeads(y.leads) }
  useEffect(() => { load() }, [])
  if (!d) return <PageLoader />
  return (
    <div className="max-w-4xl">
      <PageTitle title="Languages" text="People translate on the page Translate Yaluwo. You decide when a language is ready for everybody." />
      <ul className="space-y-4">{d.languages.map((l) => <Row key={l.code} l={l} total={d.total} leads={leads[l.code] ?? []} setLeads={(x) => setLeads({ ...leads, [l.code]: x })} reload={load} />)}</ul>
    </div>
  )
}
