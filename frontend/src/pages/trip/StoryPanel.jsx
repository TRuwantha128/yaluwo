import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, EyeOff, ImagePlus, Trash2 } from 'lucide-react'
import { del, get, post, put, upload } from '../../api/client'
import { Field, Notice, input, useAction } from '../../components/form'
import { btn } from '../../components/ui'
import { compressImage } from '../../lib/image'
import { tr } from '../../i18n/runtime.js'
import Postcard from './Postcard'
import { Section } from './TripPanels'

// Smaller before sending, so it also works on slow mobile data
const small = async (file) => (await fetch(await compressImage(file, 1600, 0.82))).blob()

function AddPhotos({ trip, album, onSaved }) {
  const a = useAction()
  const pick = useRef(null)
  const [files, setFiles] = useState([])
  const [f, setF] = useState({ day: 1, caption: '', inStory: null })
  const [shown, setShown] = useState([])
  useEffect(() => {
    const urls = files.map((x) => URL.createObjectURL(x))
    setShown(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])
  const send = () => a.run(async () => {
    const photos = await Promise.all(files.map(small))
    onSaved(await upload(`/trips/${trip.code}/photos`, { photos, day: f.day, caption: f.caption, inStory: String(f.inStory) }))
    setFiles([])
    setF({ ...f, caption: '', inStory: null })
  })
  return (
    <div>
      <input ref={pick} type="file" accept="image/*" multiple className="sr-only" aria-label="Choose photos" onChange={(e) => { setFiles([...e.target.files].slice(0, album.left)); e.target.value = '' }} />
      {!files.length ? <button type="button" onClick={() => pick.current.click()} className={btn.primary}><ImagePlus className="h-4 w-4" /> <span>Add photos</span></button> : (
        <form onSubmit={(e) => { e.preventDefault(); send() }} className="space-y-4 rounded-2xl bg-surface-2 p-4">
          <div className="flex gap-2 overflow-x-auto pb-1">{shown.map((u) => <img key={u} src={u} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />)}</div>
          <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
            <Field label="Which day?"><select value={f.day} onChange={(e) => setF({ ...f, day: Number(e.target.value) })} className={input}>{Array.from({ length: album.days }, (_, i) => <option key={i} value={i + 1}>Day {i + 1}</option>)}</select></Field>
            <Field label="A few words (optional)" error={a.fields.caption}><input value={f.caption} maxLength={120} onChange={(e) => setF({ ...f, caption: e.target.value })} className={input} /></Field>
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Who can see them?</legend>
            {[[false, 'Only our group'], [true, 'Our group and the story page']].map(([v, label]) => <label key={label} className="mt-2 flex cursor-pointer items-center gap-3"><input type="radio" name="inStory" checked={f.inStory === v} onChange={() => setF({ ...f, inStory: v })} className="h-5 w-5 accent-[var(--brand)]" /><span>{label}</span></label>)}
            <p className="mt-2 text-sm text-muted">Ask the people in the photo first. The place and phone details hidden in a photo are removed.</p>
          </fieldset>
          {a.error && <Notice tone="danger">{a.error}</Notice>}
          <div className="flex gap-2"><button disabled={a.busy || f.inStory === null} className={btn.primary}>{a.busy ? 'Sending…' : 'Save photos'}</button><button type="button" onClick={() => setFiles([])} className={btn.ghost}>Cancel</button></div>
        </form>
      )}
    </div>
  )
}

function Publish({ trip, album, onSaved }) {
  const a = useAction()
  const [intro, setIntro] = useState(album.story?.intro ?? '')
  const ready = album.photos.filter((p) => p.inStory).length
  const save = (open) => a.run(async () => onSaved(await put(`/trips/${trip.code}/story`, { open, intro })))
  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="font-bold">The story page</p>
      <p className="mt-1 text-sm text-muted">One page with your route, the distance and the photos people agreed to show. No names, no prices. Anyone with the link can open it.</p>
      <label className="mt-3 block text-sm font-semibold">How was it? (optional)<textarea value={intro} maxLength={600} rows={3} onChange={(e) => setIntro(e.target.value)} className={`${input} mt-1 !h-auto py-3`} /></label>
      <p className="mt-2 text-sm">{ready === 1 ? '1 photo is ready for the story' : `${ready} photos are ready for the story`}</p>
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={a.busy} onClick={() => save(true)} className={btn.primary}>{album.story?.open ? 'Save the text' : 'Make the story page'}</button>
        {album.story?.open && <button disabled={a.busy} onClick={() => save(false)} className={`${btn.ghost} text-danger`}>Close the page</button>}
      </div>
    </div>
  )
}

