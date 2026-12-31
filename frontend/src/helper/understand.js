import { DISTRICTS, PLACES, PLACE_BY_ID } from '../lib/places'
import { MONTHS } from './season'
import { toEnglish } from './local'

// Turns a sentence into facts: which places, what they like, how long, how many people, when.
export const clean = (s) => ` ${s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()} `

const ALIASES = {
  adams: ['sri pada', 'sripada', 'adams peak', 'adam peak'], nuwara: ['nuwara eliya', 'nuwaraeliya', 'little england'], 'nine-arch': ['nine arch', '9 arch', 'nine arches', 'ella bridge', 'demodara bridge'],
  sigiriya: ['lion rock', 'sigiriya rock'], 'temple-of-the-tooth': ['tooth temple', 'dalada maligawa', 'temple of the tooth', 'tooth relic'], horton: ['horton plains', 'worlds end', 'bakers falls'],
  trincomalee: ['trinco', 'nilaveli', 'uppuveli'], arugam: ['arugam bay', 'arugambay'], galle: ['galle fort', 'galle'], dambulla: ['dambulla'], anuradhapura: ['anuradhapura'], polonnaruwa: ['polonnaruwa'],
  peradeniya: ['peradeniya', 'botanical garden', 'botanical gardens'], sinharaja: ['sinharaja', 'rainforest'], pasikudah: ['pasikuda', 'passikudah'], yala: ['yala'], wilpattu: ['wilpattu'], udawalawe: ['udawalawe', 'uda walawe'],
  minneriya: ['minneriya', 'the gathering'], kumana: ['kumana'], bundala: ['bundala'], knuckles: ['knuckles'], nallur: ['nallur'], kelaniya: ['kelaniya'], muthurajawela: ['muthurajawela'], koneswaram: ['koneswaram'],
  'lotus-tower': ['lotus tower'], gangaramaya: ['gangaramaya'], tangalle: ['tangalle', 'tangalla'], hiriketiya: ['hiriketiya', 'hiri'], koggala: ['koggala'], belihuloya: ['belihuloya', 'belihul oya'], kitulgala: ['kitulgala'],
  dunhinda: ['dunhinda'], sembuwatta: ['sembuwatta'], baobab: ['baobab'], dondra: ['dondra'], batticaloa: ['batticaloa'], 'jaffna-fort': ['jaffna fort'], jaffna: ['jaffna'], mannar: ['mannar'],
}
const NAMES = PLACES.flatMap((p) => [clean(p.name).trim(), ...(ALIASES[p.id] ?? [])].map((n) => [n, p.id])).sort((a, b) => b[0].length - a[0].length)
const SINGLE = NAMES.filter(([n]) => !n.includes(' ') && n.length >= 5)

function near(a, b) {
  // One or two wrong letters still count: "sigirya", "mirrisa"
  const max = a.length >= 8 ? 2 : 1
  if (Math.abs(a.length - b.length) > max || a[0] !== b[0]) return false
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length] <= max
}

const INTERESTS = [
  ['Beach', /\b(beach|beaches|sea|swim|swimming|sand|coast|snorkel\w*|bay|sun)\b/],
  ['Surf', /\b(surf|surfing|waves?)\b/],
  ['Hiking', /\b(hik\w+|trek\w*|climb\w*|walks?|walking|peaks?|waterfalls?|view ?points?)\b/],
  ['Hills', /\b(hills?|mountains?|hill country|tea|cool air|upcountry)\b/],
  ['Wildlife', /\b(wildlife|safari|animals?|elephants?|leopards?|birds?|whales?|turtles?|dolphins?|national parks?|jungle|nature)\b/],
  ['Culture', /\b(cultur\w+|temples?|histor\w+|ancient|ruins|heritage|museums?|buddh\w+|hindu|kovil|forts?|kings?|statues?)\b/],
  ['Relaxed', /\b(relax\w*|quiet|calm|peaceful|chill|slow|honeymoon|romantic|famil\w+|kids|children|parents|lakes?)\b/],
  ['Train ride', /\b(trains?|railway)\b/],
  ['Photography', /\b(photo\w*|instagram\w*|sunrise|sunset|scenic|views?)\b/],
  ['Food', /\b(food|eat|restaurants?|cafes?|crab|street food)\b/],
  ['Nightlife', /\b(nightlife|part(y|ies)|bars?|clubs?)\b/],
  ['Adventure', /\b(adventur\w+|rafting|kite\w*|water sports?|camping|zip ?line)\b/],
]
const KIND_WORDS = [['beach', /\b(beach|beaches)\b/], ['wildlife', /\b(safari|national parks?|wildlife|elephants?|leopards?)\b/], ['hills', /\b(hills?|mountains?|waterfalls?|hill country)\b/], ['culture', /\b(temples?|ruins|ancient|forts?)\b/]]
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const n = (x) => NUM[x] ?? Number(x)
const N = '(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)'

