import { safeEqual } from '../lib/crypto.js'

// A private trip opens only with its link. Trip codes can be guessed, the key cannot.
export const keyFits = (trip, key) => !trip.private || Boolean(trip.join_key && typeof key === 'string' && key && safeEqual(key, trip.join_key))
export const tripLink = (trip) => `/trips/${trip.code}${trip.private ? `?key=${trip.join_key}` : ''}`
