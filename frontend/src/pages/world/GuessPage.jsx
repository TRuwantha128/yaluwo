import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, RotateCcw, Share2, X } from 'lucide-react'
import PageHero from '../../components/PageHero'
import { Notice } from '../../components/form'
import { Credit, Flag, SameHere, WorldPhoto, placesLike } from '../../components/World'
import { btn } from '../../components/ui'
import { THEMES } from '../../data/worldThemes'
import { COUNTRIES, COUNTRY, nameOf, worldPlaceUrl } from '../../lib/world'
import { useWiki } from '../../lib/wiki'
import { useIsland } from '../../lib/where'

const ROUNDS = 8
// The same number gives the same game, so a friend who gets the link plays the same photos
function dice(seed) { let x = (seed * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 } }
const mix = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
// Only the two best known places of countries with a long list: nobody knows a small lake of a small island
const KNOWN = COUNTRIES.filter((c) => c.places.length >= 6)
export function makeGame(seed) {
  const r = dice(seed)
  return mix(KNOWN, r).slice(0, ROUNDS).map((c) => {
    const near = mix(KNOWN.filter((x) => x.side === c.side && x.cc !== c.cc), r).slice(0, 2)
    const far = mix(KNOWN.filter((x) => x.side !== c.side), r)
    return { place: c.places[Math.floor(r() * 2)], options: mix([c, ...near, ...far.slice(0, 3 - near.length)], r).map((x) => x.cc) }
  })
}
const fresh = () => 1 + Math.floor(Math.random() * 99999)

