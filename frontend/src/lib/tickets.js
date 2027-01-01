import { useSyncExternalStore } from 'react'
import { TICKETS } from '../data/tickets.js'

// What the entrance tickets of a route cost one adult
export const ticketFor = (id) => TICKETS[id] ?? null
// { rs } when it can be said in rupees, { usd } without today's rate, null when the price is not known
export function priceOf(t, who, usdRate) {
  if (who === 'LK') return t.lk === null ? null : { rs: t.lk }
  if (t.fx.rs) return { rs: t.fx.rs }
  return usdRate ? { rs: Math.round(t.fx.usd / usdRate / 10) * 10 } : { usd: t.fx.usd }
}
export function ticketsOf(ids, who, usdRate) {
  const seen = new Set()
  const rows = []
  for (const id of ids) {
    const t = ticketFor(id)
    if (!t || seen.has(t.key ?? id)) continue
    seen.add(t.key ?? id)
    rows.push({ id, ...t, price: priceOf(t, who, usdRate) })
  }
  return { rows, total: rows.reduce((n, r) => n + (r.price?.rs ?? 0), 0), unknown: rows.filter((r) => !r.price?.rs && r.price?.rs !== 0).length }
}

// "I am from Sri Lanka" stays on this phone
const KEY = 'yaluwo.tickets'
const read = () => { try { return localStorage.getItem(KEY) === 'FX' ? 'FX' : 'LK' } catch { return 'LK' } }
let who = read()
const listeners = new Set()
export function setWho(x) {
  who = x
  try { localStorage.setItem(KEY, x) } catch { /* only for this visit */ }
  listeners.forEach((l) => l())
}
export const useWho = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => who)
