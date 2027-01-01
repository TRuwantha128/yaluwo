import { useSyncExternalStore } from 'react'
import { THEMES } from '../data/worldThemes'
import { PLACE_BY_ID } from './places'
import { byKey, placeKey } from './world'

// Places in the world that somebody dreams about. The list stays on this phone; a link holds a copy to send.
const KEY = 'yaluwo.world'
const MOST = 40
const read = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(x) ? x.filter(byKey).slice(0, MOST) : [] } catch { return [] } }
let list = read()
const listeners = new Set()
const write = (next) => { list = next.slice(0, MOST); try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* only for this visit */ } listeners.forEach((l) => l()) }
export const myWorld = { toggle: (p) => { const k = placeKey(p); write(list.includes(k) ? list.filter((x) => x !== k) : [...list, k]) }, add: (keys) => write([...new Set([...list, ...keys.filter(byKey)])]) }
export const useMyWorld = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => list)
export const listLink = (keys) => `${window.location.origin}/world/list?p=${keys.join(',')}`
export const fromLink = (text) => [...new Set(String(text ?? '').split(',').filter(byKey))].slice(0, MOST)

// What the list says somebody likes, turned into a trip that Yaluwo can really make: Colombo first, then the best matches
export function likeInSriLanka(places, most = 4) {
  const count = {}
  for (const p of places) count[p.theme] = (count[p.theme] ?? 0) + 1
  const themes = Object.entries(count).sort((a, b) => b[1] - a[1]).map(([t]) => t)
  const out = []
  for (let round = 0; out.length < most && round < 4; round++) for (const t of themes) {
    const id = THEMES[t]?.like.filter((x) => PLACE_BY_ID[x])[round]
    if (id && out.length < most && !out.some((x) => x.place.id === id)) out.push({ place: PLACE_BY_ID[id], theme: t })
  }
  return out
}
