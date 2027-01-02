import { useMemo } from 'react'
import { PLACE_BY_ID } from '../lib/places'
import { placeAt } from '../lib/globe'
import { useWiki } from '../lib/wiki'
import { Credit, WorldPhoto } from './WorldPhoto'

// The top of a page. With `photo` it is a wide picture of a real place: one of ours ("sigiriya") or one from the world
// ("JP.mount-fuji"). Without it, a plain bright title for pages where people only want to do something.
// `bleed` is for pages inside a frame: give the same width as the frame, and the title lines up with the text below.
export default function PageHero({ title, text, children, photo, className = '', bleed = false, width = '' }) {
  const own = PLACE_BY_ID[photo]?.photos[0]
  const away = !own && photo ? placeAt(photo) : null
  const { data } = useWiki(useMemo(() => (away ? [away] : []), [away]))
  const shot = away && data?.[away.title]?.photo
  const head = (
    <>
      <h1 className="max-w-[20ch] text-[clamp(2.3rem,5vw,4.2rem)]">{title}</h1>
      {text && <p className={`mt-4 max-w-[54ch] text-lg ${photo ? 'text-ink' : 'text-muted'}`}>{text}</p>}
      {children && <div className="mt-7">{children}</div>}
    </>
  )
  if (!photo) return <section className={`mb-10 ${bleed ? 'hero-bleed' : ''} ${className}`}><div className={`wrap pt-[calc(var(--nav)+3rem)] md:pt-[calc(var(--nav)+4.5rem)] ${width}`}>{head}</div></section>
  return (
    <section className={`sky sky-wait relative isolate mb-10 ${bleed ? 'hero-bleed' : ''} ${className}`}>
      <div className="absolute inset-0 -z-10 overflow-hidden">{own ? <img src={own.src} alt="" className="h-full w-full object-cover" /> : shot && <WorldPhoto photo={shot} banner eager />}</div>
      <span aria-hidden="true" className="photo-shade absolute inset-0 -z-10" />
      <div className={`wrap flex min-h-[26rem] flex-col justify-end pb-9 pt-[calc(var(--nav)+5rem)] md:min-h-[32rem] md:pb-12 ${width}`}>{head}{shot && <Credit photo={shot} className="mt-5 text-white/90" />}</div>
    </section>
  )
}
