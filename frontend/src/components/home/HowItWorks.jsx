import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { btn } from '../ui'
import { Credit, WorldPhoto } from '../WorldPhoto'
import { placeAt } from '../../lib/globe'
import { useSeen, useWiki } from '../../lib/wiki'

const SHOT = placeAt('JP.fushimi-inari-taisha')
const NONE = []
const STEPS = [
  ['Choose a place', 'Pick a country, the dates and how many people can come.'],
  ['Bring your group together', 'Send the link to your friends. Other travellers can ask to join, and you say yes or no.'],
  ['Plan and share the costs', 'The group votes on what to see. Write down who paid, and everyone sees what they owe.'],
  ['Travel together', 'Meet at the right place, follow each other on a live map and tell your family that you are safe.'],
]

// The four steps of a real trip. Only words and real buttons: no invented people or prices on the home page.
export default function HowItWorks() {
  const [ref, seen] = useSeen('600px')
  const { data } = useWiki(useMemo(() => (seen ? [SHOT] : NONE), [seen]))
  const photo = data?.[SHOT.title]?.photo
  return (
    <section ref={ref} id="how" className="scroll-mt-20 bg-surface-2 py-20 md:py-28">
      <div className="wrap grid items-stretch gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr]">
        <div className="sky-wait relative min-h-72 overflow-hidden rounded-4xl md:min-h-96">
          {photo && <span className="absolute inset-0"><WorldPhoto photo={photo} large /></span>}
          {photo && <Credit photo={photo} className="absolute bottom-3 start-3 max-w-[90%] truncate rounded-full bg-black/70 px-3 py-1 text-white" />}
        </div>
        <div className="lg:py-6">
          <h2 className="text-[clamp(2.1rem,4.4vw,3.6rem)]">How a group trip works</h2>
          <ol className="mt-9">{STEPS.map(([title, text], i) => (
            <li key={title} className="relative grid grid-cols-[3rem_1fr] gap-x-5 pb-8 last:pb-0">
              {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-0 start-6 top-12 w-px bg-line" />}
              <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-full bg-brand text-lg font-bold text-on-brand">{i + 1}</span>
              <div className="pt-2"><h3 className="text-xl font-bold md:text-2xl">{title}</h3><p className="mt-1.5 max-w-[52ch] text-lg leading-relaxed text-muted">{text}</p></div>
            </li>
          ))}</ol>
          <div className="mt-10 flex flex-wrap gap-3"><Link to="/trips/new" className={btn.primary}><Plus className="h-4 w-4" /> <span>Create a trip</span></Link><Link to="/trips" className={btn.ghost}>Find trips</Link></div>
        </div>
      </div>
    </section>
  )
}
