import { useEffect, useRef, useState } from 'react'
import { Maximize2, Volume2, X } from 'lucide-react'
import { PHRASES } from '../data/phrases'
import { btn } from '../components/ui'
import { lang, tr } from '../i18n/runtime.js'

const LOAD = { si: () => import('../data/sounds-si.json'), ta: () => import('../data/sounds-ta.json') }
const meaning = ([, en, si, , ta]) => ({ si, ta })[lang] ?? tr(en)

// Sentences to say or to show on the screen. The page and its sounds stay on the phone after the first visit.
export default function PhrasesPage() {
  const [to, setTo] = useState(lang === 'si' ? 'ta' : 'si')
  const [sounds, setSounds] = useState({})
  const [playing, setPlaying] = useState(null)
  const [big, setBig] = useState(null)
  const audio = useRef(null)
  const box = useRef(null)
  useEffect(() => { LOAD[to]().then((m) => setSounds((s) => ({ ...s, [to]: m.default }))).catch(() => null) }, [to])
  useEffect(() => () => audio.current?.pause(), [])
  useEffect(() => { if (big) box.current.showModal() }, [big])
  const play = (id) => {
    audio.current?.pause()
    const a = new Audio(`data:audio/mpeg;base64,${sounds[to][id]}`)
    audio.current = a
    setPlaying(id)
    a.onended = () => setPlaying(null)
    a.play().catch(() => setPlaying(null))
  }
  const text = (p) => (to === 'si' ? p[2] : p[4])
  const say = (p) => (to === 'si' ? p[3] : p[5])
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.6rem)]">Say it in Sinhala or Tamil</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Listen, say it, or show the big letters to someone. After the first visit this page also works without signal.</p>
      <div role="group" aria-label={tr('Language')} className="sticky top-20 z-10 mt-7 inline-flex rounded-2xl bg-surface-2 p-1 ring-1 ring-line">{[['si', 'සිංහල'], ['ta', 'தமிழ்']].map(([id, name]) => <button key={id} lang={id} translate="no" aria-pressed={to === id} onClick={() => setTo(id)} className={`rounded-xl px-5 py-2.5 font-semibold ${to === id ? 'bg-brand text-on-brand' : ''}`}>{name}</button>)}</div>
      {PHRASES.map(([group, list]) => (
        <section key={group} className="mt-10">
          <h2 className="text-2xl">{group}</h2>
          <ul className="mt-3 grid gap-x-10 md:grid-cols-2">{list.map((p) => (
            <li key={p[0]} className="flex items-center gap-3 border-b border-line py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted" translate="no">{meaning(p)}</p>
                <p lang={to} translate="no" className="text-xl font-bold leading-snug">{text(p)}</p>
                <p translate="no" className="text-sm italic">{say(p)}</p>
              </div>
              <button disabled={!sounds[to]} onClick={() => play(p[0])} aria-label={`${tr('Listen')}: ${meaning(p)}`} className={`grid h-12 w-12 shrink-0 place-items-center rounded-full disabled:opacity-40 ${playing === p[0] ? 'bg-brand text-on-brand' : 'bg-brand-soft text-brand'}`}><Volume2 className="h-5 w-5" /></button>
              <button onClick={() => setBig(p)} aria-label={`${tr('Show big')}: ${meaning(p)}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-full ring-1 ring-inset ring-line"><Maximize2 className="h-4 w-4" /></button>
            </li>
          ))}</ul>
        </section>
      ))}
      <p className="mt-8 max-w-2xl text-sm text-muted">The voice is a computer voice, so it sounds a little stiff. With a serious allergy, do not trust a phrase alone: carry a card written by a doctor and ask what is in every dish. In an emergency call Police 119 or ambulance 1990.</p>
      {big && (
        <dialog ref={box} onClose={() => setBig(null)} aria-label={meaning(big)} className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-6 text-black">
          <div className="flex h-full flex-col">
            <button onClick={() => box.current.close()} aria-label="Close" className="ms-auto grid h-12 w-12 place-items-center rounded-full bg-black/5"><X className="h-6 w-6" /></button>
            <p lang={to} translate="no" className="my-auto text-balance text-center text-[clamp(2.6rem,11vw,7rem)] font-bold leading-tight">{text(big)}</p>
            <p translate="no" className="pb-4 text-center text-lg">{meaning(big)}</p>
          </div>
        </dialog>
      )}
    </div>
  )
}
