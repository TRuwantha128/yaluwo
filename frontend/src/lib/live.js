import { useSyncExternalStore } from 'react'
import { del, post } from '../api/client'
import { distanceKm } from './places'
import { demoOn } from '../demo/flag'

// Showing the group where I am: only after I press the button, only until the time I chose, and only
// while this page is open. Nothing about a place is kept on this phone.
const EVERY_MS = 15000 // at most one message in this time while moving
const STILL_MS = 60000 // and one a minute while standing still, so the others see I am still there
let state = { code: null, until: null, error: '' }
const listeners = new Set()
const set = (next) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
let watch = null
let beat = null
let place = null
let sent = 0
let before = null // the last place and time, to work out the speed when the phone does not tell it
let moved = false // a new place the group has not seen yet

export const useSharing = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)

// Kilometres an hour. Phones tell metres a second while moving; otherwise from two good places at least 8 seconds apart.
export function speedOf(p, last = before) {
  const c = p.coords
  const here = { lat: c.latitude, lng: c.longitude, t: p.timestamp, accuracy: c.accuracy }
  if (!last || here.t - last.t >= 8000) before = here
  if (c.speed != null && c.speed >= 0) return Math.min(400, Math.round(c.speed * 3.6))
  if (!last || here.t - last.t < 8000 || here.t - last.t > 120000 || here.accuracy > 30 || last.accuracy > 30) return null
  return Math.min(400, Math.round((distanceKm(last, here) * 36e5) / (here.t - last.t)))
}

async function send() {
  if (!state.code || !place) return
  if (Date.now() >= state.until) return stopSharing()
  const code = state.code
  sent = Date.now()
  moved = false
  try {
    await post(`/trips/${code}/live`, { ...place, until: new Date(state.until).toISOString() })
  } catch (e) {
    // The trip is over, or I am no longer in the group. Without signal it simply tries again.
    if ([401, 403, 404, 409].includes(e.status)) {
      end()
      set({ error: e.message })
    }
  }
}
function end() {
  if (watch != null) navigator.geolocation.clearWatch(watch)
  clearInterval(beat)
  watch = null
  beat = null
  place = null
  before = null
  set({ code: null, until: null })
}

export function startSharing(code, hours) {
  if (state.code) end()
  sent = 0
  if (demoOn()) {
    place = { lat: 6.95, lng: 80.79 }
    set({ code, until: Date.now() + hours * 36e5, error: '' })
    return send()
  }
  if (!navigator.geolocation) return set({ error: 'This browser cannot find your location.' })
  set({ code, until: Date.now() + hours * 36e5, error: '' })
  watch = navigator.geolocation.watchPosition((p) => {
    place = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, kmh: speedOf(p) }
    moved = true
    if (Date.now() - sent > EVERY_MS) send()
  }, (e) => {
    if (e.code !== 1) return // no signal for a moment: keep waiting
    end()
    set({ error: 'Your browser did not allow the location. Allow it for this website in the browser settings, then try again.' })
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 })
  beat = setInterval(() => { if (Date.now() >= state.until || Date.now() - sent > (moved ? EVERY_MS : STILL_MS)) send() }, 5000)
}

export async function stopSharing() {
  const { code } = state
  end()
  if (code) await del(`/trips/${code}/live`).catch(() => null)
}
