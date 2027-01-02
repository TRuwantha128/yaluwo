import { demoOn } from '../demo/flag'

// The emergency card stays on this phone. Yaluwo never gets it. In the demo it goes away with the tab.
const KEY = 'yaluwo.medical'
const place = () => (demoOn() ? window.sessionStorage : window.localStorage)
export const EMPTY = { name: '', blood: '', allergies: [], allergyMore: '', illness: [], illnessMore: '', medicines: '', family: '', phone: '' }
export function readCard() {
  try {
    const c = JSON.parse(place().getItem(KEY))
    return c?.name ? { ...EMPTY, ...c } : null
  } catch {
    return null
  }
}
export function saveCard(card) {
  try {
    place().setItem(KEY, JSON.stringify({ ...card, savedAt: new Date().toISOString() }))
    return true
  } catch {
    return false // storage is blocked or full
  }
}
export function clearCard() {
  try {
    place().removeItem(KEY)
  } catch {
    /* nothing to clear */
  }
}
