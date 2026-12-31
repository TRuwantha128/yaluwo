import { Link } from 'react-router-dom'
import { DISTRICT_BY_ID, PLACE_BY_ID, placeUrl } from '../../lib/places'

// Sign-up and login: the form on the left, one real place on the right
export default function AuthShell({ title, text, children, photo = 'nine-arch', wide = false }) {
  const place = PLACE_BY_ID[photo]
  const p = place?.photos[0]
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,0.85fr)]">
      <div className="flex flex-col px-5 pb-16 pt-28 sm:px-8 lg:px-16 lg:pt-32">
        <div className={`mx-auto w-full ${wide ? 'max-w-xl' : 'max-w-md'}`}>
          <h1 className="text-[clamp(1.9rem,3.6vw,2.7rem)]">{title}</h1>
          {text && <p className="mt-3 text-lg text-muted">{text}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      {p && (
        <aside className="hidden pr-6 lg:block">
          <figure className="sticky top-[calc(var(--nav)+0.5rem)] h-[calc(100vh-var(--nav)-2rem)]">
            <img src={p.src} alt={place.name} className="h-[calc(100%-2.5rem)] w-full rounded-3xl object-cover" style={{ backgroundColor: p.c }} />
            <figcaption className="pt-3 text-sm text-muted"><Link to={placeUrl(place)} className="font-semibold text-ink hover:underline">{place.name}</Link>, {DISTRICT_BY_ID[place.district].name} District</figcaption>
          </figure>
        </aside>
      )}
    </div>
  )
}
