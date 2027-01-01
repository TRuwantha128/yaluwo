// The secret part of a private trip's link. Kept for this tab, so it survives logging in.
const name = (code) => `yaluwo.key.${String(code).toUpperCase()}`
export function keyOf(code) {
  const asked = new URLSearchParams(window.location.search).get('key')
  const here = window.location.pathname.toUpperCase().startsWith(`/TRIPS/${String(code).toUpperCase()}`)
  try {
    if (asked && here) sessionStorage.setItem(name(code), asked)
    return (here && asked) || sessionStorage.getItem(name(code)) || undefined
  } catch {
    return (here && asked) || undefined
  }
}
// The address to send to friends
export function tripUrl(trip) {
  const key = trip.private ? trip.joinKey ?? keyOf(trip.code) : null
  return `${window.location.origin}/trips/${trip.code}${key ? `?key=${encodeURIComponent(key)}` : ''}`
}
