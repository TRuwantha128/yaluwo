// "Put Yaluwo on the home screen". Chrome and Edge offer it by an event that comes early, so this file
// is loaded first (main.jsx). An iPhone has no such event: there people do it from the Share menu.
let offer = null
const listeners = new Set()
const tell = () => listeners.forEach((fn) => fn(installState()))
export const isIPhone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isPhone = () => isIPhone() || /Android|Mobi/.test(navigator.userAgent)
const installed = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
// open: it runs as an app now | ready: one button does it | iphone | other: from the browser's own menu
export const installState = () => (installed() ? 'open' : offer ? 'ready' : isIPhone() ? 'iphone' : 'other')
export function onInstall(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export async function install() {
  const e = offer
  if (!e) return false
  offer = null // it works only once
  await e.prompt()
  const { outcome } = await e.userChoice
  tell()
  return outcome === 'accepted'
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; tell() })
  window.addEventListener('appinstalled', () => { offer = null; tell() })
}
