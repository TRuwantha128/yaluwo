import { distanceKm } from './places'

// The shortest order of the stops. The first and the last stop stay where they are:
// that is where people meet and where they need to be at the end.
const length = (list) => list.slice(1).reduce((sum, p, i) => sum + distanceKm(list[i], p), 0)

export function shorterOrder(stops) {
  if (stops.length < 4) return null
  const now = length(stops)
  let best = stops
  let km = now
  const [first, last] = [stops[0], stops.at(-1)]
  const middle = stops.slice(1, -1)
  if (middle.length <= 7) {
    // Few enough to try every order
    const walk = (done, left, sofar) => {
      if (sofar >= km) return
      if (!left.length) {
        const all = sofar + distanceKm(done.at(-1), last)
        if (all < km) { km = all; best = [...done, last] }
        return
      }
      left.forEach((p, i) => walk([...done, p], left.filter((_, n) => n !== i), sofar + distanceKm(done.at(-1), p)))
    }
    walk([first], middle, 0)
  } else {
    // Many stops: turn parts of the route around for as long as that makes it shorter
    let better = true
    while (better) {
      better = false
      for (let i = 1; i < best.length - 2; i++) {
        for (let j = i + 1; j < best.length - 1; j++) {
          const next = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)]
          const l = length(next)
          if (l < km - 0.01) { best = next; km = l; better = true }
        }
      }
    }
  }
  // Roads are longer than straight lines; a small gain is not worth changing the plan for
  const saved = (now - km) * 1.35
  return saved > 10 && saved / (now * 1.35) > 0.05 ? { stops: best, saved: Math.round(saved / 5) * 5 } : null
}
