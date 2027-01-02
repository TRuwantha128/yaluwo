import { DemoRefusal, emitDemo } from './flag'
import fixed from './admin.json'

// The staff side of the demo: sample people, drawn sample documents, made-up money.
const at = (hours) => new Date(Date.now() + hours * 36e5).toISOString()
const day = (n) => new Date(Date.now() + 330 * 60000 + n * 864e5).toISOString().slice(0, 10)
const sorry = (text = 'The demo shows this button, but it does not do anything here.') => { throw new DemoRefusal(text) }
const id = (path, i = 3) => path.split('/')[i]
const text = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// Drawn on the spot, so no real document or face is ever in the demo
const svg = (w, h, body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="sans-serif">${body}</svg>`)}`
const face = (x, y, s, skin, hair, shirt) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46 92c0-34 20-48 46-48s46 14 46 48z" fill="${shirt}"/><rect x="-11" y="28" width="22" height="24" rx="9" fill="${skin}"/><ellipse rx="29" ry="35" fill="${skin}"/><path d="M-31-4c-3-30 12-42 31-42s34 12 31 42c-5-14-15-20-31-20s-26 6-31 20z" fill="${hair}"/><circle cx="-11" cy="1" r="3" fill="#222"/><circle cx="11" cy="1" r="3" fill="#222"/><path d="M-9 17q9 7 18 0" stroke="#7a3b2e" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>`
const LOOKS = { dilan: ['#a8704c', '#1d1512', '#3c6e71'], sanduni: ['#c08a62', '#2a1a14', '#9a4c95'], other: ['#8d5a3b', '#5b5b5b', '#8a6d3b'] }
const card = (name, look) => svg(640, 404, `<rect width="640" height="404" rx="26" fill="#dfe9ec"/><rect width="640" height="64" rx="26" fill="#006580"/><text x="32" y="42" font-size="24" font-weight="700" fill="#fff">SAMPLE CARD, NOT A REAL ID</text><rect x="32" y="92" width="180" height="230" rx="14" fill="#fff"/>${face(122, 200, 1.7, ...LOOKS[look])}<text x="244" y="134" font-size="20" fill="#48606a">Name</text><text x="244" y="166" font-size="30" font-weight="700" fill="#0b2b36">${text(name)}</text><text x="244" y="216" font-size="20" fill="#48606a">Number</text><text x="244" y="248" font-size="28" font-weight="700" fill="#0b2b36">0000 SAMPLE</text><text x="244" y="360" font-size="58" font-weight="800" fill="#006580" opacity=".16">SAMPLE</text>`)
const selfie = (look) => svg(480, 480, `<rect width="480" height="480" fill="#cfdde2"/>${face(240, 220, 3, ...LOOKS[look])}`)
const slip = svg(420, 560, '<rect width="420" height="560" fill="#fffdf5"/><text x="30" y="60" font-size="26" font-weight="700" fill="#0b2b36">SAMPLE DEPOSIT SLIP</text><g font-size="20" fill="#0b2b36"><text x="30" y="130">Reference</text><text x="200" y="130" font-weight="700">YLW-0011-M3</text><text x="30" y="180">Amount</text><text x="200" y="180" font-weight="700">Rs 15,750</text><text x="30" y="230">Bank</text><text x="200" y="230">Sample Bank</text></g><text x="40" y="420" font-size="64" font-weight="800" fill="#b3261e" opacity=".2">SAMPLE</text>')

const ok = (name, note) => ({ name, ok: true, note })
const no = (name, note) => ({ name, ok: false, note })
const unsure = (name, note) => ({ name, ok: null, note })
let checks = [
  { id: 1, type: 'NIC', status: 'PENDING', due: 5, sent: -3, score: 61, result: 'REVIEW', name: 'Sanduni Herath', look: 'sanduni', cardLook: 'sanduni', gender: 'FEMALE', born: '1998-05-14', number: 'SAMPLE-0001', user: 21, list: [ok('The number fits the birth date'), ok('The card is readable'), ok('Live photo, three angles'), unsure('Same face', '61%. An older photo is a common reason.')] },
  { id: 2, type: 'NIC', status: 'PENDING', due: 19, sent: -1, score: 22, result: 'MISMATCH', name: 'Dilan Jayasuriya', look: 'dilan', cardLook: 'other', gender: 'MALE', born: '1995-11-02', number: 'SAMPLE-0002', user: 6, list: [ok('The number fits the birth date'), ok('The card is readable'), ok('Live photo, three angles'), no('Same face', '22%. This looks like a different person.')] },
  { id: 3, type: 'NIC', status: 'APPROVED', due: -40, sent: -60, score: 94, result: 'MATCH', name: 'Tharushi Alwis', look: 'sanduni', cardLook: 'sanduni', gender: 'FEMALE', born: '1997-02-20', number: 'SAMPLE-0003', user: 5, list: [ok('The number fits the birth date'), ok('The card is readable'), ok('Live photo, three angles'), ok('Same face', '94%')] },
]
const rowOf = (v) => ({ id: v.id, type: v.type, status: v.status, due_at: at(v.due), created_at: at(v.sent), vehicle_id: null, face_score: v.score, auto_status: 'DONE', auto_result: v.result, reviewed_by: v.by ?? null, full_name: v.name, user_id: v.user })

const person = (n, name, roles = ['TRAVELLER'], extra = {}) => ({ id: n, name, email: `${name.split(' ')[0].toLowerCase()}@example.lk`, phone: '+94 7• ••• ••••', status: 'ACTIVE', verified: true, roles, createdAt: at(-24 * (n % 27) - 30), ...extra })
let users = [
  person(1, 'Asha Fernando'), person(2, 'Nimal Perera'), person(3, 'Kavya Raj'), person(4, 'Ishan Silva'), person(5, 'Tharushi Alwis'), person(6, 'Dilan Jayasuriya', ['TRAVELLER'], { verified: false }),
  person(7, 'Sunil Bandara', ['TRAVELLER', 'DRIVER']), person(8, 'Chamari Silva', ['TRAVELLER', 'DRIVER']), person(9, 'Ruwan Fernando', ['TRAVELLER', 'GUIDE']), person(10, 'Lake View Rooms', ['TRAVELLER', 'SUPPLIER']), person(21, 'Sanduni Herath', ['TRAVELLER'], { verified: false }),
  person(22, 'Kasun Mendis', ['TRAVELLER'], { status: 'SUSPENDED', statusReason: 'Average rating 2.1 from 6 reviews' }),
]
const stop = (name, lat, lng, nights) => ({ name, lat, lng, nights, placeId: null, placeRef: null })
const trip = (code, title, status, start, organiser, members, seats, price, stops, text) => ({
  code, id: code, title, status, startDate: day(start), endDate: day(start + 3), seats, seatsLeft: seats - members, genderRule: 'MIXED', womenOnly: false, flexible: false, tags: [], vehicle: 'VAN', price, stops, km: 285, minutes: 520, description: text,
  organiser: { id: 1, firstName: organiser, verified: true, photo: null, badges: [] }, members: Array.from({ length: members }, (_, i) => ({ id: i, memberId: i, firstName: 'Member', name: 'Member', role: i ? 'MEMBER' : 'ORGANISER', badges: [] })), legs: [],
  viewer: { role: 'ADMIN', memberStatus: null }, bookings: status === 'UNDER_REVIEW' ? [] : [{ id: 1, code: 'DEMO-B1', amount: 64000, status: 'ACCEPTED', kind: 'TRANSPORT', vehicle: { name: 'Toyota KDH' } }], history: [{ event: 'X', text: 'The trip was sent for review.', at: at(-5) }], hidden: false, reports: 0,
})
let trips = [
  trip('DEMO-0012', 'Knuckles and Riverston weekend', 'UNDER_REVIEW', 24, 'Sanduni', 1, 6, 9800, [stop('Kandy', 7.29, 80.63, 0), stop('Riverston', 7.53, 80.73, 2)], 'Two easy walks and one cold night. I know the village well.'),
  trip('DEMO-0011', 'Hill country by the blue train', 'ONGOING', -1, 'Asha', 4, 4, 16800, [stop('Colombo', 6.93, 79.86, 0), stop('Ella', 6.87, 81.05, 3)], 'Tea country and one slow train.'),
  trip('DEMO-0010', 'South coast long weekend', 'PAYMENT_DUE', 9, 'Tharushi', 5, 6, 12600, [stop('Galle Fort', 6.03, 80.22, 1), stop('Mirissa', 5.95, 80.46, 2)], 'Whales, surf and hoppers.'),
  trip('DEMO-0009', 'Jaffna food and islands', 'CONFIRMED', 5, 'Kavya', 6, 6, 21400, [stop('Colombo', 6.93, 79.86, 0), stop('Jaffna', 9.66, 80.01, 3)], 'Crab curry and a slow ferry.'),
]
const people = { 1: 'Asha Fernando', 4: 'Ishan Silva', 3: 'Kavya Raj' }
const ticket = (n, subject, category, priority, due, user, thread) => ({ id: n, code: `TK-000${n}`, subject, category, priority, status: 'OPEN', threadId: thread, dueAt: at(due), createdAt: at(-0.4 * n), rating: null, tripCode: n === 1 ? 'DEMO-0011' : null, person: people[user], userId: user })
let tickets = [ticket(1, 'The driver is not at the meeting point', 'SAFETY', 'URGENT', 0.3, 1, 801), ticket(2, 'Can I pay by bank transfer?', 'PAYMENT', 'NORMAL', 9, 4, 802), ticket(3, 'How do I change my mobile number?', 'ACCOUNT', 'NORMAL', 20, 3, 803)]
const say = (n, thread, user, content, h) => ({ id: n, threadId: thread, senderId: user, senderName: user === 90 ? 'Demo' : people[user]?.split(' ')[0], kind: 'TEXT', content, hiddenContact: false, photos: [], lat: null, lng: null, createdAt: at(h) })
const chats = { 801: [say(1, 801, 1, 'We are at Fort station near the big clock. The van is not here yet.', -0.3)], 802: [say(2, 802, 4, 'I do not have a card. Is a bank transfer possible?', -1)], 803: [say(3, 803, 3, 'I have a new SIM card.', -2)] }

const pay = (n, h, tripCode, payer, amount, method, ref, status) => ({ id: n, date: at(h), trip: tripCode, payer, amount, method, ref, status, purpose: 'SHARE', settledOn: null, refunded: 0 })
let payments = [pay(9, -1, 'DEMO-0010', 'Ishan Silva', 15750, 'Bank transfer', 'YLW-0011-M3', 'UNDER_REVIEW'), pay(8, -5, 'DEMO-0010', 'Tharushi Alwis', 12600, 'PayHere · VISA', 'SAMPLE-88', 'PAID'), pay(7, -22, 'DEMO-0010', 'Nimal Perera', 12600, 'PayHere · MASTER', 'SAMPLE-87', 'PAID'), pay(6, -50, 'DEMO-0009', 'Kavya Raj', 21400, 'PayHere · VISA', 'SAMPLE-86', 'PAID'), pay(5, -140, 'DEMO-0011', 'Asha Fernando', 16800, 'PayHere · GENIE', 'SAMPLE-85', 'PAID')]
let slips = [{ id: 1, reference: 'YLW-0011-M3', payer: 'Ishan Silva', due: 15750, entered: 15750, paidOn: day(-1), bank: 'Sample Bank', bankRef: null, file: slip, status: 'UNDER_REVIEW', submittedAt: at(-1), line: { date: day(-1), amount: 15750, description: 'CASH DEP YLW-0011-M3', ref: '551' } }]
const payout = (n, partner, tripCode, gross, status, batch = null) => ({ id: n, partner, trip: tripCode, title: '', kind: 'BOOKING', gross, commission: gross * 0.1, net: gross * 0.9, status, account: 'Sample Bank ••••0000', readyAt: at(-5), batch, bankRef: null })
let ready = [payout(1, 'Sunil Bandara', 'DEMO-0008', 58000, 'READY'), payout(2, 'Lake View Rooms', 'DEMO-0008', 24000, 'READY'), payout(3, 'Ruwan Fernando', 'DEMO-0007', 30000, 'READY')]
let sent = [payout(4, 'Chamari Silva', 'DEMO-0006', 46000, 'PAID', 'PB-0003')]
let batches = [{ id: 1, code: 'PB-0003', total: 41400, count: 1, status: 'SENT', bankRef: 'SAMPLE', sentAt: at(-90), createdAt: at(-96) }]
let refunds = [{ id: 1, payer: 'Kasun Mendis', amount: 6300, method: 'PAYHERE', reason: 'Left 5 days before the start: 50% back', order: 'DEMO-41', payhereId: 'SAMPLE-41', trip: 'DEMO-0010', createdAt: at(-8), status: 'PENDING', ref: null }]
let disputes = [{ id: 1, code: 'DP-0001', booking: 'DEMO-B8', trip: 'DEMO-0008', amount: 24000, openedBy: 'Nimal Perera', partner: 'Lake View Rooms', reason: 'Two rooms had no hot water, and we told the owner on the first evening.', response: 'The heater was repaired on the second morning. We offer 20% back.', status: 'RESPONDED', decision: null, partnerDueAt: at(-10), adminDueAt: at(31), evidence: [], partnerEvidence: [] }]
let reports = [{ id: 1, type: 'MESSAGE', targetId: 44, reason: 'Asks for money outside Yaluwo', status: 'OPEN', createdAt: at(-4), reporter: 'Kavya Raj', target: { message: 'Pay me directly and I will give you a discount', sender: 'Kasun Mendis', senderId: 22, context: [{ id: 43, content: 'Is the seat still free?', created_at: at(-4.2), full_name: 'Kavya Raj' }, { id: 44, content: 'Pay me directly and I will give you a discount', created_at: at(-4.1), full_name: 'Kasun Mendis' }] } }]
let staff = [{ id: 31, name: 'Sajith Kumara', email: 'sajith@example.lk', status: 'ACTIVE', permissions: ['VERIFICATION'], twoStep: true, lastLoginAt: at(-3) }, { id: 32, name: 'Fathima Nazeer', email: 'fathima@example.lk', status: 'ACTIVE', permissions: ['SUPPORT', 'FINANCE'], twoStep: true, lastLoginAt: at(-1) }]
let invites = []
let audit = [[-0.2, 'Demo Owner', 'ADMIN_LOGIN', ''], [-1, 'Fathima Nazeer', 'SLIP_APPROVED', 'SLIP 7'], [-3, 'Sajith Kumara', 'VIEW_ID_DOCUMENTS', 'VERIFICATION 3'], [-3.1, 'Sajith Kumara', 'ADMIN_LOGIN', ''], [-26, 'System', 'VERIFICATION_AUTO_APPROVED', 'VERIFICATION 3'], [-30, 'Demo Owner', 'PAYOUT_BATCH_SENT', 'BATCH PB-0003']].map(([h, actor, action, target], i) => ({ id: 50 - i, at: at(h), actor, action, target, amount: null, ip: '•••', details: null }))
let next = 100
const note = (action, target) => { audit = [{ id: ++next, at: at(0), actor: 'Demo Owner', action, target, amount: null, ip: '•••', details: null }, ...audit] }
const changed = () => emitDemo('inbox', {})

function today() {
  const items = []
  const add = (order, kind, title, link, dueAt, x) => items.push({ order, kind, title, link, dueAt, overdue: Boolean(dueAt && new Date(dueAt) < new Date()), id: x })
  for (const t of tickets.filter((x) => x.status === 'OPEN')) add(t.priority === 'URGENT' ? 1 : 5, 'TICKET', `${t.subject} (${t.person})`, `/admin/support/${t.id}`, t.dueAt, t.id)
  for (const d of disputes) add(2, 'DISPUTE', `Dispute ${d.code}`, '/admin/disputes', d.adminDueAt, d.id)
  for (const v of checks.filter((x) => x.status === 'PENDING')) add(3, 'VERIFICATION', `NIC: ${v.name}`, `/admin/verifications/${v.id}`, at(v.due), v.id)
  for (const t of trips.filter((x) => x.status === 'UNDER_REVIEW')) add(3, 'TRIP_REVIEW', `Trip to review: ${t.title}`, `/admin/trips/${t.code}`, at(18), t.code)
  for (const s of slips) add(4, 'SLIP', `Bank slip from ${s.payer}`, '/admin/payments?tab=slips', at(20), s.id)
  if (ready.length) add(4, 'PAYOUTS', `${ready.length} payouts are ready`, '/admin/payments?tab=ready', null, 0)
  for (const r of reports) add(6, 'REPORT', `Report: ${r.reason}`, '/admin/reports', null, r.id)
  const counts = {}
  for (const i of items) counts[i.kind] = (counts[i.kind] ?? 0) + 1
  return { items: items.sort((a, b) => a.order - b.order), counts, total: items.length }
}
function numbers(days) {
  const f = { 7: 0.3, 30: 1, 90: 2.4, 365: 4 }[days] ?? 1
  const n = (x) => Math.round(x * f)
  return {
    from: day(-days), days, growth: { signups: n(184), verified: n(131), daily: Array.from({ length: Math.min(days, 30) }, (_, i) => ({ day: day(i - Math.min(days, 30) + 1), n: 3 + ((i * 7) % 9) })), roles: { TRAVELLER: n(160), DRIVER: n(14), GUIDE: n(6), SUPPLIER: n(4) } },
    trips: { created: n(41), confirmed: n(23), byStatus: { OPEN: 9, BOOKING: 3, PAYMENT_DUE: 2, CONFIRMED: 5, ONGOING: 2, COMPLETED: n(14) }, cancelledBy: { ORGANISER: n(3), SYSTEM: n(2) } },
    funnel: { signups: n(184), verified: n(131), asked: n(96), paid: n(78) }, money: { paid: n(1284000), refunds: n(38400), bookingFees: n(61200), commission: n(98600), payouts: n(872000) },
    idChecks: { byResult: { MATCH: n(108), REVIEW: n(27), MISMATCH: n(9) }, staffHours: 4.2 }, quality: { disputes: n(2), reports: n(3), tickets: n(17) }, places: [['Ella', 19], ['Kandy', 17], ['Mirissa', 14], ['Sigiriya', 11], ['Nuwara Eliya', 9], ['Jaffna', 4]].map(([name, x]) => ({ name, n: n(x) })),
  }
}
const SAME = { money: [{ month: day(0).slice(0, 7), bookingFees: 61200, commission: 98600, ads: 4500, total: 164300 }, { month: day(-32).slice(0, 7), bookingFees: 48100, commission: 77300, ads: 3000, total: 128400 }] }
const done = { ok: true }

const ticked = { LAWYER: { note: 'Ms Fernando read all five pages', by: 'Demo', at: at(-70) } }
const launch = () => {
  const auto = [['EMAIL', true], ['SMS', false, { soft: true }], ['DEMO_CODES', true], ['LEGAL', true], ['BANK', true], ['DRIVERS', true], ['KEYS', false], ['MODE', false]].map(([key, ok, more]) => ({ key, ok, ...more }))
  const steps = ['PAYHERE', 'LAWYER', 'ACCOUNTANT', 'TOURISM', 'SECURITY', 'BACKUP', 'SUPPORT', 'TICKETS'].map((key) => ({ key, must: key !== 'TICKETS', done: Boolean(ticked[key]), note: null, by: null, at: null, ...ticked[key] }))
  const need = [...auto.filter((a) => !a.soft), ...steps.filter((s) => s.must)]
  return { auto, steps, ready: need.filter((x) => x.ok ?? x.done).length, of: need.length, live: false }
}
const ROUTES = [
  ['GET', '/admin/today', () => today()],
  ['GET', '/admin/verifications', (_p, _b, q) => ({ verifications: checks.filter((v) => v.status === (q.status ?? 'PENDING')).map(rowOf) })],
  ['GET', '/admin/verifications/:id', (p) => { const v = checks.find((x) => String(x.id) === id(p)) ?? sorry(); note('VIEW_ID_DOCUMENTS', `VERIFICATION ${v.id}`); return { verification: { id: v.id, type: v.type, status: v.status, number: v.number, expiresOn: null, dueAt: at(v.due), reason: v.reason ?? null, details: { checks: v.list }, faceScore: v.score, autoStatus: 'DONE', autoResult: v.result, files: { front: card(v.name, v.cardLook), selfie: selfie(v.look) } }, user: { id: v.user, fullName: v.name, gender: v.gender, dateOfBirth: v.born }, vehicle: null, listing: null } }],
  ['POST', '/admin/verifications/:id/decide', (p, b) => { const s = { APPROVE: 'APPROVED', REJECT: 'REJECTED', RESUBMIT: 'RESUBMIT' }[b.decision]; checks = checks.map((v) => (String(v.id) === id(p) ? { ...v, status: s, by: 90, reason: b.reason } : v)); const v = checks.find((x) => String(x.id) === id(p)); if (s === 'APPROVED') users = users.map((u) => (u.id === v.user ? { ...u, verified: true } : u)); note(`VERIFICATION_${s}`, `VERIFICATION ${v.id}`); changed(); return done }],
  ['GET', '/admin/trips', (_p, _b, q) => ({ trips: trips.filter((t) => (!q.status || t.status === q.status) && (!q.q || `${t.code} ${t.title}`.toLowerCase().includes(q.q.toLowerCase()))).map((t) => ({ code: t.code, title: t.title, status: t.status, startDate: t.startDate, seats: t.seats, organiser: t.organiser.firstName, organiserVerified: true, reports: t.reports, hidden: t.hidden, submittedAt: at(-5) })) })],
  ['GET', '/trips/:c', (p) => ({ trip: trips.find((t) => t.code === id(p, 2)) ?? sorry('This trip is not in the demo.') })],
  ['POST', '/admin/trips/:c/decide', (p, b) => { trips = trips.map((t) => (t.code === id(p) ? { ...t, status: b.decision === 'APPROVE' ? 'OPEN' : 'DRAFT' } : t)); note(`TRIP_${b.decision}`, `TRIP ${id(p)}`); changed(); return done }],
  ['POST', '/admin/trips/:c/visibility', (p, b) => { trips = trips.map((t) => (t.code === id(p) ? { ...t, hidden: b.hidden } : t)); return done }],
  ['POST', '/admin/trips/:c/cancel', (p) => { trips = trips.map((t) => (t.code === id(p) ? { ...t, status: 'CANCELLED' } : t)); note('TRIP_CANCELLED', `TRIP ${id(p)}`); return done }],
  ['GET', '/admin/users', (_p, _b, q) => ({ users: users.filter((u) => !q.q || `${u.name} ${u.email}`.toLowerCase().includes(q.q.toLowerCase())) })],
  ['GET', '/admin/users/:id', (p) => { const u = users.find((x) => String(x.id) === id(p)) ?? sorry(); return { user: { ...u, gender: 'Shown to staff only', dateOfBirth: 'Shown to staff only', statusReason: u.statusReason ?? null, twoStep: false, lastLoginAt: at(-5), activeSessions: 1 }, trips: [{ code: 'DEMO-0011', title: 'Hill country by the blue train', status: 'ONGOING', role: 'MEMBER', member_status: 'APPROVED', removed_reason: null }], verifications: checks.filter((v) => v.user === u.id).map(rowOf), strikes: [], reports: [], bank: null } }],
  ['POST', '/admin/users/:id/action', (p, b) => { const to = { SUSPEND: 'SUSPENDED', BAN: 'BANNED', LOCK: 'LOCKED' }[b.action] ?? 'ACTIVE'; users = users.map((u) => (String(u.id) === id(p) ? { ...u, status: to, statusReason: b.reason ?? null } : u)); note(`USER_${b.action}`, `USER ${id(p)}`); return done }],
  ['GET', '/admin/support', (_p, _b, q) => ({ tickets: tickets.filter((t) => t.status === (q.status ?? 'OPEN')) })],
  ['GET', '/admin/support/:id', (p) => ({ ticket: tickets.find((t) => String(t.id) === id(p)) ?? sorry() })],
  ['POST', '/admin/support/:id/status', (p, b) => { tickets = tickets.map((t) => (String(t.id) === id(p) ? { ...t, status: b.status } : t)); changed(); return done }],
  ['GET', '/threads/:id/messages', (p) => { const t = tickets.find((x) => String(x.threadId) === id(p, 2)) ?? sorry(); return { thread: { id: t.threadId, type: 'SUPPORT', title: t.subject, subtitle: 'Support', unmasked: true }, people: [{ id: t.userId, firstName: t.person, phone: null }], messages: chats[t.threadId] } }],
  ['POST', '/threads/:id/messages', (p, b) => { const th = id(p, 2); const m = say(++next, Number(th), 90, b.content, 0); chats[th] = [...chats[th], m]; tickets = tickets.map((t) => (String(t.threadId) === th ? { ...t, status: 'WAITING' } : t)); changed(); return { message: m, contactHidden: false } }],
  ['GET', '/admin/payments', () => ({ payments })],
  ['GET', '/admin/slips', () => ({ slips, unmatchedLines: [] })],
  ['POST', '/admin/slips/:id/approve', () => { slips = []; payments = payments.map((x) => (x.status === 'UNDER_REVIEW' ? { ...x, status: 'PAID' } : x)); note('SLIP_APPROVED', 'SLIP 1'); changed(); return done }],
  ['POST', '/admin/slips/:id/reject', () => { slips = []; payments = payments.map((x) => (x.status === 'UNDER_REVIEW' ? { ...x, status: 'REJECTED' } : x)); changed(); return done }],
  ['GET', '/admin/settlements', () => ({ days: [{ date: day(1), expected: 25200, payments: 2, bankCredit: null, matched: false, arrived: false }, { date: day(-1), expected: 21400, payments: 1, bankCredit: 21400, matched: true, arrived: true }] })],
  ['GET', '/admin/held', () => ({ held: [{ code: 'DEMO-0011', title: 'Hill country by the blue train', trip_status: 'ONGOING', full_name: 'Sunil Bandara', amount: 57600, status: 'HELD' }, { code: 'DEMO-0009', title: 'Jaffna food and islands', trip_status: 'CONFIRMED', full_name: 'Chamari Silva', amount: 82800, status: 'HELD' }] })],
  ['GET', '/admin/payouts', (_p, _b, q) => ({ payouts: q.status === 'READY' ? ready : sent })],
  ['POST', '/admin/payouts/release', (_p, b) => { const mine = ready.filter((x) => b.ids.includes(x.id)); ready = ready.filter((x) => !b.ids.includes(x.id)); const c = { id: ++next, code: `PB-${next}`, total: mine.reduce((n, x) => n + x.net, 0), count: mine.length, status: 'APPROVED', bankRef: null, sentAt: null, createdAt: at(0) }; batches = [c, ...batches]; sent = [...mine.map((x) => ({ ...x, status: 'APPROVED', batch: c.code })), ...sent]; note('PAYOUT_BATCH_MADE', `BATCH ${c.code}`); changed(); return c }],
  ['GET', '/admin/payout-batches', () => ({ batches })],
  ['POST', '/admin/payout-batches/:id/sent', (p, b) => { const c = batches.find((x) => String(x.id) === id(p)); batches = batches.map((x) => (x === c ? { ...x, status: 'SENT', bankRef: b.bankRef } : x)); sent = sent.map((x) => (x.batch === c.code ? { ...x, status: 'SENT' } : x)); return done }],
  ['POST', '/admin/payouts/:id/paid', (p) => { sent = sent.map((x) => (String(x.id) === id(p) ? { ...x, status: 'PAID' } : x)); return done }],
  ['GET', '/admin/refunds', () => ({ refunds })],
  ['POST', '/admin/refunds/:id/processed', () => { refunds = []; changed(); return done }],
  ['GET', '/admin/chargebacks', () => ({ chargebacks: [] })],
  ['GET', '/admin/revenue', () => ({ months: SAME.money, heldForPartners: 140400 })],
  ['GET', '/admin/disputes', () => ({ disputes })],
  ['POST', '/admin/disputes/:id/decide', () => { disputes = []; note('DISPUTE_DECIDED', 'DISPUTE DP-0001'); changed(); return done }],
  ['GET', '/admin/reports', () => ({ reports })],
  ['POST', '/admin/reports/:id/decide', () => { reports = []; note('REPORT_DECIDED', 'REPORT 1'); changed(); return done }],
  ['GET', '/admin/analytics', (_p, _b, q) => numbers(Number(q.days) || 30)],
  ['GET', '/admin/staff', () => ({ permissions: ['VERIFICATION', 'FINANCE', 'SUPPORT', 'MARKETING'], staff, invites })],
  ['POST', '/admin/staff/invites', (_p, b) => { invites = [...invites, { id: ++next, name: b.name, email: b.email, permissions: b.permissions, expiresAt: at(24), expired: false }]; return done }],
  ['DELETE', '/admin/staff/invites/:id', (p) => { invites = invites.filter((x) => String(x.id) !== id(p, 4)); return done }],
  ['PUT', '/admin/staff/:id', (p, b) => { staff = staff.map((s) => (String(s.id) === id(p) ? { ...s, ...(b.permissions && { permissions: b.permissions }), ...('active' in b && { status: b.active ? 'ACTIVE' : 'SUSPENDED' }) } : s)); return done }],
  ['GET', '/admin/settings', () => fixed.settings],
  ['GET', '/admin/rate-cards', () => fixed['rate-cards']],
  ['GET', '/admin/lookups', () => fixed.lookups],
  ['GET', '/admin/languages', () => ({ leads: { de: [{ id: 9, name: 'Hanna Weber' }] } })],
  ['GET', '/admin/launch', () => launch()],
  ['PUT', '/admin/launch/:s', (p, b) => { if (b.done) ticked[p.split('/')[3]] = { note: b.note, by: 'Demo', at: at(0) }; else delete ticked[p.split('/')[3]]; return launch() }],
  ['GET', '/admin/legal', () => fixed.legal],
  ['GET', '/admin/audit-log', () => ({ entries: audit })],
]
export const TEAM = ROUTES.map(([method, path, fn]) => [method, new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}$`), fn])
