import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Chip, WorldMap } from '../World'
import { SIDES } from '../../lib/world'
import { useSeen } from '../../lib/wiki'
import { btn } from '../ui'

export default function ChooseCountry() {
  const [side, setSide] = useState(null)
  const [hot, setHot] = useState(null)
  const [ref, seen] = useSeen('600px')
  return (
    <section ref={ref} id="countries" className="scroll-mt-20 bg-surface-2 py-16 md:py-24">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div><h2 className="text-[clamp(1.75rem,3.2vw,2.6rem)]">Choose a country on the map</h2><p className="mt-2 max-w-[60ch] text-lg text-muted">197 countries, with their regions, places and photos. You can make a group trip in every one.</p></div>
          <Link to="/world" className={btn.ghost}><span>All countries</span> <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div role="group" aria-label="Part of the world" tabIndex={0} className="scrollbar-none -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:px-0">
          <Chip on={!side} onClick={() => setSide(null)}>Whole world</Chip>
          {SIDES.map(([s, label]) => <Chip key={s} on={side === s} onClick={() => { setSide(s); setHot(null) }}>{label}</Chip>)}
        </div>
        <div className="mt-4 min-h-[16rem]">{seen && <WorldMap side={side} hot={hot} onHot={setHot} className="max-md:[&>svg]:-mx-5 max-md:[&>svg]:w-[calc(100%+2.5rem)] [&>svg]:aspect-[19/10] md:[&>svg]:aspect-[19/9]" />}</div>
      </div>
    </section>
  )
}
