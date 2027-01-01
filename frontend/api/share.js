// WhatsApp, Facebook and others do not run the website's code, so they never saw a trip's own title.
// vercel.json sends only their robots here; people always get the normal page.
const API = (process.env.VITE_API_URL ?? '').replace(/\/$/, '')
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default async function handler(req, res) {
  const site = `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`
  const code = String(req.query.code ?? '').toUpperCase()
  let title = 'Yaluwo: travel Sri Lanka together'
  let text = 'Plan group trips across Sri Lanka with verified travellers, one shared vehicle and your own share of the price.'
  let image = `${site}/brand/og-image.jpg`
  if (/^YLW-\d{4}-\d{4,6}$/.test(code) && API) {
    try {
      const r = await fetch(`${API}/api/v1/trips/${code}`, { signal: AbortSignal.timeout(8000) })
      if (r.ok) {
        const { trip } = await r.json()
        title = trip.title
        text = [trip.stops.map((s) => s.name).filter((n, i, all) => n !== all[i - 1]).join(' › '), trip.startDate && `${day(trip.startDate)} to ${day(trip.endDate)}`, trip.price && `about Rs ${Math.round(trip.price).toLocaleString('en-LK')} each`, trip.seatsLeft > 0 && trip.status === 'OPEN' && `${trip.seatsLeft} of ${trip.seats} seats left`].filter(Boolean).join('. ')
        image = `${API}/api/v1/trips/${code}/share.jpg`
      }
    } catch {
      // The API is asleep: the general card is better than no card
    }
  }
  const story = String(req.query.story ?? '')
  let page = `${site}/trips/${code}`
  if (/^[A-Za-z0-9_-]{16,64}$/.test(story) && API) {
    page = `${site}/story/${story}`
    try {
      const r = await fetch(`${API}/api/v1/story/${story}`, { signal: AbortSignal.timeout(8000) })
      if (r.ok) {
        const s = await r.json()
        title = s.title
        text = `${s.stops.map((x) => x.name).filter((n, i, all) => n !== all[i - 1]).join(' › ')}. ${s.people} people, ${s.km} km.`
        if (s.photos[0]) image = s.photos[0].url
      }
    } catch {
      // asleep: the general card
    }
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600')
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="description" content="${esc(text)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Yaluwo">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${esc(page)}">
<meta property="og:image" content="${esc(image)}">${story ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta name="twitter:card" content="summary_large_image">
</head><body><h1>${esc(title)}</h1><p>${esc(text)}</p><p><a href="${esc(page)}">Open the trip</a></p></body></html>`)
}
