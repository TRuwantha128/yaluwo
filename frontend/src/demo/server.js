import { PLACE_BY_ID, distanceKm } from '../lib/places'
import { makeAbroad } from './abroad'
import { DEMO_USER, DemoRefusal, JAPAN_TRIP, LIVE_TRIP, OPEN_TRIP, demoDriver, demoTeam, emitDemo } from './flag'
import config from './config.json'
const API_ORIGIN = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

// Answers for demo mode, in the same shapes as the Yaluwo API. The people, phone numbers and money are
// made up. It follows the real steps of a trip: accept people, book a driver, pay, travel together.
const ME = String(DEMO_USER.id)
const code = (path, i = 2) => decodeURIComponent(path.split('/')[i])
const day = (n) => new Date(Date.now() + 330 * 60000 + n * 864e5).toISOString().slice(0, 10)
const at = (hours) => new Date(Date.now() + hours * 36e5).toISOString()
const copy = (x) => structuredClone(x)
const later = (ms, fn) => setTimeout(fn, ms)
const sorry = (text = 'This part is not in the demo. Create a free account to use it.') => { throw new DemoRefusal(text) }

const person = (id, firstName, rating, tripsCompleted, badges = [], verified = true) => ({ id, firstName, photo: null, verified, rating, reviews: rating ? tripsCompleted : 0, tripsCompleted, badges })
const ASHA = person(1, 'Asha', 4.8, 6, ['Trusted organiser'])
const NIMAL = person(2, 'Nimal', 4.9, 9)
const KAVYA = person(3, 'Kavya', 4.7, 4)
const ISHAN = person(4, 'Ishan', 4.6, 3)
const THARUSHI = person(5, 'Tharushi', 4.9, 7)
const DILAN = person(6, 'Dilan', null, 0, [], false)
const member = (p, role = 'MEMBER') => ({ ...p, memberId: p.id + 100, role, name: p.firstName })
const stop = (id, nights) => { const p = PLACE_BY_ID[id]; return { name: p.name, lat: p.lat, lng: p.lng, nights, placeId: null, placeRef: p.id } }

// Roads are not straight: about 1.35 times the distance on the map, slower in the hills
const legsOf = (stops) => stops.slice(1).map((s, i) => { const km = Math.round(distanceKm(stops[i], s) * 13.5) / 10; return { position: i, km, minutes: Math.round(km * 1.9), mode: 'VEHICLE', source: 'ESTIMATE', mainRoad: null, polyline: null } })
const sum = (list, k) => Math.round(list.reduce((n, x) => n + Number(x[k]), 0) * 10) / 10
function estimate(stops, seats = 4) {
  const legs = legsOf(stops)
  const days = stops.reduce((n, s) => n + Number(s.nights || 0), 0) + 1
  const km = sum(legs, 'km')
  const prices = [['CAR', 'Car', 4, 100, 12000], ['VAN', 'Van', 10, 120, 15000], ['MINIBUS', 'Mini bus', 20, 160, 22000]].filter((v) => v[2] >= seats).map(([type, name, maxPassengers, perKm, perDay]) => {
    const total = Math.round((km * perKm + days * perDay) / 100) * 100
    return { type, name, maxPassengers, total, perPerson: total / seats, perPersonWithFee: (total / seats) * 1.05, lines: [{ label: `Distance ${km} km × ${perKm}`, amount: Math.round(km * perKm) }, { label: `${days} days × ${perDay}`, amount: days * perDay }] }
  })
  return { legs, totalKm: km, totalMinutes: sum(legs, 'minutes'), source: 'ESTIMATE', polyline: null, prices, warnings: [] }
}

function makeTrip({ code: c, title, status, start, stops, seats, members, organiser = ASHA, extra = {} }) {
  const e = estimate(stops, seats)
  const nights = stops.reduce((n, s) => n + s.nights, 0)
  return {
    code: c, id: c, title, status, startDate: day(start), endDate: day(start + nights), seats, seatsLeft: seats - members.length, genderRule: 'MIXED', womenOnly: false, flexible: false, tags: [], vehicle: null,
    price: e.prices[0]?.perPersonWithFee ?? null, createdAt: at(-240), cover: null, stops, km: e.totalKm, minutes: e.totalMinutes, routeSource: 'ESTIMATE', organiser, members, match: null, matchWhy: null, description: '',
    childrenWelcome: false, legs: e.legs, paymentDueAt: null, rejectedReason: null, cancelReason: null, needsRebook: false, dayPlan: null, viewer: { role: 'ORGANISER', memberStatus: 'APPROVED', requestExpiresAt: null, waitPlace: null },
    threadId: null, history: [], bookings: [], myMoney: { share: null, fee: null, due: 0, credit: 0, balance: 0 }, myPayments: [], checkedIn: false, arrivedTonight: false, familyLink: false, waiting: 0, requests: [], paymentStatus: [], ...extra,
  }
}
const van = { id: 31, name: 'Toyota KDH', type: 'Van', seats: 9, plate: 'DEMO 1234' }
const sunil = { id: 21, firstName: 'Sunil', phone: null }
const paid = (m, share, fee) => ({ name: m.firstName, due: share + fee, credit: share + fee, balance: 0 })

const hillPeople = [ASHA, NIMAL, KAVYA, ISHAN]
const trips = {
  [LIVE_TRIP]: makeTrip({
    code: LIVE_TRIP, title: 'Hill country by the blue train', status: 'ONGOING', start: -1, seats: 4, stops: [stop('colombo', 0), stop('kandy', 1), stop('nuwara', 1), stop('ella', 2)], members: hillPeople.map((p, i) => ({ ...member(p, i ? 'MEMBER' : 'ORGANISER'), checkedIn: i < 2 })),
    extra: {
      description: 'Tea country, the Nine Arch Bridge and one slow train. We share a van and split the small things on the way.', vehicle: 'VAN', threadId: 501, checkedIn: true, passCode: 'demo.101',
      bookings: [
        { id: 61, code: 'DEMO-B1', kind: 'TRANSPORT', status: 'ACCEPTED', amount: 64000, expiresAt: null, vehicle: van, listing: null, from: day(-1), to: day(3), partner: sunil, breakdown: {}, cancelReason: null, partnerNote: null },
      ],
      myMoney: { share: 16000, fee: 800, due: 16800, credit: 16800, balance: 0 }, paymentStatus: hillPeople.map((p) => paid(p, 16000, 800)),
      history: [['Nimal checked in', -25], ['The trip has started', -32], ['Everyone has paid. The trip is confirmed.', -120], ['Sunil accepted the booking', -150]].map(([text, h]) => ({ event: 'DEMO', text, at: at(h) })),
    },
  }),
  [OPEN_TRIP]: makeTrip({
    code: OPEN_TRIP, title: 'South coast long weekend', status: 'OPEN', start: 21, seats: 4, stops: [stop('colombo', 0), stop('galle', 1), stop('mirissa', 2)], members: [member(ASHA, 'ORGANISER'), member(NIMAL)],
    extra: {
      startTime: '06:30', meetPlace: 'Makumbura bus station, gate 2',
      description: 'Galle Fort on foot, a swim at Jungle Beach and an early whale boat from Mirissa.', threadId: 502, waiting: 0, paymentStatus: [],
      requests: [
        { memberId: 205, waitPlace: null, friendOf: 'Nimal', message: 'Hi! I surf a little and I get up early. I can bring a speaker and a first aid kit.', expiresAt: at(50), threadId: null, person: THARUSHI, match: 92 },
        { memberId: 206, waitPlace: null, friendOf: null, message: 'Hello, is there still a seat?', expiresAt: at(66), threadId: null, person: DILAN, match: 54 },
      ],
      history: [{ event: 'DEMO', text: 'The trip is live on the Trip Board.', at: at(-48) }],
    },
  }),
  'DEMO-NORTH': makeTrip({
    code: 'DEMO-NORTH', title: 'Jaffna food and islands', status: 'OPEN', start: 34, seats: 6, organiser: THARUSHI, stops: [stop('colombo', 0), stop('anuradhapura', 1), stop('jaffna-fort', 3)], members: [member(THARUSHI, 'ORGANISER'), member(KAVYA)],
    extra: { description: 'Crab curry, old temples and a slow ferry. Everyone is welcome.', tags: ['Food', 'Culture'], likes: ['Food'], match: 88, matchWhy: { good: ['budget', 'pace'], talk: ['wake_time'] }, viewer: { role: 'VISITOR', memberStatus: null, requestExpiresAt: null, waitPlace: null } },
  }),
}

