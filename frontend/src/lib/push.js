import { get, post } from '../api/client'

// Notifications on this phone or computer, also when Yaluwo is closed
const iPhone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
// yes | no | home: an iPhone allows it only after "Add to Home Screen"
export function pushSupport() {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'yes'
  return iPhone() && !navigator.standalone ? 'home' : 'no'
}
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
async function current() {
  if (pushSupport() !== 'yes') return null
  return (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null
}
export async function pushIsOn() {
  const device = Notification.permission === 'granted' && (await current())
  if (!device) return false
  await post('/me/push', device.toJSON()) // the person who is logged in now gets them
  return true
}

export async function pushOn() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked for this website. Allow them in the settings of your browser.')
  const worker = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'))
  await navigator.serviceWorker.ready
  const { key } = await get('/push/key')
  const device = (await worker.pushManager.getSubscription()) ?? (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }))
  await post('/me/push', device.toJSON())
}
// Also called before logging out, so the next person on this phone gets nothing of yours
export async function pushOff() {
  const device = await current().catch(() => null)
  if (!device) return
  await post('/me/push/off', { endpoint: device.endpoint }).catch(() => null)
  await device.unsubscribe().catch(() => null)
}
