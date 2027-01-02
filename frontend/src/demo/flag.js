// Demo mode: a judge or a new visitor can try the whole website with sample people, without an account.
// Everything happens in this browser tab: nothing is sent to the Yaluwo server or saved there.
const KEY = 'yaluwo.demo'
export const demoOn = () => {
  try {
    return Boolean(sessionStorage.getItem(KEY))
  } catch {
    return false
  }
}
// The staff side of the demo, as the owner of Yaluwo
export const demoTeam = () => {
  try {
    return sessionStorage.getItem(KEY) === 'team'
  } catch {
    return false
  }
}
export const demoDriver = () => {
  try {
    return sessionStorage.getItem(KEY) === 'driver'
  } catch {
    return false
  }
}
const DRIVER_USER = {
  id: 21, email: 'sunil@example.lk', phone: null, phoneVerified: true, fullName: 'Sunil Perera', firstName: 'Sunil', gender: 'MALE', genderVerified: true, dateOfBirth: '1984-02-03',
  nationality: 'LK', status: 'ACTIVE', verified: true, twoStep: true, roles: ['TRAVELLER', 'DRIVER'], permissions: [], isAdmin: false, isOwner: false,
}
const TEAM_USER = {
  id: 90, email: 'owner@example.lk', phone: null, phoneVerified: true, fullName: 'Demo Owner', firstName: 'Demo', gender: null, genderVerified: false, dateOfBirth: null,
  nationality: 'LK', status: 'ACTIVE', verified: true, twoStep: true, roles: ['ADMIN'], permissions: ['OWNER'], isAdmin: true, isOwner: true,
}
const TRAVELLER = {
  id: 1, email: 'asha@example.lk', phone: null, phoneVerified: true, fullName: 'Asha Fernando', firstName: 'Asha', gender: 'FEMALE', genderVerified: true, dateOfBirth: '1999-04-12',
  nationality: 'LK', status: 'ACTIVE', verified: true, twoStep: false, roles: ['TRAVELLER'], permissions: [], isAdmin: false, isOwner: false,
}
export const DEMO_USER = demoTeam() ? TEAM_USER : demoDriver() ? DRIVER_USER : TRAVELLER
export const LIVE_TRIP = 'DEMO-HILLS'
export const OPEN_TRIP = 'DEMO-SOUTH'
export const JAPAN_TRIP = 'DEMO-JAPAN'

// The page is loaded again on the way in and out, so no real account data stays in memory
// side: nothing for the traveller, 'team' or 'driver'
export function startDemo(side = null) {
  try {
    sessionStorage.setItem(KEY, side || '1')
  } catch {
    return false
  }
  window.location.replace(side === 'team' ? '/admin' : side === 'driver' ? '/partner/today' : `/trips/${LIVE_TRIP}`)
  return true
}
export function stopDemo(to = '/') {
  try {
    for (const k of Object.keys(localStorage)) if (/^yaluwo\.packed\.DEMO-/.test(k)) localStorage.removeItem(k)
    sessionStorage.removeItem(KEY)
    sessionStorage.removeItem('yaluwo.medical')
  } catch {
    /* nothing to clear */
  }
  window.location.assign(to)
}

export class DemoRefusal extends Error {}

// Live events (chat answers, people moving on the map) take the place of the socket
const listeners = new Set()
export const onDemoEvent = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const emitDemo = (type, data) => listeners.forEach((l) => l(type, data))
