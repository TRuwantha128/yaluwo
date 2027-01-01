import fs from 'node:fs'

// The countries of the world pages (without Sri Lanka): code -> [name, time zone of the capital, emergency number].
// Same list as frontend/src/data/world.json; a test compares them.
const LIST = JSON.parse(fs.readFileSync(new URL('../data/countries.json', import.meta.url)))
export const COUNTRIES = new Set(Object.keys(LIST))
export const HOME = 'LK'
export const isAbroad = (trip) => Boolean(trip?.country && trip.country !== HOME)
export const countryName = (cc) => (cc === HOME ? 'Sri Lanka' : LIST[cc]?.[0] ?? cc)
export const countryZone = (cc) => LIST[cc]?.[1] ?? 'Asia/Colombo'
export const countrySos = (cc) => (cc === HOME ? '119 / 1990' : LIST[cc]?.[2] ?? null)

// Yaluwo's drivers, guides and hosts work in Sri Lanka only: the trips, prices, permits and checks are Sri Lankan.
// A Sri Lankan mobile number is the first check; the NIC, driving, revenue and SLTDA licences come after it.
export const PARTNER_ONLY_HERE = 'Yaluwo drivers, guides and hosts work only in Sri Lanka, so they need a Sri Lankan mobile number.'
export const isLocalPhone = (phone) => /^\+94\d{9}$/.test(phone ?? '')
