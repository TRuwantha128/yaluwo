// Trip passes kept on this phone, so they open without signal. Removed at logout.
const KEY = 'yaluwo.passes'
const all = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}
export const readPass = (code) => all()[code?.toUpperCase()]
export const savedPasses = () => Object.values(all())
export function savePass(trip, userName) {
  const pass = {
    code: trip.code, title: trip.title, status: trip.status, startDate: trip.startDate, stops: trip.stops.map(({ name, lat, lng, nights, placeRef }) => ({ name, lat, lng, nights, placeRef })), legs: trip.legs, dayPlan: trip.dayPlan, startTime: trip.startTime, meetPlace: trip.meetPlace, pickup: trip.pickups?.find((p) => p.mine && p.status === 'YES') ?? null, who: userName, passCode: trip.passCode,
    people: trip.members.map((m) => m.name), savedAt: new Date().toISOString(),
    bookings: (trip.bookings ?? []).filter((b) => b.status === 'ACCEPTED').map((b) => ({ code: b.code, name: b.listing?.name ?? b.vehicle?.name, detail: b.vehicle?.plate ?? b.listing?.place, person: b.partner.firstName, phone: b.partner.phone })),
  }
  try {
    // The five newest are kept
    const rest = Object.fromEntries(Object.entries(all()).filter(([c]) => c !== trip.code).slice(-4))
    localStorage.setItem(KEY, JSON.stringify({ ...rest, [trip.code]: pass }))
  } catch {
    /* storage is full or blocked: the pass still shows now */
  }
  return pass
}
export const clearPasses = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing to clear */
  }
}
