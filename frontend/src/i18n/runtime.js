import { Fragment, createElement } from 'react'

// Languages. The source is English; src/i18n/si.json and ta.json hold { "English": "translation" }.
// scripts/i18n-babel.js turns mixed sentences into tx()/tt() calls, and src/i18n/jsx-runtime.js
// looks up plain text as it is drawn. A sentence without a translation shows in English.
export const LANGS = [['en', 'English', 'EN'], ['si', 'සිංහල', 'සිං'], ['ta', 'தமிழ்', 'தமி']]
const KEY = 'yaluwo.lang'

function initial() {
  try {
    const asked = new URLSearchParams(window.location.search).get('lang')
    const saved = localStorage.getItem(KEY)
    if (LANGS.some(([id]) => id === asked)) {
      localStorage.setItem(KEY, asked)
      return asked
    }
    if (LANGS.some(([id]) => id === saved)) return saved
  } catch {
    /* storage blocked: English */
  }
  return 'en'
}
export const lang = typeof window === 'undefined' ? 'en' : initial()
export const LOCALE = { en: 'en-GB', si: 'si-LK', ta: 'ta-LK' }[lang]
let words = null

// Before the first drawing: get the words and the letters of the chosen language, nothing for English
export async function loadLanguage() {
  document.documentElement.lang = lang
  if (lang === 'en') return
  try {
    const [w] = await Promise.all(lang === 'si'
      ? [import('./si.json'), import('@fontsource-variable/noto-sans-sinhala')]
      : [import('./ta.json'), import('@fontsource-variable/noto-sans-tamil')])
    words = w.default
  } catch {
    document.documentElement.lang = 'en'
  }
}
export function setLanguage(id) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* only for this visit, through the address */
  }
  const url = new URL(window.location.href)
  url.searchParams.delete('lang')
  if (localStorage.getItem(KEY) !== id) url.searchParams.set('lang', id)
  window.history.replaceState(null, '', url)
  window.location.reload()
}

const find = (key) => (words && Object.hasOwn(words, key) ? words[key] : undefined)
// Plain text: keeps the spaces around it
export function tr(value) {
  if (!words || typeof value !== 'string') return value
  const key = value.trim()
  const hit = key && find(key)
  // A help article: line by line, with "- " in front of list lines left alone
  if (hit === undefined && key.includes('\n')) return value.split('\n').map((l) => l.replace(/^(\s*(?:- )?)(.+)$/, (_, a, b) => a + (find(b.trim()) ?? b))).join('\n')
  return hit === undefined || hit === '' ? value : value.replace(key, () => hit)
}
const edges = (key) => [key.match(/^\s*/)[0], key.match(/\s*$/)[0]]
// `Day {0}` with values
export function tt(key, values) {
  // "{0}: {1}" has nothing to translate itself, only its values
  const text = find(key.trim()) ?? (words && !/\p{L}/u.test(key.replace(/\{\d+\}/g, '')) ? key.trim() : undefined)
  const [a, b] = edges(key)
  return (text === undefined ? key : a + text + b).replace(/\{(\d+)\}/g, (_, n) => (text === undefined ? String(values[n]) : String(tr(values[n]))))
}
// A sentence with elements inside it
export function tx(key, values) {
  const text = find(key.trim())
  const [a, b] = edges(key)
  const parts = (text === undefined ? key : a + text + b).split(/\{(\d+)\}/).map((p, i) => (i % 2 ? tr(values[p]) : p)).filter((p) => p !== '')
  return createElement(Fragment, null, ...parts)
}

// Sentences from the server already hold names and numbers ("Asha joined the trip."). Find the sentence they came from.
let shapes = null
export function trServer(value) {
  if (!words || typeof value !== 'string' || !value.trim()) return value
  const key = value.trim()
  if (find(key)) return tr(value)
  shapes ??= Object.keys(words).filter((k) => /\{0\}/.test(k) && k.replace(/\{\d+\}/g, '').replace(/[^\p{L}]/gu, '').length >= 6)
    .sort((a, b) => b.replace(/\{\d+\}/g, '').length - a.replace(/\{\d+\}/g, '').length)
    .map((k) => [k, [...k.matchAll(/\{(\d+)\}/g)].map((m) => m[1]), new RegExp(`^${k.trim().split(/\{\d+\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`, 's')])
  for (const [k, order, re] of shapes) {
    const m = re.exec(key)
    if (m) return tt(k, order.reduce((v, n, i) => { v[n] = m[i + 1]; return v }, []))
  }
  return value
}