// The group's photos during and after the trip, and the page to share when it is over
export default function StoryPanel({ trip }) {
  const a = useAction()
  const [album, setAlbum] = useState(null)
  const [copied, setCopied] = useState(false)
  const started = ['ONGOING', 'COMPLETED', 'CLOSED'].includes(trip.status)
  useEffect(() => { if (started) get(`/trips/${trip.code}/photos`).then(setAlbum).catch(() => null) }, [trip.code, trip.status])
  if (!started || !album) return null
  const link = album.story?.link
  const change = (fn) => a.run(async () => setAlbum(await fn()))
  return (
    <div id="story" className="scroll-mt-24">
      <Section title="Photos and story" text={trip.status === 'ONGOING' ? 'Collect the best photos of the group. When the trip is over, the organiser can make one page to share.' : 'The best moments of your group, on one page to share.'}>
        {link && (
          <div className="mb-5 rounded-2xl bg-brand-soft p-4">
            <p className="font-bold">Your story page is open</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to={new URL(link).pathname} className={btn.primary}>See the story</Link>
              <a href={`https://wa.me/?text=${encodeURIComponent(`${trip.title}\n${link}`)}`} target="_blank" rel="noreferrer" className={btn.ghost}>WhatsApp</a>
              <button onClick={async () => { await navigator.clipboard?.writeText(link); setCopied(true) }} className={btn.ghost}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
            </div>
          </div>
        )}
        {album.photos.length > 0 && (
          <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{album.photos.map((p) => (
            <li key={p.id}>
              <img src={p.url} alt={p.caption || `Photo by ${p.by}, day ${p.day}`} width={p.w} height={p.h} loading="lazy" className="aspect-square w-full rounded-2xl bg-surface-2 object-cover" />
              <div className="mt-1.5 flex items-start justify-between gap-1">
                <p className="min-w-0 text-sm"><span className="block truncate font-semibold" translate="no">{p.caption || p.by}</span><span className="text-muted">{p.keptOut ? 'Kept out of the story' : p.inStory ? 'In the story' : 'Only our group'}</span></p>
                <span className="flex shrink-0">
                  {(p.inStory || p.keptOut) && <button disabled={a.busy} onClick={() => change(() => post(`/trip-photos/${p.id}/keep-out`, { out: !p.keptOut }))} aria-pressed={p.keptOut} title={tr(p.keptOut ? 'Let it back into the story' : 'Keep this photo out of the story')} aria-label={tr(p.keptOut ? 'Let it back into the story' : 'Keep this photo out of the story')} className={`grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2 ${p.keptOut ? 'text-danger' : 'text-muted'}`}><EyeOff className="h-4 w-4" /></button>}
                  {p.canRemove && <button disabled={a.busy} onClick={() => change(() => del(`/trip-photos/${p.id}`))} title={tr('Remove this photo')} aria-label={tr('Remove this photo')} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="h-4 w-4" /></button>}
                </span>
              </div>
            </li>
          ))}</ul>
        )}
        {a.error && <Notice tone="danger" className="mb-4">{a.error}</Notice>}
        {trip.viewer.role !== 'ADMIN' && (album.left > 0 ? <AddPhotos trip={trip} album={album} onSaved={setAlbum} /> : <p className="text-sm text-muted">You have added all the photos you can. Remove one to add another.</p>)}
        {album.photos.length > 0 && <p className="mt-3 text-sm text-muted">Are you in a photo you do not want to share? Press the crossed-out eye and it stays out of the story. You do not have to say why.</p>}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"><Postcard trip={trip} photos={album.photos} /><p className="text-sm text-muted">A photo with the place, the date and your words, to send home.</p></div>
        {album.canShare && <Publish key={album.story?.intro} trip={trip} album={album} onSaved={setAlbum} />}
      </Section>
    </div>
  )
}