export function understand(said) {
  const text = toEnglish(said)
  let t = clean(text)
  const full = t
  const found = []
  for (const [name, id] of NAMES) {
    const at = t.indexOf(` ${name} `)
    if (at >= 0) {
      if (!found.some((f) => f.id === id)) found.push({ id, at })
      t = t.slice(0, at + 1) + '#'.repeat(name.length) + t.slice(at + 1 + name.length)
    }
  }
  const districts = []
  for (const d of DISTRICTS) {
    const name = clean(d.name).trim()
    const at = full.indexOf(` ${name} district `)
    if (at >= 0 || t.includes(` ${name} `)) districts.push(d.id)
  }
  if (!found.length && !districts.length) {
    for (const w of t.split(' ').filter((x) => x.length >= 5)) {
      const hit = SINGLE.find(([name]) => near(w, name))
      if (hit && !found.some((f) => f.id === hit[1])) found.push({ id: hit[1], at: t.indexOf(w) })
    }
  }
  // "temples in Kandy" means the district, not only the town
  for (const f of found) {
    const d = DISTRICTS.find((x) => full.slice(f.at).startsWith(` ${clean(x.name).trim()} `) && / in$/.test(full.slice(0, f.at)))
    if (d && !districts.includes(d.id)) districts.push(d.id)
  }
  const words = t.replace(/#+/g, ' ')
  const places = found.sort((a, b) => a.at - b.at).map((f) => PLACE_BY_ID[f.id])

  let days = null
  const d = words.match(new RegExp(`\\b${N} ?(day|days|d)\\b`))
  const nights = words.match(new RegExp(`\\b${N} ?nights?\\b`))
  const weeks = words.match(new RegExp(`\\b(a|${N}) weeks?\\b`))
  if (d) days = n(d[1])
  else if (nights) days = n(nights[1]) + 1
  else if (weeks) days = (weeks[1] === 'a' ? 1 : n(weeks[2])) * 7
  else if (/\bweekend\b/.test(words)) days = 3
  const p = words.match(new RegExp(`\\b${N} (people|persons?|friends|of us|adults|seats|travellers|pax)\\b`)) ?? words.match(new RegExp(`\\bfor ${N}\\b(?! ?(day|night|week))`))
  const people = p ? n(p[1]) : null

  let month = null
  MONTHS.forEach((m, i) => {
    if (new RegExp(`\\b(${m.toLowerCase()}|${m.slice(0, 3).toLowerCase()}${i === 8 ? '|sept' : ''})\\b`).test(words) && !(i === 4 && !/\b(in|during|for|this|next|early|late) may\b/.test(words)) && !(i === 2 && /\bmar\b/.test(words) === false && !/\bmarch\b/.test(words))) month = i + 1
  })
  const now = new Date().getMonth() + 1
  if (/\bnext month\b/.test(words)) month = (now % 12) + 1
  else if (/\b(this month|now|today|this week|tomorrow)\b/.test(words)) month = month ?? now

  // "from Colombo" or "starting in Colombo" is where the trip begins
  const from = full.match(/\b(from|starting (?:in|at|from)|start (?:in|at|from)|leaving) (?=\S)/)
  let start = null
  if (from) {
    const at = from.index + from[0].length
    start = found.find((f) => Math.abs(f.at + 1 - at) <= 1)?.id ?? null
  }
  return {
    text, words, places, districts, days, people, month, start: start ? PLACE_BY_ID[start] : null,
    interests: INTERESTS.filter(([, re]) => re.test(words)).map(([k]) => k),
    kinds: KIND_WORDS.filter(([, re]) => re.test(words)).map(([k]) => k),
    coast: /\bsouth(ern)?\b/.test(words) ? 'south' : /\beast(ern)?\b/.test(words) ? 'east' : /\bnorth(ern)?\b/.test(words) ? 'north' : null,
  }
}
