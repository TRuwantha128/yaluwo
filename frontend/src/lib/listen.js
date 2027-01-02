// The best voice for a language: the same country first, then any voice of that language
const bare = (l) => String(l).replace('_', '-').toLowerCase()
export function pickVoice(voices, want) {
  const w = bare(want)
  const same = voices.filter((v) => bare(v.lang).split('-')[0] === w.split('-')[0])
  return same.find((v) => bare(v.lang) === w && v.localService) ?? same.find((v) => bare(v.lang) === w) ?? same.find((v) => v.localService) ?? same[0] ?? null
}
// Some phones stop after about fifteen seconds of one text, so it is read sentence by sentence
export function inPieces(text, max = 180) {
  const out = []
  for (const s of String(text).replace(/\s+/g, ' ').trim().match(/[^.!?।]+[.!?।]*\s*/g) ?? []) {
    let rest = s.trim()
    while (rest.length > max) {
      const cut = Math.max(rest.lastIndexOf(', ', max), 0) || Math.max(rest.lastIndexOf(' ', max), 0) || max
      out.push(rest.slice(0, cut + 1).trim())
      rest = rest.slice(cut + 1).trim()
    }
    if (rest) out.push(rest)
  }
  return out
}