// A women-only trip that the visitor may look at
trips['DEMO-WOMEN'] = makeTrip({
  code: 'DEMO-WOMEN', title: 'Surf and yoga in Arugam Bay', status: 'OPEN', start: 48, seats: 6, organiser: KAVYA, stops: [stop('colombo', 0), stop('arugam', 4)], members: [member(KAVYA, 'ORGANISER'), member(THARUSHI)],
  extra: { description: 'Beginners are welcome. Mornings in the water, slow evenings.', genderRule: 'WOMEN', womenOnly: true, match: 90, matchWhy: { good: ['pace', 'wake_time'], talk: ['budget'] }, viewer: { role: 'VISITOR', memberStatus: null, requestExpiresAt: null, waitPlace: null } },
})
// A trip to another country: nobody sells a seat here, so there is no price and no driver
const far = (name, lat, lng, nights) => ({ name, lat, lng, nights, placeId: null, placeRef: null })
trips[JAPAN_TRIP] = makeTrip({
  code: JAPAN_TRIP, title: 'Japan: temples and night trains', status: 'CONFIRMED', start: 12, seats: 4, stops: [far('Tokyo', 35.6762, 139.6503, 2), far('Kyoto', 35.0116, 135.7681, 3), far('Osaka', 34.6937, 135.5023, 0)], members: hillPeople.map((p, i) => member(p, i ? 'MEMBER' : 'ORGANISER')),
  extra: { country: 'JP', price: null, startTime: '10:00', meetPlace: 'Narita airport, arrivals hall', threadId: 503, tags: ['Culture', 'Food'], description: 'Two days in Tokyo, three in Kyoto, and a last dinner in Osaka. Everyone buys their own flight and hotel; here we agree on the same ones.', history: [{ event: 'DEMO', text: 'The organiser confirmed the trip.', at: at(-70) }] },
})
let contact = { name: 'Malini Fernando', phone: null, relationship: 'Mother', email: 'm•••@example.lk', stopped: false }
let check = null
let roads = [
  { id: 1, kind: 'LANDSLIDE', lat: 6.9061, lng: 80.9128, place: 'B810 near Welimada', note: 'One lane is open. Go slowly.', at: at(-3), until: at(21), still: 2, mine: false, voted: null },
  { id: 2, kind: 'FLOOD', lat: 6.0535, lng: 80.2210, place: 'Galle, Wakwella Road', note: null, at: at(-9), until: at(15), still: 1, mine: false, voted: null },
]
// Saving together: only numbers
const goals = { [JAPAN_TRIP]: { amount: 350000, due: day(9), saved: { [ME]: 240000, 2: 350000, 3: 350000, 4: 100000 } } }
function goalOf(c) {
  const t = trip(c)
  const g = goals[c]
  return { open: ['OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED'].includes(t.status), lead: t.viewer.role === 'ORGANISER', goal: g ? { amount: g.amount, due: g.due } : null, mine: g?.saved[ME] ?? 0, people: g ? t.members.map((m) => ({ name: m.firstName, ready: (g.saved[m.id] ?? 0) >= g.amount, me: String(m.id) === ME })) : [] }
}
// Finished sample trips for the impact page
const FINISHED = [[285, 8, 'VAN'], [310, 6, 'VAN'], [190, 4, 'CAR'], [420, 14, 'MINIBUS'], [260, 7, 'VAN'], [150, 5, 'VAN'], [385, 9, 'VAN'], [230, 6, 'VAN'], [505, 16, 'MINIBUS'], [275, 8, 'VAN'], [340, 7, 'VAN'], [210, 4, 'CAR']].map(([km, people, vehicle]) => ({ km, people, vehicle }))
const LETTER = 'Asha Fernando is on a trip in Sri Lanka and promised to check in by 9:00 pm (Sri Lanka time). That has not happened.\n\nThis often means no signal or an empty battery. Please call Asha first.\n\nTrip: Hill country by the blue train\nVehicle: Toyota KDH, DEMO 1234, driver Sunil\n\nIf you cannot reach Asha and you are worried, call the police in Sri Lanka on 119, or an ambulance on 1990.'

