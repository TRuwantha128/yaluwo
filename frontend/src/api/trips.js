// Trips from the Yaluwo API. Each trip comes back in the shape the cards use:
// { id (= trip code), code, title, status, startDate, endDate, seats, seatsLeft, stops: [{ name, lat, lng, nights, kind }],
//   members: [{ name, role, ... }], price (per person estimate), vehicle, tags, womenOnly, cover, organiser, match }
import { get } from './client'
import { keyOf } from '../lib/private'
import { kindFor, photoNear, PLACE_BY_ID } from '../lib/places'

export function shapeTrip(t) {
  return {
    ...t,
    id: t.code,
    stops: (t.stops ?? []).map((s) => ({ ...s, kind: (s.placeRef && PLACE_BY_ID[s.placeRef]?.kind) || kindFor(s.name) })),
    members: t.members ?? [],
    // No photo uploaded: show the place the trip is going to
    cover: t.cover ?? photoNear((t.stops ?? []).at(-1)) ?? photoNear((t.stops ?? [])[1]),
  }
}

export async function listTrips(filters = {}) {
  const { trips } = await get('/trips', filters)
  return trips.map(shapeTrip)
}

export async function getTrip(code) {
  const { trip, campus, circle } = await get(`/trips/${code}`, { key: keyOf(code) })
  if (!trip && campus) return { campusOnly: campus } // a trip of another university
  if (!trip && circle) return { groupOnly: true } // a trip of a closed group
  return shapeTrip(trip)
}
