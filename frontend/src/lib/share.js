// The transport price is for the whole vehicle, so each new person makes it cheaper for all
export function priceSteps(trip) {
  const people = Math.max(trip.members.length, 1)
  if (trip.status !== 'OPEN' || !trip.price || people >= trip.seats) return null
  const whole = Number(trip.price) * trip.seats
  const each = (n) => Math.round(whole / n)
  return { people, now: each(people), next: each(people + 1), full: each(trip.seats), seats: trip.seats, saves: each(people) - each(people + 1) }
}