export default function GuessPage() {
  const island = useIsland()
  const [params, setParams] = useSearchParams()
  const [mine] = useState(fresh)
  const seed = Number(params.get('game')) || mine
  const beat = Number.isInteger(Number(params.get('score'))) && params.get('score') !== null ? Math.min(ROUNDS, Math.max(0, Number(params.get('score')))) : null
  const game = useMemo(() => makeGame(seed), [seed])
  const { data, error, retry } = useWiki(useMemo(() => game.map((g) => ({ title: g.place.title, file: g.place.file })), [game]))
  const [answers, setAnswers] = useState([])
  const [pick, setPick] = useState(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { setAnswers([]); setPick(null); setCopied(false) }, [seed])
  useEffect(() => { for (const g of game) { const u = data?.[g.place.title]?.photo?.url; if (u) new Image().src = u } }, [data, game])
  const at = answers.length
  const over = at >= ROUNDS
  const g = game[at]
  const right = answers.filter((a, i) => a === game[i].place.cc).length
  const info = g && data?.[g.place.title]
  const share = async () => {
    const url = `${window.location.origin}/world/guess?game=${seed}&score=${right}`
    if (navigator.share) return navigator.share({ title: 'Guess the country', url }).catch(() => null)
    await navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => null)
  }
  const again = () => setParams({ game: String(fresh()) }, { replace: true })
  return (
    <div className="pb-20">
      <PageHero photo="PE.machu-picchu" title="Guess the country" text="Eight photos. Where in the world is it?" />
      <div className="wrap mt-8">
        {beat !== null && !over && at === 0 && <p className="mb-5 rounded-2xl bg-brand-soft px-5 py-4 font-semibold">{`Your friend got ${beat} of ${ROUNDS}. These are the same photos.`}</p>}
        {error && <Notice tone="warning">The photos could not be loaded. <button type="button" onClick={retry} className="font-semibold underline">Try again</button></Notice>}
        {!over && !error && (
          <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
            <div>
              <div className={`relative aspect-[16/10] overflow-hidden rounded-3xl bg-surface-2 ${info ? '' : 'animate-pulse'}`}>{info?.photo && <WorldPhoto key={info.photo.file} photo={info.photo} large eager alt={pick ? g.place.name : 'Photo of a famous place'} />}</div>
              {/* The file name in the link would give the answer away */}
              {info?.photo && (pick ? <Credit photo={info.photo} className="mt-2 text-muted" /> : <p className="mt-2 text-xs text-muted">The photographer is shown with the answer.</p>)}
            </div>
            <div>
              <p className="font-semibold text-muted">{`Photo ${at + 1} of ${ROUNDS}`}</p>
              <div className="mt-3 grid gap-3" role="group" aria-label="Your answer">{g.options.map((cc) => {
                const good = pick && cc === g.place.cc
                const bad = pick === cc && !good
                return <button key={cc} type="button" disabled={Boolean(pick) || !info} onClick={() => setPick(cc)} className={`flex items-center gap-4 rounded-2xl px-5 py-4 text-start text-lg font-semibold ring-1 ring-inset transition ${good ? 'bg-brand text-on-brand ring-brand' : bad ? 'bg-surface ring-2 ring-danger' : 'bg-surface ring-line enabled:hover:ring-brand'}`}><Flag cc={cc} className="w-9" /><span className="flex-1" translate="no">{nameOf(COUNTRY[cc])}</span>{good && <Check className="h-5 w-5" />}{bad && <X className="h-5 w-5 text-danger" />}</button>
              })}</div>
              <div aria-live="polite">{pick && (
                <div className="mt-5">
                  <p className="text-xl font-bold">{pick === g.place.cc ? 'Right!' : 'Not this time.'}</p>
                  <p className="mt-1"><Link to={worldPlaceUrl(g.place)} className="font-semibold text-brand underline underline-offset-4" translate="no">{info?.name ?? g.place.name}</Link><span translate="no">, {nameOf(COUNTRY[g.place.cc])}</span></p>
                  {island && <p className="mt-2 text-muted"><span>In Sri Lanka:</span> <span>{placesLike(g.place.theme, 1)[0].name}</span>. <span>{THEMES[g.place.theme].line}</span></p>}
                  <button type="button" autoFocus onClick={() => { setAnswers([...answers, pick]); setPick(null) }} className={`${btn.primary} mt-5`}><span>{at + 1 === ROUNDS ? 'See my result' : 'Next photo'}</span> <ArrowRight className="h-4 w-4" /></button>
                </div>
              )}</div>
            </div>
          </div>
        )}
        {over && (
          <div>
            <h2 className="text-4xl font-bold tracking-tight md:text-6xl">{`${right} of ${ROUNDS}`}</h2>
            <p className="mt-3 text-lg text-muted">{right === ROUNDS ? 'Perfect. You know the whole world.' : right >= 5 ? 'Very good. You have seen a lot.' : 'Now you know some new places.'}{beat !== null && <> <span>{right > beat ? 'You beat your friend!' : right === beat ? 'The same as your friend.' : 'Your friend was better.'}</span></>}</p>
            <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={share} className={btn.primary}><Share2 className="h-4 w-4" /> <span>{copied ? 'Link copied' : 'Send these photos to a friend'}</span></button><button type="button" onClick={again} className={btn.ghost}><RotateCcw className="h-4 w-4" /> <span>New photos</span></button></div>
            <ol className="mt-10 grid gap-x-8 gap-y-2 sm:grid-cols-2">{game.map((x, i) => <li key={x.place.cc} className="flex items-center gap-3 py-1.5">{answers[i] === x.place.cc ? <Check className="h-5 w-5 shrink-0 text-success" /> : <X className="h-5 w-5 shrink-0 text-danger" />}<Flag cc={x.place.cc} /><Link to={worldPlaceUrl(x.place)} className="font-semibold hover:underline" translate="no">{x.place.name}</Link></li>)}</ol>
            {island && <><h2 className="mt-14 text-3xl font-bold tracking-tight">See the same feelings in Sri Lanka</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">{[...new Set(game.map((x) => x.place.theme))].map((t) => [t, placesLike(t, 1)[0]]).filter(([, p], i, all) => all.findIndex(([, y]) => y.id === p.id) === i).slice(0, 4).map(([t, p]) => <SameHere key={p.id} place={p} theme={t} />)}</div></>}
          </div>
        )}
      </div>
    </div>
  )
}
