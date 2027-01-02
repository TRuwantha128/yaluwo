// Every link that the server puts in a message opens a page that exists
import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const files = readdirSync(new URL('../../backend/src/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js'))
const pages = [
  ...[...read('../src/App.jsx').matchAll(/<Route path="([^"*]+)"/g)].map((m) => m[1]),
  '/admin',
  ...[...read('../src/pages/admin/AdminArea.jsx').matchAll(/<Route path="([^"*]+)"/g)].map((m) => `/admin/${m[1]}`),
].map((p) => new RegExp(`^${p.replace(/:\w+\??/g, '[^/]+')}$`))
const parts = read('../src/pages/trip/TripTabs.jsx')

test('links in messages open a real page, and the right part of a trip', () => {
  const links = files.flatMap((f) => [...read(`../../backend/src/${f}`).matchAll(/\blink: [`'](\/[^`'\n]*)[`']/g)].map((m) => [f, m[1]]))
  expect(links.length).toBeGreaterThan(60)
  const wrong = links.filter(([, link]) => {
    const [path, part] = link.replace(/\$\{[^}]+\}/g, 'X').split('#')
    const page = path.split('?')[0]
    return !pages.some((p) => p.test(page)) || (page === '/trips/X' && part && !parts.includes(`'${part}'`))
  })
  expect(wrong).toEqual([])
})
