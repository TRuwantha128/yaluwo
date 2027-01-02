import { useEffect, useState } from 'react'
import { Camera, PackageSearch, Plus } from 'lucide-react'
import { get, post, upload } from '../../api/client'
import { Badge, Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { Section } from './TripPanels'

const STATE = { LOST: ['Still missing', 'warning'], FOUND: ['Found', 'success'], BACK: ['The owner has it back', 'neutral'] }

function PhotoPick({ file, onPick }) {
  return <label className={`${btn.ghost} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}><Camera className="h-4 w-4" /> <span>{file ? 'Photo added' : 'Add a photo'}</span><input type="file" accept="image/*" className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} /></label>
}

function Answer({ item, onDone }) {
  const a = useAction()
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState(null)
  const send = (found) => a.run(async () => { const d = await upload(`/lost/${item.id}/answers`, { text, found: String(found), ...(photo && { photo }) }); setText(''); setPhoto(null); onDone(d) })
  const ready = !a.busy && text.trim().length > 1
  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3">
      <input aria-label="Your answer" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder={item.mine ? 'When can I come and get it?' : 'It was under the last seat'} className={input} />
      <div className="flex flex-wrap gap-2">
        {!item.mine && <button disabled={!ready} onClick={() => send(true)} className={btn.primary}>I found it</button>}
        <button disabled={!ready} onClick={() => send(false)} className={btn.ghost}>{item.mine ? 'Send' : 'Only write'}</button>
        <PhotoPick file={photo} onPick={setPhoto} />
      </div>
      {a.error && <Notice tone="danger">{a.error}</Notice>}
    </div>
  )
}

// During the trip and a month after it: what is missing, and who has it
export default function LostPanel({ trip }) {
  const [d, setD] = useState(null)
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ what: '', place: '', photo: null })
  const a = useAction()
  const show = ['ONGOING', 'COMPLETED', 'CLOSED'].includes(trip.status)
  useEffect(() => { if (show) get(`/trips/${trip.code}/lost`).then(setD).catch(() => null) }, [trip.code, show])
  if (!d || (!d.open && !d.items.length)) return null
  const save = (e) => { e.preventDefault(); a.run(async () => { setD(await upload(`/trips/${trip.code}/lost`, { what: f.what, place: f.place, ...(f.photo && { photo: f.photo }) })); setAdding(false); setF({ what: '', place: '', photo: null }) }) }
  return (
    <Section id="lost" title="Lost and found" text="The group and your driver see it and get a message. It is open for 30 days after the trip." action={d.open && !adding && <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><Plus className="h-4 w-4" /> <span>I lost something</span></button>}>
      {adding && (
        <form onSubmit={save} className="mb-5 grid gap-3 rounded-2xl bg-surface-2 p-4 sm:grid-cols-2">
          <Field label="What did you lose?" error={a.fields.what}><input value={f.what} maxLength={120} onChange={(e) => setF({ ...f, what: e.target.value })} placeholder="Black backpack" className={input} /></Field>
          <Field label="Where, do you think? (optional)"><input value={f.place} maxLength={120} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="In the van, last row" className={input} /></Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={a.busy || f.what.trim().length < 2} className={btn.primary}>Tell everyone</button><PhotoPick file={f.photo} onPick={(photo) => setF({ ...f, photo })} /><button type="button" onClick={() => setAdding(false)} className={btn.ghost}>Cancel</button></div>
        </form>
      )}
      {d.items.length === 0 && !adding && <p className="flex items-center gap-3 text-muted"><PackageSearch className="h-6 w-6 shrink-0" /> <span>Nothing is missing. Look under the seats before you get out.</span></p>}
      <ul className="space-y-3">{d.items.map((i) => (
        <li key={i.id} className="rounded-2xl bg-surface-2 p-4">
          <div className="flex items-start gap-4">
            {i.photo && <a href={i.photo} target="_blank" rel="noreferrer"><img src={i.photo} alt={i.what} className="h-20 w-20 rounded-xl object-cover" /></a>}
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2"><b translate="no">{i.what}</b> <Badge tone={STATE[i.status][1]}>{STATE[i.status][0]}</Badge></p>
              <p className="text-sm text-muted"><span translate="no">{i.who}</span>{i.place && <>, <span translate="no">{i.place}</span></>}</p>
            </div>
          </div>
          {i.answers.length > 0 && <ul className="mt-3 space-y-2 border-t border-line pt-3">{i.answers.map((x) => <li key={x.id} className="flex items-start gap-3">{x.photo && <a href={x.photo} target="_blank" rel="noreferrer"><img src={x.photo} alt={x.text} className="h-14 w-14 rounded-xl object-cover" /></a>}<p><b translate="no">{x.who}</b>{x.found && <span className="ms-2 font-semibold text-success">Found it</span>}<span className="block" translate="no">{x.text}</span></p></li>)}</ul>}
          {i.status !== 'BACK' && d.open && <Answer item={i} onDone={setD} />}
          {i.mine && i.status !== 'BACK' && <button disabled={a.busy} onClick={() => a.run(async () => setD(await post(`/lost/${i.id}/back`)))} className="mt-3 font-semibold text-brand hover:underline">I have it back</button>}
        </li>
      ))}</ul>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}
