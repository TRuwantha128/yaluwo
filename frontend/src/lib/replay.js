import { dayPlaces } from './rain'

// The steps of a trip that plays again: wait at a stop (with its photos), then drive to the next one
export function steps({ stops, photos = [], calm = false }) {
  const days = dayPlaces(stops)
  const out = []
  stops.forEach((s, i) => {
    const here = days.flatMap((d, n) => (d === s ? [n + 1] : []))
    const pics = photos.filter((p) => here.includes(p.day) || (i === stops.length - 1 && p.day > days.length))
    out.push({ kind: 'stop', stop: i, days: here, photos: pics, ms: Math.max(2200, pics.length * 2000) })
    if (i < stops.length - 1) out.push({ kind: 'drive', stop: i, photos: [], ms: calm ? 1 : 2600 })
  })
  let at = 0
  return out.map((x) => { const from = at; at += x.ms; return { ...x, from } })
}
export const lengthOf = (list) => { const x = list.at(-1); return x ? x.from + x.ms : 0 }
export function stepAt(list, t) {
  const x = list.findLast((s) => s.from <= t) ?? list[0]
  return { ...x, part: Math.min(1, (t - x.from) / x.ms) }
}

// The drawn line with the share of the way at each stop, so the van is at the stop when the list says so
export function measure(pts, stopPts) {
  const sums = [0]
  for (let i = 1; i < pts.length; i++) sums.push(sums[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = sums.at(-1) || 1
  let from = 0
  const marks = stopPts.map((s, n) => {
    if (n === 0) return 0
    if (n === stopPts.length - 1) return 1
    let best = from
    let far = Infinity
    for (let i = from; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - s[0], pts[i][1] - s[1]); if (d < far - 1e-9) { far = d; best = i } }
    from = best
    return sums[best] / total
  })
  const point = (share) => {
    const want = share * total
    const i = Math.max(1, sums.findIndex((x) => x >= want))
    const [a, b] = [pts[i - 1], pts[i] ?? pts[i - 1]]
    const k = (want - sums[i - 1]) / ((sums[i] ?? want) - sums[i - 1] || 1)
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }
  return { marks, point }
}