const polls = {
  [LIVE_TRIP]: [{ id: 71, question: 'What do we do on the first morning in Ella?', closesAt: at(20), open: true, votes: 3, myVote: null, options: [{ text: 'Little Adam\'s Peak at sunrise', votes: 2 }, { text: 'Sleep late, then the Nine Arch Bridge', votes: 1 }, { text: 'A cooking class', votes: 0 }] }],
  [OPEN_TRIP]: [],
}
const items = { [LIVE_TRIP]: [{ id: 81, name: 'First aid kit', by: 'Kavya', mine: false, canRemove: false }, { id: 82, name: 'Speaker', by: null, mine: false, canRemove: true }], [OPEN_TRIP]: [] }
const spent = {
  [LIVE_TRIP]: [
    { id: 91, kind: 'EXPENSE', category: 'FOOD', title: 'Kottu in Kandy', amount: 5200, paidBy: '2', sharedWith: ['1', '2', '3', '4'], at: at(-20), canRemove: true },
    { id: 92, kind: 'EXPENSE', category: 'TICKETS', title: 'Temple of the Tooth', amount: 3000, paidBy: '1', sharedWith: ['1', '3', '4'], at: at(-24), canRemove: true },
    { id: 93, kind: 'EXPENSE', category: 'FOOD', title: 'Tea and cake at the factory', amount: 2400, paidBy: '3', sharedWith: ['1', '2', '3', '4'], at: at(-3), canRemove: true },
  ],
}
spent[JAPAN_TRIP] = [
  { id: 94, kind: 'EXPENSE', category: 'TICKETS', title: 'Train from Tokyo to Kyoto', amount: 112000, currency: 'JPY', paid: 56000, paidBy: '2', sharedWith: ['1', '2', '3', '4'], at: at(-30), canRemove: true },
  { id: 95, kind: 'EXPENSE', category: 'TICKETS', title: 'Tea ceremony in Kyoto', amount: 24000, currency: 'JPY', paid: 12000, paidBy: '1', sharedWith: ['1', '2', '3', '4'], at: at(-26), canRemove: true },
]
const photo = (id, place, d, caption, by) => ({ id, url: PLACE_BY_ID[place].photos[0].sm, w: 800, h: 600, day: d, caption, by, mine: by === 'Asha', inStory: true, keptOut: false, canRemove: true })
let album = { open: true, canShare: false, days: 5, left: 0, story: null, photos: [photo(1, 'kandy', 1, 'The lake at six in the morning', 'Asha'), photo(2, 'temple-of-the-tooth', 1, 'Before the evening drums', 'Nimal'), photo(3, 'nuwara', 2, 'Cold enough for two jumpers', 'Kavya')] }
const say = (id, threadId, p, content, h) => ({ id, threadId, senderId: p?.id ?? null, senderName: p?.firstName ?? null, kind: p ? 'TEXT' : 'SYSTEM', content, hiddenContact: false, ownHasContact: null, photos: [], lat: null, lng: null, createdAt: at(h) })
const chats = {
  501: [say(1, 501, null, 'The trip has started. Have a good one!', -32), say(2, 501, NIMAL, 'I am at Fort station, near the big clock.', -31), say(3, 501, KAVYA, 'Two minutes away. Bringing malu paan for everyone', -30.9), say(4, 501, ASHA, 'The van is here. White, hazard lights on.', -30.8), say(8, 501, KAVYA, 'நான் எல்லோருக்கும் தேநீர் வாங்குகிறேன்', -3), say(5, 501, ISHAN, 'I went ahead on the train. See you all in Ella! Look for me on the live map.', -2)],
  503: [say(9, 503, NIMAL, 'I have our train seats. Window side, so we can see Mount Fuji.', -30), say(10, 503, ISHAN, 'I fly from Singapore and wait for you at arrivals.', -28)],
  502: [say(6, 502, null, 'Nimal joined the trip.', -40), say(7, 502, NIMAL, 'Can we leave before the Friday traffic?', -39)],
}
let notes = [
  { id: 1, type: 'JOIN_REQUEST', title: 'Tharushi wants to join South coast long weekend', body: 'Answer within 72 hours.', link: `/trips/${OPEN_TRIP}#requests`, read: false, createdAt: at(-4) },
  { id: 2, type: 'POLL', title: 'Vote: What do we do on the first morning in Ella?', body: 'Hill country by the blue train', link: `/trips/${LIVE_TRIP}#polls`, read: true, createdAt: at(-6) },
]
const payments = [{ id: 1, orderId: 'DEMO-P1', trip: trips[LIVE_TRIP].title, tripCode: LIVE_TRIP, purpose: 'SHARE', channel: 'PAYHERE', amount: 16800, status: 'PAID', paidAt: at(-121), refunded: 0, receipt: null }]
let next = 1000

function trip(c) {
  return trips[c] ?? sorry('This trip is not in the demo.')
}
const changed = (t) => emitDemo('trip', { code: t.code })
function notify(type, title, link, body = '') {
  const n = { id: ++next, type, title, body, link, read: false, createdAt: at(0) }
  notes = [n, ...notes]
  emitDemo('notification', n)
}
function log(t, text) {
  t.history = [{ event: 'DEMO', text, at: at(0) }, ...t.history]
}
function message(threadId, p, content) {
  const m = say(++next, Number(threadId), p, content, 0)
  chats[threadId] = [...(chats[threadId] ?? []), m]
  emitDemo('message', m)
  return m
}

function book(c) {
  const list = spent[c] ?? []
  const t = trip(c)
  const balance = Object.fromEntries(t.members.map((m) => [String(m.id), 0]))
  for (const x of list) {
    balance[x.paidBy] += x.amount
    for (const id of x.sharedWith) balance[id] -= x.amount / x.sharedWith.length
  }
  const round = (n) => Math.round(n * 100) / 100
  const people = t.members.map((m) => ({ id: String(m.id), name: m.firstName, here: true, balance: round(balance[m.id]) }))
  const owe = people.filter((p) => p.balance < 0).map((p) => ({ ...p, left: -p.balance })).sort((a, b) => b.left - a.left)
  const get = people.filter((p) => p.balance > 0).map((p) => ({ ...p, left: p.balance })).sort((a, b) => b.left - a.left)
  const settle = []
  for (let i = 0, j = 0; i < owe.length && j < get.length;) {
    const amount = round(Math.min(owe[i].left, get[j].left))
    if (amount > 0) settle.push({ from: owe[i].id, to: get[j].id, amount })
    owe[i].left -= amount
    get[j].left -= amount
    if (owe[i].left < 0.01) i++
    if (get[j].left < 0.01) j++
  }
  return { open: ['CONFIRMED', 'ONGOING', 'COMPLETED'].includes(t.status), me: ME, people, total: round(list.filter((x) => x.kind === 'EXPENSE').reduce((n, x) => n + x.amount, 0)), settle, expenses: [...list].reverse() }
}

// ---------- The live map: the van on its way to Ella, and Ishan who took the train ----------
const ROAD = [[6.9497, 80.7891], [6.9265, 80.8215], [6.9052, 80.8565], [6.9061, 80.9128], [6.8672, 80.9349], [6.8324, 80.9856], [6.8447, 81.0172], [6.8667, 81.0466]]
function onRoad(f) {
  const x = Math.min(0.999, Math.max(0, f)) * (ROAD.length - 1)
  const i = Math.floor(x)
  return { lat: ROAD[i][0] + (ROAD[i + 1][0] - ROAD[i][0]) * (x - i), lng: ROAD[i][1] + (ROAD[i + 1][1] - ROAD[i][1]) * (x - i) }
}
const began = Date.now()
let sharing = false
function livePeople() {
  const f = (0.3 + (Date.now() - began) / 300000) % 1 // five minutes for the whole road
  const van = { id: 21, firstName: 'Sunil', driver: true }
  const list = [[NIMAL, onRoad(f)], [KAVYA, onRoad(f - 0.2)], [ISHAN, { lat: 6.8756, lng: 81.0462 }], [van, onRoad(f + 0.14)]]
  if (sharing) list.unshift([ASHA, onRoad(f - 0.1)])
  return list.map(([p, where]) => ({ id: String(p.id), name: p.firstName, ...where, accuracy: 12, at: at(0), ...(p.driver && { driver: true }) }))
}
let moving = null
const move = () => { moving ??= setInterval(() => livePeople().forEach((p) => emitDemo('live', { code: LIVE_TRIP, person: p })), 2500) }

