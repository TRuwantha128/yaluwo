// How well two travel styles fit, 0 to 100. Things that cause most arguments on a trip weigh most.
// Answers next to each other (saver and mid-range) count for half: they can meet in the middle.
const RULES = {
  budget: { weight: 25, order: ['SAVER', 'MID', 'COMFORT'] },
  smoking: { weight: 20, order: ['NO', 'OUTSIDE_OK', 'YES'] },
  pace: { weight: 20, order: ['SLOW', 'BALANCED', 'PACKED'] },
  wake_time: { weight: 15, order: ['EARLY', 'NORMAL', 'LATE'] },
  drinking: { weight: 10, order: ['NO', 'SOMETIMES', 'YES'] },
  food: { weight: 10 },
}

function closeness(key, a, b) {
  if (a === b) return 1
  // Someone who eats anything fits everyone's table
  if (key === 'food') return a === 'ANYTHING' || b === 'ANYTHING' ? 0.7 : 0.2
  const gap = Math.abs(RULES[key].order.indexOf(a) - RULES[key].order.indexOf(b))
  return gap === 1 ? 0.5 : 0
}

export function pairScore(me, other) {
  let got = 0
  let of = 0
  const parts = {}
  for (const [key, { weight }] of Object.entries(RULES)) {
    if (!me?.[key] || !other?.[key]) continue
    parts[key] = closeness(key, me[key], other[key])
    got += weight * parts[key]
    of += weight
  }
  return of < 50 ? null : { score: Math.round((got / of) * 100), parts }
}

// Against the whole group: the organiser counts as much as everyone else together.
// Only topics come back, never who answered what. Smoking, drinking and food count in the score but are
// not named: with a single organiser that would tell a stranger's habits (or their religion).
const NAMED = ['budget', 'pace', 'wake_time']
export function groupMatch(me, organiser, others = []) {
  const lead = pairScore(me, organiser)
  const rest = others.map((o) => pairScore(me, o)).filter(Boolean)
  if (!lead && !rest.length) return null
  const mean = (list) => list.reduce((s, x) => s + x, 0) / list.length
  const all = [lead, ...rest].filter(Boolean)
  const score = lead && rest.length ? Math.round((lead.score + mean(rest.map((r) => r.score))) / 2) : Math.round(mean(all.map((r) => r.score)))
  const topics = NAMED.map((key) => [key, all.filter((r) => key in r.parts).map((r) => r.parts[key])]).filter(([, v]) => v.length).map(([key, v]) => [key, mean(v)])
  return { score, good: topics.filter(([, v]) => v >= 0.8).map(([k]) => k), talk: topics.filter(([, v]) => v < 0.5).map(([k]) => k) }
}

// What the trip is about against what I like. A trip lists its own subjects, so nobody's answers are shown.
// Habits cause the arguments, so they stay three quarters of the score.
export function withLikes(match, interests = [], tags = []) {
  const likes = tags.filter((t) => interests.includes(t))
  if (!match || !interests.length || !tags.length) return { match, likes }
  const fit = likes.length / Math.min(interests.length, tags.length)
  return { match: { ...match, score: Math.round(match.score * 0.75 + fit * 25) }, likes }
}
