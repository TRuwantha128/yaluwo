import { useSyncExternalStore } from 'react'
import { get } from '../api/client'

// Prices in the visitor's own money, next to the rupees. Only to get a feeling: everyone pays in rupees.
export const CURRENCIES = [['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'British pound'], ['AUD', 'Australian dollar'], ['CAD', 'Canadian dollar'], ['INR', 'Indian rupee'], ['CNY', 'Chinese yuan'], ['JPY', 'Japanese yen'], ['CHF', 'Swiss franc'], ['SGD', 'Singapore dollar'], ['AED', 'UAE dirham'], ['RUB', 'Russian rouble'], ['KRW', 'Korean won'], ['MYR', 'Malaysian ringgit']]
export const SOURCE = 'https://www.exchangerate-api.com'
const KEY = 'yaluwo.currency'
const read = () => { try { const c = localStorage.getItem(KEY); return CURRENCIES.some(([x]) => x === c) ? c : '' } catch { return '' } }
let state = { code: read(), rates: null }
let asked = false
const listeners = new Set()
const change = (next) => { state = { ...state, ...next }; listeners.forEach((l) => l()) }
function load(always) {
  if (asked || (!always && !state.code)) return
  asked = true
  get('/rates').then((r) => change({ rates: r.rates })).catch(() => { asked = false })
}
export function setCurrency(code) {
  try { code ? localStorage.setItem(KEY, code) : localStorage.removeItem(KEY) } catch { /* only for this visit */ }
  change({ code })
  load()
}
export function useCurrency() {
  load()
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
}
// Some gates ask for dollars
export function useRates() {
  load(true)
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state.rates)
}
// 10500 rupees -> "$31". Round numbers, because it is only about that much.
export function inMoney(rupees, code, rate) {
  const n = Number(rupees) * rate
  const step = n >= 1000 ? 10 : 1
  const x = n < 3 ? Math.round(n * 10) / 10 : Math.round(n / step) * step
  return new Intl.NumberFormat('en', { style: 'currency', currency: code, minimumFractionDigits: 0, maximumFractionDigits: n < 3 ? 1 : 0 }).format(x)
}
// What somebody really paid: every cent of it
export function paidIn(amount, code) {
  const whole = Number.isInteger(Number(amount))
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: code, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(amount) } catch { return `${amount} ${code}` }
}
