// The last answer stays on this phone: useful on a road without signal
const KEY = 'yaluwo.help'
export const HELP_KINDS = [['HOSPITAL', 'Hospitals'], ['POLICE', 'Police stations'], ['PHARMACY', 'Pharmacies']]
export const NO_NAME = { HOSPITAL: 'Hospital', POLICE: 'Police station', PHARMACY: 'Pharmacy' }
export function keepHelp(x) {
  try { localStorage.setItem(KEY, JSON.stringify(x)) } catch { /* private window */ }
}
export function lastHelp() {
  try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
}
export const helpName = (p, kind, lang) => (lang === 'si' ? p.nameSi : lang === 'ta' ? p.nameTa : null) ?? p.name ?? NO_NAME[kind]
// A phone number the way people in Sri Lanka read it
export const readPhone = (n) => (/^\+94\d{9}$/.test(n) ? `0${n.slice(3, 5)} ${n.slice(5, 8)} ${n.slice(8)}` : n)
export const directionsTo = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`
export const mapsSearch = (kind) => `https://www.google.com/maps/search/?api=1&query=${{ HOSPITAL: 'hospital', POLICE: 'police+station', PHARMACY: 'pharmacy' }[kind]}`