// ---------- From "locked" to "confirmed" ----------
const drivers = [
  { vehicleId: 31, name: 'Toyota KDH', year: 2018, type: 'Van', seats: 9, ac: true, base: 'Colombo', price: 52000, photo: null, driver: { id: 21, firstName: 'Sunil', rating: 4.9, reviews: 41, photo: null } },
  { vehicleId: 32, name: 'Honda Vezel', year: 2019, type: 'Car', seats: 4, ac: true, base: 'Galle', price: 44500, photo: null, driver: { id: 22, firstName: 'Chamari', rating: 4.8, reviews: 26, photo: null } },
].map((v) => ({ ...v, breakdown: [{ label: 'Distance and days', amount: v.price - 4000 }, { label: 'Driver meals and room', amount: 4000 }, { label: 'Total', amount: v.price, bold: true }] }))
function askToPay(t) {
  const total = t.bookings.filter((b) => b.status === 'ACCEPTED').reduce((n, b) => n + b.amount, 0)
  const share = Math.round(total / t.members.length)
  const fee = Math.round(share * 0.05)
  t.status = 'PAYMENT_DUE'
  t.paymentDueAt = at(48)
  t.myMoney = { share, fee, due: share + fee, credit: 0, balance: share + fee }
  t.paymentStatus = t.members.map((m) => ({ name: m.firstName, due: share + fee, credit: 0, balance: share + fee }))
  log(t, 'The organiser asked everyone to pay.')
  t.members.slice(1).forEach((m, i) => later(2500 * (i + 1), () => {
    t.paymentStatus[i + 1] = paid(m, share, fee)
    log(t, `${m.firstName} paid`)
    notify('PAYMENT', `${m.firstName} paid their share`, `/trips/${t.code}`)
    confirmIfPaid(t)
    changed(t)
  }))
}
function confirmIfPaid(t) {
  if (t.status !== 'PAYMENT_DUE' || t.paymentStatus.some((p) => p.balance > 0)) return
  t.status = 'CONFIRMED'
  log(t, 'Everyone has paid. The trip is confirmed.')
  notify('CONFIRMED', `${t.title} is confirmed`, `/trips/${t.code}`)
}

const board = () => Object.values(trips).filter((t) => t.status === 'OPEN')
const mine = () => Object.values(trips).filter((t) => t.viewer.role !== 'VISITOR' || t.viewer.memberStatus)
function rowOf(t) {
  const waiting = t.requests.filter((x) => x.person.verified)[0]
  const step = waiting ? { text: `${waiting.person.firstName} wants to join ${t.title}`, link: `/trips/${t.code}#requests`, dueAt: waiting.expiresAt, urgent: true } : t.status === 'PAYMENT_DUE' && t.myMoney.balance > 0 ? { text: `Pay your share for ${t.title}`, link: `/trips/${t.code}#pay`, dueAt: t.paymentDueAt, urgent: true } : null
  return { code: t.code, title: t.title, status: t.status, startDate: t.startDate, endDate: t.endDate, seats: t.seats, members: t.members.length, role: t.viewer.role, memberStatus: t.viewer.memberStatus, route: t.stops.map((s) => s.name), cover: t.cover, next: step }
}
// A scanned code in the demo: the next person who is missing
function tickOff(t, id) {
  const m = id ? t.members.find((x) => String(x.memberId) === id) : t.members.find((x) => !x.checkedIn) ?? t.members[0]
  const already = Boolean(m.checkedIn)
  m.checkedIn = true
  return { name: m.firstName, already, here: t.members.filter((x) => x.checkedIn).length, of: t.members.length }
}
const threadOf = (t) => ({ id: t.threadId, type: 'TRIP', title: t.title, subtitle: 'Group chat', link: `/trips/${t.code}`, tripCode: t.code, unread: 0, unmasked: ['CONFIRMED', 'ONGOING'].includes(t.status), last: chats[t.threadId]?.at(-1) ?? null })
const REPLIES = ['Sounds good to me!', 'Yes, let us do that.', 'I am in. What time?', 'Nice. I will tell the others.']

