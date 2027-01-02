// Trips to other countries in demo mode: flights, hotels, costs and "ready to fly", in the shapes of the real server.
// Flight numbers start with XX, like the test tickets: no real airline is meant. People and prices are made up.
import { COUNTRY, hoursFrom } from '../lib/world'

const MIN = 60000
const AIRPORTS = {
  CMB: { code: 'CMB', name: 'Bandaranaike International Airport', city: 'Colombo', country: 'LK' },
  NRT: { code: 'NRT', name: 'Narita International Airport', city: 'Tokyo', country: 'JP' },
  KIX: { code: 'KIX', name: 'Kansai International Airport', city: 'Osaka', country: 'JP' },
  SIN: { code: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'SG' },
}
// A time on the clock of a country, and back
const shift = (cc) => (330 + (cc === 'LK' || !COUNTRY[cc] ? 0 : hoursFrom(COUNTRY[cc].tz) * 60)) * MIN
const moment = (local, cc) => new Date(`${local}:00Z`).getTime() - shift(cc)
const clock = (ms, cc) => new Date(ms + shift(cc)).toISOString().slice(0, 16)

export function makeAbroad({ trip, me, day, notify, log, emit, sorry, api, nextId }) {
  const store = {}
  // flyers[way][person id] = [flight id, state]
  const of = (c) => (store[c] ??= { flights: [], flyers: { OUT: {}, HOME: {} }, hotels: [], ready: {}, costs: {} })
  const abroad = (c) => { const t = trip(c); if ((t.country ?? 'LK') === 'LK') sorry('This part is for trips to other countries.'); return t }
  const first = (t, id) => t.members.find((m) => String(m.id) === String(id))?.firstName

  function sample(c, start, last) {
    store[c] = {
      flights: [
        { id: 901, way: 'OUT', numbers: 'XX 401', from: AIRPORTS.CMB, to: AIRPORTS.NRT, leaves: `${day(start - 1)}T19:40`, lands: `${day(start)}T07:35`, price: 148000, by: '2' },
        { id: 902, way: 'OUT', numbers: 'XX 12', from: AIRPORTS.SIN, to: AIRPORTS.NRT, leaves: `${day(start - 1)}T22:50`, lands: `${day(start)}T06:50`, price: 96000, by: '4' },
        { id: 903, way: 'HOME', numbers: 'XX 402', from: AIRPORTS.KIX, to: AIRPORTS.CMB, leaves: `${day(last + 1)}T11:20`, lands: `${day(last + 1)}T17:05`, price: 139000, by: '3' },
      ],
      flyers: { OUT: { 1: [901, 'WANT'], 2: [901, 'BOOKED'], 3: [901, 'BOOKED'], 4: [902, 'BOOKED'] }, HOME: { 1: [903, 'WANT'], 2: [903, 'BOOKED'], 3: [903, 'BOOKED'] } },
      hotels: [
        { id: 911, stop: 'Tokyo', name: 'Blue Lantern Inn', url: null, price: 21000, by: '3', who: { 1: 'LIKE', 2: 'BOOKED', 3: 'BOOKED' } },
        { id: 912, stop: 'Tokyo', name: 'Riverside Capsule Rooms', url: null, price: 11500, by: '4', who: { 4: 'LIKE' } },
        { id: 913, stop: 'Kyoto', name: 'Quiet Garden Guesthouse', url: null, price: 33000, by: '2', who: { 2: 'LIKE', 3: 'LIKE', 4: 'LIKE' } },
      ],
      ready: { 1: { passport: true }, 2: { passport: true, visa: true, insurance: true }, 3: { passport: true, visa: true, insurance: true }, 4: { passport: true, visa: true } },
      costs: { food: 9000, transport: 6500, other: null },
    }
  }

  function times(t) {
    const s = of(t.code)
    const start = `${t.startDate}T${t.startTime ?? '09:00'}`
    const at = moment(start, t.country)
    const notes = []
    let ready = null
    let leave = null
    for (const way of ['OUT', 'HOME']) for (const [id, [flight]] of Object.entries(s.flyers[way])) {
      const x = s.flights.find((f) => f.id === flight)
      const name = first(t, id)
      if (!x || !name) continue
      if (way === 'OUT') {
        const lands = x.newLands ?? x.lands
        const land = moment(lands, x.to.country)
        const out = land + 90 * MIN
        ready = Math.max(ready ?? 0, out)
        if (out > at) notes.push({ kind: 'LATE', name, lands })
        else if (at - land > 24 * 60 * MIN) notes.push({ kind: 'EARLY', name, lands })
      } else {
        const by = moment(x.leaves, x.from.country) - 180 * MIN
        leave = Math.min(leave ?? Infinity, by)
        const d = x.leaves.slice(0, 10)
        if (d < t.endDate) notes.push({ kind: 'MISSES_END', name, leaves: x.leaves })
        else if (d === t.endDate) notes.push({ kind: 'LAST_DAY', name, by: clock(by, t.country).slice(11) })
      }
    }
    const quarter = ready && Math.ceil(ready / (15 * MIN)) * 15 * MIN
    return { start, landsLocal: ready && clock(ready - 90 * MIN, t.country), readyLocal: quarter && clock(quarter, t.country), suggest: quarter && quarter > at ? clock(quarter, t.country) : null, airportBy: leave && clock(leave, t.country), notes }
  }
  function flights(c) {
    const t = trip(c)
    const s = of(c)
    const mine = (w) => (s.flyers[w][me] ? { flightId: s.flyers[w][me][0], state: s.flyers[w][me][1] } : null)
    const need = (w) => t.members.filter((m) => !['BOOKED', 'NONE'].includes(s.flyers[w][m.id]?.[1])).map((m) => m.firstName)
    return {
      abroad: (t.country ?? 'LK') !== 'LK', open: ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING'].includes(t.status), lead: t.viewer.role === 'ORGANISER', status: t.status,
      flights: [...s.flights].sort((a, b) => moment(a.leaves, a.from.country) - moment(b.leaves, b.from.country)).map(({ by, ...x }) => ({
        ...x, newLands: x.newLands ?? null, minutes: Math.round((moment(x.lands, x.to.country) - moment(x.leaves, x.from.country)) / MIN), test: false, mine: by === me,
        people: Object.entries(s.flyers[x.way]).filter(([, [f]]) => f === x.id).map(([id, [, state]]) => ({ name: first(t, id), booked: state === 'BOOKED', test: false, me: id === me })),
      })),
      mine: { OUT: mine('OUT'), HOME: mine('HOME') }, missing: { OUT: need('OUT'), HOME: need('HOME') },
      none: ['OUT', 'HOME'].flatMap((way) => Object.entries(s.flyers[way]).filter(([, [, st]]) => st === 'NONE').map(([id]) => ({ way, name: first(t, id) }))), times: times(t),
    }
  }
  function fits(c) {
    const t = trip(c)
    if (t.status === 'BOOKING' && (t.country ?? 'LK') !== 'LK' && !flights(c).missing.OUT.length) { t.status = 'CONFIRMED'; log(t, 'Everybody has the way there. The trip is confirmed!'); emit('trip', { code: c }) }
    return flights(c)
  }
  function hotels(c) {
    const t = abroad(c)
    const s = of(c)
    return {
      open: true, lead: t.viewer.role === 'ORGANISER', people: t.members.length,
      stops: t.stops.filter((x) => x.nights > 0).map((x) => ({ name: x.name, nights: x.nights, without: t.members.filter((m) => !s.hotels.some((h) => h.stop === x.name && h.who[m.id] === 'BOOKED')).map((m) => m.firstName) })),
      hotels: s.hotels.map((h) => ({ id: h.id, stop: h.stop, name: h.name, url: h.url, price: h.price, by: h.by === me, likes: Object.keys(h.who).length, mine: h.who[me] ?? null, people: Object.entries(h.who).map(([id, st]) => ({ name: first(t, id), booked: st === 'BOOKED' })) })),
    }
  }
  function ready(c) {
    const t = abroad(c)
    const s = of(c)
    const list = t.members.map((m) => {
      const has = { passport: false, visa: false, insurance: false, ...s.ready[m.id], ticket: ['BOOKED', 'NONE'].includes(s.flyers.OUT[m.id]?.[1]) }
      return { name: m.firstName, me: String(m.id) === me, has, left: ['passport', 'visa', 'insurance', 'ticket'].filter((k) => !has[k]) }
    })
    const lead = t.viewer.role === 'ORGANISER'
    return { open: true, lead, mine: list.find((x) => x.me).has, ready: list.filter((x) => !x.left.length).length, people: list.length, ...(lead && { list: list.map(({ name, left, me: self }) => ({ name, left, me: self })) }) }
  }
  function costs(c) {
    const t = abroad(c)
    const s = of(c)
    const way = (w) => {
      const [id, st] = s.flyers[w][me] ?? []
      if (st === 'NONE') return { price: 0, how: 'NONE' }
      const own = s.flights.find((f) => f.id === id)
      if (own?.price) return { price: own.price, how: 'MINE' }
      const low = s.flights.filter((f) => f.way === w && f.price).sort((a, b) => a.price - b.price)[0]
      return low ? { price: low.price, how: 'LOWEST' } : { price: null, how: null }
    }
    const stays = hotels(c).stops.map((x) => {
      const list = hotels(c).hotels.filter((h) => h.stop === x.name && h.price)
      const best = list.find((h) => h.mine === 'BOOKED') ?? list.sort((a, b) => b.likes - a.likes || a.price - b.price)[0]
      return { stop: x.name, nights: x.nights, price: best?.price ?? null, hotel: best?.name ?? null }
    })
    return { open: true, days: Math.round((new Date(t.endDate) - new Date(t.startDate)) / 864e5) + 1, out: way('OUT'), home: way('HOME'), stays, food: null, transport: null, other: null, ...s.costs }
  }
  const part = (path, i) => decodeURIComponent(path.split('/')[i])
  const code = (p) => part(p, 2)
  const flightOf = (p) => of(code(p)).flights.find((f) => String(f.id) === part(p, 4)) ?? sorry('This flight is not in the list any more.')
  const hotelOf = (p) => of(code(p)).hotels.find((h) => String(h.id) === part(p, 4)) ?? sorry('This hotel is not in the list any more.')
  const airport = async (c) => AIRPORTS[c] ?? (await api(`/airports?q=${c}`).then((r) => r.airports.find((a) => a.code === c)).catch(() => null)) ?? sorry('The list of airports is asleep. Try again in a minute.')

  const ROUTES = [
    ['GET', '/trips/:c/flights', (p) => flights(code(p))],
    ['POST', '/trips/:c/flights', async (p, b) => {
      const s = of(code(p))
      const [from, to] = await Promise.all([airport(b.from), airport(b.to)])
      if (moment(b.lands, to.country) <= moment(b.leaves, from.country)) sorry('The plane lands before it leaves. Check the dates: each time is the clock of its own airport.')
      const id = nextId()
      s.flights.push({ id, way: b.way, numbers: b.numbers.trim().toUpperCase(), from, to, leaves: b.leaves, lands: b.lands, price: b.price ? Number(b.price) : null, by: me })
      s.flyers[b.way][me] = [id, b.booked ? 'BOOKED' : 'WANT']
      return fits(code(p))
    }],
    ['PUT', '/trips/:c/flights/mine', (p, b) => {
      const s = of(code(p))
      if (b.state === 'OFF') delete s.flyers[b.way][me]
      else s.flyers[b.way][me] = [b.state === 'NONE' ? null : Number(b.flightId), b.state]
      return fits(code(p))
    }],
    ['POST', '/trips/:c/flights/start', (p) => {
      const t = trip(code(p))
      const { suggest } = times(t)
      if (!suggest) sorry('The start is already after every landing.')
      if (suggest.slice(0, 10) !== t.startDate) sorry('Somebody lands on a later day. Talk in the group: change the flight, or that person joins on the way.')
      t.startTime = suggest.slice(11)
      t.meetPlace ??= 'Airport, arrivals hall'
      log(t, `The trip starts at ${t.startTime}, after everyone has landed`)
      return flights(t.code)
    }],
    ['POST', '/trips/:c/flights/confirm', (p) => { const t = trip(code(p)); t.status = 'CONFIRMED'; log(t, 'The organiser confirmed the trip.'); return flights(t.code) }],
    ['PUT', '/trips/:c/flights/:id/late', (p, b) => {
      const t = trip(code(p))
      const f = flightOf(p)
      const back = !b.lands || b.lands === f.lands
      if (!back && moment(b.lands, f.to.country) - moment(f.leaves, f.from.country) < 20 * MIN) sorry('The plane lands before it leaves. Check the dates: each time is the clock of its own airport.')
      f.newLands = back ? null : b.lands
      const title = back ? `${f.numbers} is on time again: it lands at ${f.lands.slice(11)}` : b.lands > f.lands ? `${f.numbers} is late: it lands at ${b.lands.slice(11)}` : `${f.numbers} has a new time: it lands at ${b.lands.slice(11)}`
      log(t, title)
      notify('FLIGHT', title, `/trips/${t.code}#flights`, t.title)
      return flights(t.code)
    }],
    ['DELETE', '/trips/:c/flights/:id', (p) => {
      const s = of(code(p))
      const f = flightOf(p)
      if (Object.entries(s.flyers[f.way]).some(([id, [x, st]]) => x === f.id && st === 'BOOKED' && id !== me)) sorry('Somebody has bought this flight. It stays in the list.')
      s.flights = s.flights.filter((x) => x !== f)
      for (const [id, [x]] of Object.entries(s.flyers[f.way])) if (x === f.id) delete s.flyers[f.way][id]
      return flights(code(p))
    }],
    ['GET', '/trips/:c/hotels', (p) => hotels(code(p))],
    ['POST', '/trips/:c/hotels', (p, b) => { of(code(p)).hotels.push({ id: nextId(), stop: b.stop, name: b.name.trim(), url: b.url || null, price: b.price ? Number(b.price) : null, by: me, who: { [me]: 'LIKE' } }); return hotels(code(p)) }],
    ['PUT', '/trips/:c/hotels/:id', (p, b) => {
      const h = hotelOf(p)
      if (b.state === 'OFF') delete h.who[me]
      else {
        if (b.state === 'BOOKED') for (const x of of(code(p)).hotels) if (x.stop === h.stop && x.who[me] === 'BOOKED') x.who[me] = 'LIKE'
        h.who[me] = b.state
      }
      return hotels(code(p))
    }],
    ['DELETE', '/trips/:c/hotels/:id', (p) => {
      const h = hotelOf(p)
      if (Object.entries(h.who).some(([id, st]) => st === 'BOOKED' && id !== me)) sorry('Somebody has booked this hotel. It stays in the list.')
      const s = of(code(p))
      s.hotels = s.hotels.filter((x) => x !== h)
      return hotels(code(p))
    }],
    ['GET', '/trips/:c/fly-ready', (p) => ready(code(p))],
    ['PUT', '/trips/:c/fly-ready', (p, b) => { const s = of(code(p)); s.ready[me] = { ...s.ready[me], ...b }; return ready(code(p)) }],
    ['GET', '/trips/:c/costs', (p) => costs(code(p))],
    ['PUT', '/trips/:c/costs', (p, b) => { of(code(p)).costs = b; return costs(code(p)) }],
  ]
  return { ROUTES, sample }
}
