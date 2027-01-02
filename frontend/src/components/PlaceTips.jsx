import { useEffect, useState } from 'react'
import { Flag, Lightbulb } from 'lucide-react'
import { del, get, post, put } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { formatDate } from '../i18n/dates.js'
import { Notice, input, useAction } from './form'
import Translate from './Translate'
import { btn } from './ui'

// Short tips from people who were at this place on a finished Yaluwo trip
export default function PlaceTips({ place }) {
  const { user, ready } = useAuth()
  const [d, setD] = useState(null)
  const [text, setText] = useState(null) // null: the form is closed
  const [told, setTold] = useState([])
  const a = useAction()
  useEffect(() => {
    let on = true
    setD(null); setText(null)
    if (ready) get(`/places/${place.id}/tips`).then((r) => on && setD(r)).catch(() => null)
    return () => { on = false }
  }, [place.id, ready, user?.id])
  if (!d) return null
  const save = (e) => { e.preventDefault(); a.run(async () => { setD(await put(`/places/${place.id}/tips`, { text })); setText(null) }) }
  return (
    <section className="mt-16" aria-labelledby="tips">
      <h2 id="tips" className="text-2xl font-bold tracking-tight md:text-3xl">Tips from travellers</h2>
      <p className="mt-1 text-sm text-muted">Only people who were here on a Yaluwo trip can write one.</p>
      {d.tips.length > 0 ? (
        <ul className="mt-5 grid gap-3 md:grid-cols-2">{d.tips.map((t) => (
          <li key={t.id} className="flex gap-4 rounded-3xl bg-surface p-5 ring-1 ring-line">
            <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p translate="no" className="break-words text-lg">{t.text}</p>
              <Translate text={t.text} />
              <p className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted"><span><span translate="no">{t.by}</span>, {formatDate(new Date(`${t.month}-15T12:00:00Z`), { month: 'long', year: 'numeric' })}</span>{user && !t.mine && (told.includes(t.id) ? <span role="status">Thank you. The team looks at it.</span> : <button type="button" disabled={a.busy} onClick={() => a.run(async () => { await post(`/tips/${t.id}/report`); setTold([...told, t.id]) })} className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-ink"><Flag className="h-3.5 w-3.5" /> <span>Something is wrong</span></button>)}</p>
            </div>
          </li>
        ))}</ul>
      ) : <p className="mt-4 text-muted">No tips yet.</p>}
      {a.error && <Notice tone="danger" className="mt-4">{a.error}</Notice>}
      {d.may && (text === null ? (
        <div className="mt-5 flex flex-wrap gap-2"><button type="button" onClick={() => setText(d.my ?? '')} className={btn.primary}>{d.my ? 'Change my tip' : 'Write a tip'}</button>{d.my && <button type="button" disabled={a.busy} onClick={() => a.run(async () => setD(await del(`/places/${place.id}/tips`)))} className={btn.ghost}>Remove my tip</button>}</div>
      ) : (
        <form onSubmit={save} className="mt-5 max-w-2xl rounded-3xl bg-surface-2 p-5">
          <label className="block font-semibold">What should others know?<textarea autoFocus value={text} maxLength={200} rows={3} onChange={(e) => setText(e.target.value)} placeholder="Go before seven. The light is best and it is quiet." className={`${input} mt-2 !h-auto py-3`} /></label>
          <p className="mt-1 text-sm text-muted"><span translate="no">{text.length}/200</span> <span>Your first name is shown.</span></p>
          <div className="mt-3 flex gap-2"><button disabled={a.busy || text.trim().length < 10} className={btn.primary}>Save</button><button type="button" onClick={() => setText(null)} className={btn.ghost}>Cancel</button></div>
        </form>
      ))}
    </section>
  )
}