// [method, path, answer]. :x matches one part of the path.
let seats = { 1: 1, 2: 2, 3: 5 }
let frontAsks = [3]
const seatsView = (c) => (c !== LIVE_TRIP ? { open: false } : { open: true, me: '1', cars: [{ id: '61', name: 'Toyota KDH', seats: 9, taken: GROUP.filter(([id]) => seats[id]).map(([id, name]) => ({ seat: seats[id], id: String(id), name })) }], asks: GROUP.filter(([id]) => frontAsks.includes(id) && seats[id] !== 1).map(([id, name]) => ({ id: String(id), name })), without: GROUP.filter(([id]) => !seats[id]).map(([, name]) => name) })
let gather = null
const GROUP = [[1, 'Asha'], [2, 'Nimal'], [3, 'Kavya'], [4, 'Ishan']]
const gatherView = (c) => (c !== LIVE_TRIP ? { gather: null, canSet: false } : { canSet: true, gather: gather && { ...gather, mine: gather.here.includes(1), people: GROUP.map(([id, name]) => ({ id: String(id), name, here: gather.here.includes(id) })) } })
let meal = null
function mealsView() {
  const list = [{ name: 'Asha', diets: meal?.diets ?? null, note: meal?.note || null }, { name: 'Nimal', diets: ['ANYTHING'], note: null }, { name: 'Kavya', diets: ['VEGETARIAN'], note: 'No nuts' }, { name: 'Ishan', diets: ['NO_BEEF', 'NOT_SPICY'], note: null }]
  const count = {}
  for (const x of list) for (const k of x.diets ?? []) count[k] = (count[k] ?? 0) + 1
  return { open: true, people: 4, answered: list.filter((x) => x.diets).length, lead: true, mine: meal, counts: Object.entries(count), list }
}
// A closed group, trips that go every week, and WhatsApp
let office = { code: 'DEMO-OFFICE', kind: 'COMPANY', name: 'Blue Lanka office', lead: true, joinKey: 'demo-link', people: [[ASHA, true], [NIMAL], [KAVYA], [ISHAN]].map(([p, lead]) => ({ id: p.id, name: p.firstName, photo: null, verified: true, lead: Boolean(lead), me: p.id === ASHA.id })) }
const theOffice = () => office ?? sorry('This group was only in the demo.')
let fans = []
const weekly = (x) => ({ km: 216, price: 8860, startTime: '06:00', womenOnly: false, mine: false, every: 'WEEK', ...x, fan: fans.includes(x.id) })
const friday = (n) => { const d = new Date(`${day(0)}T12:00:00Z`); return day(((5 - d.getUTCDay() + 7) % 7 || 7) + 7 * n) }
const GROUP_ROUTES = [
  ['GET', '/circles', () => ({ circles: office ? [{ code: office.code, kind: office.kind, name: office.name, lead: true, people: office.people.length }] : [] })],
  ['POST', '/circles', (_p, b) => { office = { ...b, code: 'DEMO-OFFICE', lead: true, joinKey: 'demo-link', people: [{ id: 1, name: 'Asha', photo: null, verified: true, lead: true, me: true }] }; return office }],
  ['GET', '/circles/join/:k', () => ({ ...theOffice(), people: theOffice().people.length })],
  ['GET', '/circles/:c', () => theOffice()],
  ['PUT', '/circles/:c', (_p, b) => Object.assign(theOffice(), b)],
  ['POST', '/circles/:c/new-link', () => Object.assign(theOffice(), { joinKey: `demo-link-${++next}` })],
  ['DELETE', '/circles/:c/people/:i', (p) => { office.people = office.people.filter((x) => String(x.id) !== code(p, 4)); return Object.assign(office, { joinKey: `demo-link-${++next}` }) }],
  ['POST', '/circles/:c/leave', () => { office = null; return { ok: true } }],
  ['DELETE', '/circles/:c', () => { office = null; return { ok: true } }],
  ['GET', '/regular', () => ({
    trips: [weekly({ id: 1, title: 'Ella on the blue train', stops: [stop('colombo', 0), stop('kandy', 1), stop('ella', 2)], organiser: NIMAL, dates: [{ code: 'DEMO-NORTH', date: friday(1), seatsLeft: 1 }, { code: OPEN_TRIP, date: friday(2), seatsLeft: 3 }], later: [friday(4), friday(5)] }),
      weekly({ id: 2, title: 'Surf weekend in Hiriketiya', every: 'TWO_WEEKS', km: 190, price: 6400, startTime: '05:30', stops: [stop('colombo', 0), stop('mirissa', 1), stop('hiriketiya', 1)], organiser: KAVYA, dates: [{ code: 'DEMO-WOMEN', date: friday(2), seatsLeft: 2 }], later: [friday(4)] })],
    vans: [{ id: 'v1', from: 'Colombo', to: 'Jaffna', time: '05:00', price: 31000, seats: 9, type: 'Van', driver: { id: 21, firstName: 'Sunil' }, dates: [friday(1), friday(2), friday(3)] }],
  })],
  ['POST', '/regular/:i/follow', (p) => { fans.push(Number(code(p))); return { fan: true } }],
  ['DELETE', '/regular/:i/follow', (p) => { fans = fans.filter((x) => x !== Number(code(p))); return { fan: false } }],
  ['GET', '/trips/:c/reach', (p) => { const t = trip(code(p)); return { open: Boolean(t.startTime && t.meetPlace), lead: t.viewer.role === 'ORGANISER', mine: false, people: t.members.filter((m) => m.id !== ASHA.id).map((m) => { const u = (t.pickups ?? []).find((x) => x.who === m.firstName && x.status === 'YES'); return { id: m.memberId, name: m.firstName, phone: null, pickup: u ? { name: u.name, at: u.at, lat: u.lat, lng: u.lng } : null } }) } }],
]
const ROUTES = [
  ['GET', '/config', () => config],
  ['GET', '/auth/me', () => ({ user: DEMO_USER })],
  ['GET', '/me', () => ({ user: DEMO_USER, profile: { photo: null, bio: 'Teacher from Colombo. Early trains and late dinners.', languages: ['Sinhala', 'English'], rating: 4.8, reviews: 6, tripsCompleted: 6, badges: ['Trusted organiser'] }, preferences: { budget: 'MID', pace: 'BALANCED', food: 'ANYTHING', smoking: 'NO', drinking: 'SOMETIMES', wake_time: 'EARLY' }, emergencyContact: null, verifications: [], mustAccept: [] })],
  ['GET', '/me/trips', () => ({ trips: mine().map(rowOf) })],
  ['GET', '/me/notifications', () => ({ unread: notes.filter((n) => !n.read).length, items: notes })],
  ['POST', '/me/notifications/read', () => { notes = notes.map((n) => ({ ...n, read: true })); return { ok: true } }],
  ['GET', '/me/payments', () => ({ payments, refunds: [] })],
  ['GET', '/me/invite', () => ({ code: 'DEMO', link: `${window.location.origin}/signup`, joined: 2 })],
  ['GET', '/support/tickets', () => ({ tickets: [] })],
  ['GET', '/trips', (_p, _b, q) => ({ trips: board().filter((t) => !q.circle || t.circle?.code === q.circle) })],
  ...GROUP_ROUTES,
  ['GET', '/threads', () => ({ threads: mine().filter((t) => t.threadId).map(threadOf), unread: 0 })],
  ['GET', '/threads/:id/messages', (p) => { const t = Object.values(trips).find((x) => String(x.threadId) === code(p)) ?? sorry(); return { thread: threadOf(t), people: t.members.map((m) => ({ id: m.id, firstName: m.firstName, phone: null })), messages: chats[t.threadId] ?? [] } }],
  ['POST', '/threads/:id/messages', (p, b) => {
    const id = code(p)
    if (b.photos) sorry()
    const m = say(++next, Number(id), ASHA, b.content, 0)
    Object.assign(m, b.lat != null && { kind: 'LOCATION', lat: b.lat, lng: b.lng })
    chats[id] = [...(chats[id] ?? []), m]
    later(2200, () => message(id, [NIMAL, KAVYA][next % 2], REPLIES[next % REPLIES.length]))
    return { message: m, contactHidden: false }
  }],
  ['GET', '/trips/:c', (p) => ({ trip: trip(code(p)) })],
  ['GET', '/trips/:c/polls', (p) => ({ polls: polls[code(p)] ?? [] })],
  ['POST', '/trips/:c/polls', (p, b) => {
    const c = code(p)
    const poll = { id: ++next, question: b.question, closesAt: at(b.hours ?? 24), open: true, votes: 0, myVote: null, options: b.options.map((text) => ({ text, votes: 0 })) }
    polls[c] = [poll, ...(polls[c] ?? [])]
    trip(c).members.slice(1).forEach((m, i) => later(2500 * (i + 1), () => { poll.options[i % poll.options.length].votes++; poll.votes++; notify('POLL', `${m.firstName} voted`, `/trips/${c}#polls`) }))
    return { polls: polls[c] }
  }],
  ['POST', '/polls/:id/vote', (p, b) => {
    const list = Object.values(polls).find((l) => l.some((x) => String(x.id) === code(p)))
    const poll = list.find((x) => String(x.id) === code(p))
    if (poll.myVote == null) poll.votes++
    else poll.options[poll.myVote].votes--
    poll.options[b.option].votes++
    poll.myVote = b.option
    return { polls: list }
  }],
  ['POST', '/polls/:id/close', (p) => { const list = Object.values(polls).find((l) => l.some((x) => String(x.id) === code(p))); list.find((x) => String(x.id) === code(p)).open = false; return { polls: list } }],
  ['GET', '/trips/:c/expenses', (p) => book(code(p))],
  ['POST', '/trips/:c/expenses', async (p, b) => {
    const c = code(p)
    const other = b.currency && b.currency !== 'LKR'
    // Today's real rate; the amount itself stays in this tab
    const rate = other && !b.rupees ? Number((await api('/rates').catch(() => null))?.rates?.[b.currency]) : 1
    if (!rate) sorry('There is no exchange rate today. Write the rupees too.')
    spent[c] = [...(spent[c] ?? []), { id: ++next, kind: 'EXPENSE', category: b.category, title: b.title, amount: Math.round((b.rupees ?? b.amount / rate) * 100) / 100, ...(other && { currency: b.currency, paid: Number(b.amount) }), paidBy: b.paidBy, sharedWith: b.sharedWith, at: at(0), canRemove: true }]
    return book(c)
  }],
  ['POST', '/trips/:c/paybacks', (p, b) => { const c = code(p); spent[c] = [...spent[c], { id: ++next, kind: 'PAYBACK', category: 'OTHER', title: '', amount: b.amount, paidBy: b.from, sharedWith: [ME], at: at(0), canRemove: true }]; return book(c) }],
  ['DELETE', '/expenses/:id', (p) => { const c = Object.keys(spent).find((k) => spent[k].some((x) => String(x.id) === code(p))); spent[c] = spent[c].filter((x) => String(x.id) !== code(p)); return book(c) }],
  ['GET', '/trips/:c/goal', (p) => goalOf(code(p))],
  ['PUT', '/trips/:c/goal', (p, b) => { const c = code(p); goals[c] = { saved: {}, ...goals[c], amount: b.amount, due: b.due }; return goalOf(c) }],
  ['PUT', '/trips/:c/goal/mine', (p, b) => { goals[code(p)].saved[ME] = b.amount; return goalOf(code(p)) }],
  ['DELETE', '/trips/:c/goal', (p) => { delete goals[code(p)]; return goalOf(code(p)) }],
  ['GET', '/trips/:c/items', (p) => ({ items: items[code(p)] ?? [] })],
  ['POST', '/trips/:c/items', (p, b) => { const c = code(p); items[c] = [...(items[c] ?? []), ...b.names.map((name) => ({ id: ++next, name, by: null, mine: false, canRemove: true }))]; return { items: items[c] } }],
  ['POST', '/items/:id/bring', (p) => { const c = Object.keys(items).find((k) => items[k].some((x) => String(x.id) === code(p))); items[c] = items[c].map((x) => (String(x.id) !== code(p) ? x : x.mine ? { ...x, by: null, mine: false } : { ...x, by: 'Asha', mine: true })); return { items: items[c] } }],
  ['DELETE', '/items/:id', (p) => { const c = Object.keys(items).find((k) => items[k].some((x) => String(x.id) === code(p))); items[c] = items[c].filter((x) => String(x.id) !== code(p)); return { items: items[c] } }],
  ['PUT', '/trips/:c/day-plan', (p, b) => { trip(code(p)).dayPlan = b; return { dayPlan: b } }],
  ['GET', '/trips/:c/photos', (p) => (code(p) === LIVE_TRIP ? album : sorry())],
  ['POST', '/trip-photos/:id/keep-out', (p, b) => { album = { ...album, photos: album.photos.map((x) => (String(x.id) === code(p) ? { ...x, keptOut: b.out, inStory: !b.out } : x)) }; return album }],
  ['DELETE', '/trip-photos/:id', (p) => { album = { ...album, photos: album.photos.filter((x) => String(x.id) !== code(p)) }; return album }],
  ['GET', '/trips/:c/guide-offers', () => ({ offers: [] })],
  ['GET', '/trips/:c/offers', () => ({ offers: [] })],
  ['GET', '/trips/:c/services', (p) => { const t = trip(code(p)); return { people: t.members.length, startDate: t.startDate, endDate: t.endDate, stops: [] } }],
  ['GET', '/trips/:c/partners', () => ({ vehicles: drivers, summary: [{ type: 'Van', average: 54000, lowest: 52000 }, { type: 'Car', average: 46000, lowest: 44500 }] })],
  ['POST', '/trips/:c/members/:m/approve', (p) => {
    const t = trip(code(p))
    const r = t.requests.find((x) => String(x.memberId) === code(p, 4))
    t.requests = t.requests.filter((x) => x !== r)
    t.members = [...t.members, member(r.person)]
    t.seatsLeft = t.seats - t.members.length
    if (!t.seatsLeft) t.status = 'FULL'
    log(t, `${r.person.firstName} joined the trip.`)
    later(1800, () => message(t.threadId, r.person, 'Thank you for having me! I will bring snacks for the road.'))
    return { ok: true }
  }],
  ['POST', '/trips/:c/members/:m/reject', (p) => { const t = trip(code(p)); t.requests = t.requests.filter((x) => String(x.memberId) !== code(p, 4)); return { ok: true } }],
  ['POST', '/trips/:c/lock', (p) => { const t = trip(code(p)); t.status = 'BOOKING'; t.requests = []; log(t, `The group is locked with ${t.members.length} people.`); return { ok: true } }],
  ['POST', '/trips/:c/bookings', (p, b) => {
    const t = trip(code(p))
    const v = drivers.find((x) => x.vehicleId === b.vehicleId)
    const made = { id: ++next, code: `DEMO-B${next}`, kind: 'TRANSPORT', status: 'REQUESTED', amount: v.price, expiresAt: at(24), vehicle: { id: v.vehicleId, name: v.name, type: v.type, seats: v.seats, plate: null }, listing: null, from: t.startDate, to: t.endDate, partner: { id: v.driver.id, firstName: v.driver.firstName, phone: null }, breakdown: {}, cancelReason: null, partnerNote: null }
    t.bookings = [...t.bookings, made]
    later(3500, () => {
      if (!t.bookings.includes(made)) return
      made.status = 'ACCEPTED'
      log(t, `${v.driver.firstName} accepted the booking`)
      notify('BOOKING', `${v.driver.firstName} accepted your booking`, `/trips/${t.code}#booking`)
      changed(t)
    })
    return { ok: true }
  }],
  ['POST', '/bookings/:id/cancel-request', (p) => { for (const t of Object.values(trips)) t.bookings = t.bookings.filter((b) => String(b.id) !== code(p)); return { ok: true } }],
  ['POST', '/trips/:c/request-payment', (p) => { askToPay(trip(code(p))); return { ok: true } }],
  ['POST', '/trips/:c/payments', (p, b) => {
    if (b.channel !== 'PAYHERE') sorry('The demo shows the card payment. No real money is used.')
    const t = trip(code(p))
    const x = { id: ++next, orderId: `DEMO-P${next}`, trip: t.title, tripTitle: t.title, tripCode: t.code, purpose: 'SHARE', channel: 'PAYHERE', amount: t.myMoney.balance, status: 'PENDING', paidAt: null, refunded: 0, receipt: null }
    payments.unshift(x)
    return { payment: x, checkout: { simulate: true, fields: { order_id: x.orderId } } }
  }],
  ['GET', '/payments/:id', (p) => ({ payment: payments.find((x) => x.orderId === code(p)) ?? sorry() })],
  ['POST', '/payments/:id/simulate', (p, b) => {
    const x = payments.find((y) => y.orderId === code(p))
    const t = trip(x.tripCode)
    x.status = b.outcome === 'SUCCESS' ? 'PAID' : b.outcome === 'FAIL' ? 'FAILED' : 'CANCELLED'
    if (x.status === 'PAID') {
      x.paidAt = at(0)
      t.myMoney = { ...t.myMoney, credit: t.myMoney.due, balance: 0 }
      t.paymentStatus[0] = paid(ASHA, t.myMoney.share, t.myMoney.fee)
      confirmIfPaid(t)
    }
    return { ok: true }
  }],
  ['POST', '/trips/:c/join-requests', (p, b) => {
    const t = trip(code(p))
    t.viewer = { ...t.viewer, memberStatus: 'REQUESTED', requestExpiresAt: at(72) }
    later(5000, () => {
      if (t.viewer.memberStatus !== 'REQUESTED') return
      t.viewer = { role: 'MEMBER', memberStatus: 'APPROVED', requestExpiresAt: null, waitPlace: null }
      t.members = [...t.members, member(ASHA)]
      t.seatsLeft--
      t.threadId = 503
      chats[503] = [say(++next, 503, null, 'Asha joined the trip.', 0), say(++next, 503, THARUSHI, `Welcome Asha! You wrote "${b.message.slice(0, 60)}". Happy to have you.`, 0)]
      notify('APPROVED', `${t.organiser.firstName} accepted you for ${t.title}`, `/trips/${t.code}`)
      changed(t)
    })
    return { ok: true }
  }],
  ['POST', '/trips/:c/leave', (p) => {
    const t = trip(code(p))
    t.members = t.members.filter((m) => m.id !== ASHA.id)
    t.seatsLeft = t.seats - t.members.length
    t.viewer = { role: 'VISITOR', memberStatus: null, requestExpiresAt: null, waitPlace: null }
    t.threadId = null
    return { ok: true }
  }],
  ['POST', '/trips/:c/checkin', (p) => { trip(code(p)).checkedIn = true; return { ok: true } }],
  ['POST', '/trips/:c/checkin/scan', (p) => tickOff(trip(code(p)))],
  ['POST', '/trips/:c/members/:m/checkin', (p) => tickOff(trip(code(p)), code(p, 4))],
  ['GET', '/trips/:c/safety', (p) => ({ open: code(p) === LIVE_TRIP, ready: true, grace: 30, sample: LETTER, contact, check })],
  ['POST', '/trips/:c/safety', (_p, b) => { check = { dueAt: at(b.minutes / 60), alertAt: at(b.minutes / 60 + 0.5), note: b.note || null, contact: contact.name, alerted: false }; return { ok: true } }],
  ['POST', '/trips/:c/safety/extend', () => { const more = (t) => new Date(new Date(t).getTime() + 36e5).toISOString(); check = { ...check, dueAt: more(check.dueAt), alertAt: more(check.alertAt) }; return { ok: true } }],
  ['POST', '/trips/:c/safety/safe', () => { check = null; return { ok: true } }],
  ['PUT', '/me/emergency-contact', (_p, b) => { contact = { ...b, email: b.email.replace(/^(.).*(@.*)$/, '$1•••$2'), stopped: false }; return { ok: true } }],
  ['PUT', '/trips/:c/meeting', (p, b) => { Object.assign(trip(code(p)), { startTime: b.time, meetPlace: b.place }); return { ok: true } }],
  ['GET', '/trips/:c/lost', () => ({ open: false, items: [] })],
  ['GET', '/trips/:c/summary', (p) => {
    const t = trip(code(p))
    return { code: t.code, title: t.title, startDate: t.startDate, endDate: t.endDate, days: 5, km: t.km, vehicle: 'VAN', checkedIn: true, stops: t.stops, people: t.members.map((m) => m.firstName), money: { yaluwo: 16800, shared: { FOOD: 1900, TICKETS: 1000 }, groupShared: 10600 }, photos: [...album.photos, photo(4, 'nine-arch', 3, 'The train came at ten past nine', 'Ishan'), photo(5, 'ella-rock', 4, 'All four of us at the top', 'Asha')] }
  }],
  ['GET', '/trips/:c/seats', (p) => seatsView(code(p))],
  ['PUT', '/trips/:c/seats', (p, b) => { seats = { ...seats, 1: b.seat }; return seatsView(code(p)) }],
  ['DELETE', '/trips/:c/seats', (p) => { delete seats[1]; return seatsView(code(p)) }],
  ['POST', '/trips/:c/seats/front', (p, b) => { frontAsks = b.ask ? [...frontAsks, 1] : frontAsks.filter((x) => x !== 1); return seatsView(code(p)) }],
  ['POST', '/trips/:c/seats/give', (p, b) => { [seats[1], seats[b.to]] = [seats[b.to], 1]; seats[b.to] = 1; frontAsks = frontAsks.filter((x) => x !== Number(b.to)); return seatsView(code(p)) }],
  ['GET', '/trips/:c/gather', (p) => gatherView(code(p))],
  ['POST', '/trips/:c/gather', (p, b) => {
    gather = { id: ++next, place: b.place, at: new Date(b.at).toISOString(), here: [1] }
    later(4000, () => { if (gather) { gather.here.push(2); emitDemo('gather', { code: code(p) }) } })
    later(8000, () => { if (gather) { gather.here.push(3); emitDemo('gather', { code: code(p) }); notify('GATHER', 'Not back yet: Ishan', `/trips/${code(p)}#gather`) } })
    return gatherView(code(p))
  }],
  ['POST', '/gathers/:id/here', (_p, b) => { gather.here = b.here ? [...new Set([...gather.here, 1])] : gather.here.filter((x) => x !== 1); return gatherView(LIVE_TRIP) }],
  ['POST', '/gathers/:id/later', () => { gather.at = new Date(new Date(gather.at).getTime() + 600000).toISOString(); return gatherView(LIVE_TRIP) }],
  ['DELETE', '/gathers/:id', () => { gather = null; return gatherView(LIVE_TRIP) }],
  ['GET', '/trips/:c/meals', () => mealsView()],
  ['PUT', '/trips/:c/meals', (_p, b) => { meal = { diets: b.diets, note: b.note }; return mealsView() }],
  ['DELETE', '/trips/:c/meals', () => { meal = null; return mealsView() }],
  ['GET', '/trips/:c/rooms', () => ({ open: true, mine: { room: 1, inside: true }, without: ['Ishan'], rooms: [{ id: 1, beds: 2, people: [{ id: '1', name: 'Asha' }], asking: [{ id: '3', name: 'Kavya', iSaidYes: false, yes: 0, of: 1 }] }, { id: 2, beds: 2, people: [{ id: '2', name: 'Nimal' }], asking: [] }] })],
  ['PUT', '/me/interests', () => ({ ok: true })],
  ['GET', '/me/stamps', () => ({ trips: [
    { code: 'DEMO-HILLS', title: 'South coast weekend', date: '2026-08-14', stops: [stop('colombo', 0), stop('galle', 1), stop('mirissa', 1)] },
    { code: 'DEMO-HILLS', title: 'Ancient cities', date: '2026-10-02', stops: [stop('sigiriya', 1), stop('polonnaruwa', 1), stop('kandy', 1)] },
    { code: 'DEMO-HILLS', title: 'Tea country', date: '2026-11-20', stops: [stop('nuwara', 1), stop('ella', 2)] },
  ] })],
  ['GET', '/me/first-steps', () => ({ email: true, id: 'DONE', trip: true, friend: true })],
  ['GET', '/me/campus', () => ({ mine: null, campuses: [] })],
  ['GET', '/trips/:c/repeat', () => ({ repeat: null })],
  ['GET', '/me/follows', () => ({ following: [], followers: [] })],
  ['GET', '/people/:id/follow', () => ({ on: false, may: false })],
  ['GET', '/van-deals', () => ({ deals: [] })],
  ['GET', '/me/alerts', () => ({ alerts: [] })],
  ['GET', '/road-reports', () => ({ reports: roads })],
  ['POST', '/road-reports', (_p, b) => { roads = [{ id: ++next, ...b, note: b.note ?? null, at: at(0), until: at(24), still: 0, mine: true, voted: null }, ...roads]; return { reports: roads } }],
  ['POST', '/road-reports/:id/vote', (p, b) => { roads = roads.flatMap((x) => (String(x.id) !== code(p) ? [x] : x.mine ? [] : [{ ...x, voted: b.still, still: x.still + (b.still ? 1 : 0) }])); return { reports: roads } }],
  ['GET', '/impact', () => ({ trips: FINISHED, verified: 131 })],
  ['POST', '/trips/:c/arrived', (p) => { const t = trip(code(p)); t.arrivedTonight = true; log(t, 'Asha arrived safely'); return { arrived: true, night: day(0) } }],
  ['POST', '/trips/:c/sos', () => sorry('This is the demo: nobody was told. In real danger call Police 119 or ambulance 1990.')],
  ['POST', '/trips/:c/share', (p) => { trip(code(p)).familyLink = true; return { link: `${window.location.origin}/follow/demo` } }],
  ['DELETE', '/trips/:c/share', (p) => { trip(code(p)).familyLink = false; return { ok: true } }],
  ['GET', '/follow/:t', () => { const t = trips[LIVE_TRIP]; return { person: 'Asha', checkedInAt: at(-31), title: t.title, status: t.status, startDate: t.startDate, endDate: t.endDate, dayPlan: t.dayPlan, stops: t.stops, legs: t.legs, vehicle: { name: van.name, type: van.type, plate: van.plate, driver: 'Sunil' }, arrived: [{ night: day(-1), at: at(-14) }] } }],
  ['GET', '/trips/:c/live', (p) => { if (code(p) !== LIVE_TRIP) return { open: false, me: ME, driver: false, people: [] }; move(); return { open: true, me: ME, driver: false, people: livePeople() } }],
  ['POST', '/trips/:c/live', () => { sharing = true; return { ok: true } }],
  ['DELETE', '/trips/:c/live', () => { sharing = false; emitDemo('live', { code: LIVE_TRIP, gone: ME }); return { ok: true } }],
  ['POST', '/trips', (_p, b) => { const c = `DEMO-${++next}`; saveTrip(c, b, 'DRAFT'); return { code: c } }],
  ['PUT', '/trips/:c', (p, b) => { saveTrip(code(p), b, trip(code(p)).status); return { ok: true } }],
  ['POST', '/trips/:c/submit', (p) => {
    const t = trip(code(p))
    t.status = 'OPEN'
    log(t, 'The trip is live on the Trip Board.')
    later(6000, () => {
      if (t.status !== 'OPEN' || t.requests.length || t.members.length >= t.seats) return
      t.requests = [{ memberId: 205, waitPlace: null, friendOf: null, message: 'This is just the trip I was looking for. May I come along?', expiresAt: at(72), threadId: null, person: THARUSHI, match: 90 }]
      notify('JOIN_REQUEST', `Tharushi wants to join ${t.title}`, `/trips/${t.code}#requests`)
      changed(t)
    })
    return { status: 'OPEN' }
  }],
]
function saveTrip(c, b, status) {
  const old = trips[c]
  const start = b.startDate ? Math.round((new Date(b.startDate) - new Date(day(0))) / 864e5) : 30
  const thread = old?.threadId ?? ++next
  trips[c] = makeTrip({ code: c, title: b.title, status, start, stops: b.stops, seats: b.seats, members: old?.members ?? [member(ASHA, 'ORGANISER')], extra: { description: b.description, genderRule: b.genderRule, womenOnly: b.genderRule === 'WOMEN', flexible: b.flexible, circle: b.circle && office ? { code: office.code, name: office.name } : null, country: b.country ?? old?.country ?? 'LK', ...((b.country ?? old?.country ?? 'LK') !== 'LK' && { price: null }), childrenWelcome: b.childrenWelcome, tags: b.tags, vehicle: b.vehiclePref, threadId: thread, startDate: b.startDate, history: old?.history ?? [] } })
  chats[thread] ??= []
}
const api = (path) => fetch(`${API_ORIGIN}/api/v1${path}`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json())
const abroad = makeAbroad({ trip, me: ME, day, notify, log, emit: emitDemo, sorry, api, nextId: () => ++next })
abroad.sample(JAPAN_TRIP, 12, 17)
const TABLE = [...ROUTES, ...abroad.ROUTES].map(([method, path, fn]) => [method, new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}$`), fn])
// Public pages that hold nothing personal may still ask the real server
const PUBLIC = [/^\/(guides|listings|help|legal|places|story|drivers|people)(\/|$)/]

// The line along the real roads comes from the server when it is awake. Only the stops are sent.
const COMPUTE = `${(import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '')}/api/v1/routes/compute`
let asleepUntil = 0
async function realRoad(body) {
  if (Date.now() < asleepUntil) return null
  try {
    const res = await fetch(COMPUTE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(3500) })
    if (res.ok) return await res.json()
  } catch {
    /* asleep or offline: the demo draws its own line */
  }
  asleepUntil = Date.now() + 20000
  return null
}

// A test ticket in the demo: the offers come from the real server, the ticket stays in this tab
const tickets = []
async function demoTicket(body) {
  const read = (t) => JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')))
  const flights = [body.out, body.home].filter(Boolean).map(read)
  const air = async (c) => ({ code: c, city: c, ...(await fetch(`${API_ORIGIN}/api/v1/airports?q=${c}`).then((r) => r.json()).then((r) => r.airports.find((a) => a.code === c)).catch(() => null)) })
  const shown = await Promise.all(flights.map(async (f) => ({ ...f, from: await air(f.from), to: await air(f.to), via: f.via && await air(f.via) })))
  const t = { ref: `T${Math.random().toString(36).slice(2, 7).toUpperCase().replace(/[01IO]/g, 'X')}`, test: true, airline: 'Test Air', flights: shown, passengers: body.passengers, bags: body.bags, total: flights.reduce((s, f) => s + f.price, 0) * body.passengers.length + 9500 * body.bags * flights.length, status: 'BOOKED', at: new Date().toISOString(), trip: null }
  tickets.unshift(t)
  return copy(t)
}

// undefined: this request may go to the real server
export async function answer(method, path, body = {}, query = {}) {
  if (path === '/routes/compute') return (await realRoad(body)) ?? estimate(body.stops, Number(body.seats) || 4)
  if (path === '/rates') return undefined // today's real rates
  if (path === '/way-stops') return undefined // real places on the real road
  if (method === 'GET' && path === '/world/votes') return undefined // real votes; a vote needs an account
  if (method === 'GET' && (path === '/airports' || path === '/tickets/offers' || path.startsWith('/world/places/') || path === '/places/search' || /^\/languages(\/|$)/.test(path))) return undefined // public lists
  if (path === '/help-near') return undefined // real hospitals, from the real server
  if (path === '/tickets' && method === 'POST') return demoTicket(body)
  if (/^\/tickets\/T/.test(path)) { const t = tickets.find((x) => x.ref === code(path)); if (!t) return sorry('This ticket was only in the demo.'); if (method === 'DELETE') t.status = 'CANCELLED'; return copy(t) }
  const side = demoTeam() ? (await import('./team')).TEAM : demoDriver() ? (await import('./driver')).DRIVER : []
  const hit = side.find(([m, re]) => m === method && re.test(path)) ?? TABLE.find(([m, re]) => m === method && re.test(path))
  if (!hit) {
    if (method === 'GET' && PUBLIC.some((re) => re.test(path))) return undefined
    sorry()
  }
  await new Promise((done) => later(method === 'GET' ? 60 : 250, done))
  return copy(await hit[2](path, body, query ?? {}))
}
