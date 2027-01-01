// The world pages: the data is complete and the matches lead to real places of ours
import { expect, test } from 'vitest'
import { existsSync } from 'node:fs'
import MAP from '../src/data/worldMap.json'
import { THEMES } from '../src/data/worldThemes'
import { PLACE_BY_ID } from '../src/lib/places'
import { COUNTRIES, COUNTRY, SIDES, byKey, hoursFrom, kmFromColombo, pinAt, searchWorld } from '../src/lib/world'
import { fromLink, likeInSriLanka } from '../src/lib/myWorld'
import { easy, forTravellers, readPhoto } from '../src/lib/wiki'
import { tabOf } from '../src/pages/trip/TripTabs'

test('every country has a flag, names, a clock and places with a known feeling', () => {
  expect(COUNTRIES.length).toBe(196)
  expect(COUNTRY.LK).toBeUndefined()
  for (const c of COUNTRIES) {
    expect(existsSync(new URL(`../node_modules/flag-icons/flags/4x3/${c.cc.toLowerCase()}.svg`, import.meta.url)), c.cc).toBe(true)
    expect(Boolean(c.name && c.si && c.ta && c.capital && c.dial && c.money[0] && c.speaks.length), c.cc).toBe(true)
    expect(SIDES.some(([s]) => s === c.side), c.cc).toBe(true)
    expect(Number.isFinite(hoursFrom(c.tz)), c.cc).toBe(true)
    expect(Boolean(MAP.map[c.cc] ?? MAP.dots[c.cc]), c.cc).toBe(true)
    expect(c.places.length, c.cc).toBeGreaterThan(1)
    expect(new Set(c.places.map((p) => p.id)).size, c.cc).toBe(c.places.length)
    for (const p of c.places) expect(THEMES[p.theme], `${c.cc} ${p.name}`).toBeTruthy()
  }
})
test('every feeling leads to places in Sri Lanka', () => {
  for (const [t, x] of Object.entries(THEMES)) for (const id of x.like) expect(PLACE_BY_ID[id], `${t} ${id}`).toBeTruthy()
})
test('search finds countries and places, with or without accents', () => {
  expect(searchWorld('jap')[0].c.cc).toBe('JP')
  expect(searchWorld('machu')[0].p.cc).toBe('PE')
  expect(searchWorld('chateau de chi')[0].p.cc).toBe('CH')
  expect(searchWorld('ජපාන')[0].c.cc).toBe('JP')
})
test('a shared list keeps only real places, and becomes a trip in Sri Lanka', () => {
  const keys = fromLink('JP.mount-fuji,XX.nope,JP.mount-fuji,CH.matterhorn,<script>')
  expect(keys).toEqual(['JP.mount-fuji', 'CH.matterhorn'])
  const like = likeInSriLanka(keys.map(byKey))
  expect(like.length).toBe(4)
  expect(new Set(like.map((x) => x.place.id)).size).toBe(4)
})
test('time, distance and pins', () => {
  const winter = new Date('2027-01-15T12:00:00Z')
  expect([hoursFrom('Asia/Tokyo', winter), hoursFrom('Europe/Berlin', winter), hoursFrom('Asia/Kathmandu', winter)]).toEqual([3.5, -4.5, 0.25])
  expect(kmFromColombo([51.5, -0.12])).toBeGreaterThan(8500)
  const [x, y] = pinAt(MAP, 46.95, 7.45)
  const b = MAP.map.CH.b
  expect(x > b[0] && x < b[2] && y > b[1] && y < b[3]).toBe(true)
})
test('a photo needs a free licence, and the name never brings code with it', () => {
  globalThis.DOMParser ??= class { parseFromString(h) { return { body: { textContent: h.replace(/<[^>]+>/g, '') } } } }
  const page = { title: 'File:A.jpg', imagerepository: 'shared', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/960px-A.jpg', thumbwidth: 960, thumbheight: 640, descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.jpg', extmetadata: { Artist: { value: '<a href="javascript:alert(1)">Anna</a>' }, LicenseShortName: { value: 'CC BY 4.0' }, LicenseUrl: { value: 'javascript:alert(1)' } } }] }
  expect(readPhoto(page)).toMatchObject({ file: 'A.jpg', by: 'Anna', licence: 'CC BY 4.0', licenceUrl: null })
  expect(readPhoto({ ...page, imagerepository: 'local', imageinfo: [{ ...page.imageinfo[0], descriptionurl: 'https://en.wikipedia.org/wiki/File:A.jpg' }] })).toBe(null)
})
test('the gallery leaves out old pictures, maps and papers', () => {
  const ok = { file: 'Tower at night.jpg', w: 960, year: 2015, licence: 'CC BY 4.0' }
  expect(forTravellers(ok)).toBe(true)
  for (const x of [{ year: 1887 }, { file: 'Map of the tower.jpg' }, { file: 'Tower.svg' }, { w: 300 }, { year: null, licence: 'Public domain' }]) expect(forTravellers({ ...ok, ...x })).toBe(false)
})
test('the text is easy to read', () => {
  expect(easy('The Eiffel Tower ( EYE-fəl; French: Tour Eiffel [tuʁ ɛfɛl] ) is a tower (built in 1889).')).toBe('The Eiffel Tower is a tower (built in 1889).')
  expect(easy('Petra (Arabic: ٱلْبَتْرَاء, romanized: Al-Batrāʾ), known as Raqmu, is old.')).toBe('Petra, known as Raqmu, is old.')
})
test('links in messages open the right tab of the trip', () => {
  for (const [part, tab] of Object.entries({ pay: 'money', booking: 'plan', gather: 'today', requests: 'today', polls: 'group', story: 'photos', expenses: 'money', seats: 'group', guide: 'plan' })) expect(tabOf(part)).toBe(tab)
  expect(tabOf('nothing')).toBe(null)
})
