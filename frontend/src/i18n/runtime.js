import { Fragment, createElement } from 'react'

// Languages. The source is English; src/i18n/si.json and ta.json hold { "English": "translation" }.
// scripts/i18n-babel.js turns mixed sentences into tx()/tt() calls, and src/i18n/jsx-runtime.js
// looks up plain text as it is drawn. A sentence without a translation shows in English.
// More languages come from the people who translate (/translate): their words live on the server and, once
// chosen, in this browser. de.json is a computer translation that people make better in the same way.
export const LANGS = [['en', 'English', 'EN'], ['si', 'සිංහල', 'සිං'], ['ta', 'தமிழ்', 'தமி'], ['de', 'Deutsch', 'DE']]
export const MACHINE = ['de'] // written by a computer, not yet read by a native speaker
const FILES = {
  si: () => [import('./si.json'), import('@fontsource-variable/noto-sans-sinhala')],
  ta: () => [import('./ta.json'), import('@fontsource-variable/noto-sans-tamil')],
  de: () => [import('./de.json')],
}
const KEY = 'yaluwo.lang'
const WORDS_KEY = 'yaluwo.words' // { code, name, rtl, v, words } of the chosen language
const BASE = `${(import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '')}/api/v1`
const builtIn = (id) => LANGS.some(([x]) => x === id)
function saved() {
  try {
    return JSON.parse(localStorage.getItem(WORDS_KEY) ?? 'null')
  } catch {
    return null
  }
}

function initial() {
  try {
    const asked = new URLSearchParams(window.location.search).get('lang')
    const last = localStorage.getItem(KEY)
    const has = (id) => id && (builtIn(id) || saved()?.code === id)
    if (has(asked)) {
      localStorage.setItem(KEY, asked)
      return asked
    }
    if (has(last)) return last
  } catch {
    /* storage blocked: English */
  }
  return 'en'
}
export const lang = typeof window === 'undefined' ? 'en' : initial()
const own = typeof window === 'undefined' || lang === 'en' ? null : saved()
// The language of this page when it is not one of ours: [code, name, short]
export const NOW = LANGS.find(([id]) => id === lang) ?? [lang, own?.name ?? lang, /^[a-z]{2,3}$/.test(lang) ? lang.toUpperCase() : (own?.name ?? lang).slice(0, 3)]
// For dates, numbers and voices. A language that the browser does not know gets English dates.
const knows = (id) => { try { return Intl.DateTimeFormat.supportedLocalesOf([id]).length > 0 } catch { return false } }
export const LOCALE = { en: 'en-GB', si: 'si-LK', ta: 'ta-LK', de: 'de-DE' }[lang] ?? (knows(lang) ? `${lang}-u-nu-latn` : 'en-GB')
export const VOICE = knows(lang) || builtIn(lang) ? LOCALE.replace(/-u-.*/, '') : 'en-GB' // for speaking and listening
let words = null

const askWords = async (code) => {
  const res = await fetch(`${BASE}/languages/${encodeURIComponent(code)}/words`, { signal: AbortSignal.timeout(90000) })
  if (!res.ok) throw new Error('No words')
  return res.json()
}
const keepWords = (w) => localStorage.setItem(WORDS_KEY, JSON.stringify({ code: w.code, name: w.name, rtl: w.rtl, v: w.v, words: w.words }))

// Before the first drawing: get the words and the letters of the chosen language, nothing for English
export async function loadLanguage() {
  document.documentElement.lang = lang
  if (lang === 'en') return
  const mine = own?.code === lang ? own : null
  if (mine?.rtl) document.documentElement.dir = 'rtl'
  try {
    const [w] = FILES[lang] ? await Promise.all(FILES[lang]()) : [{ default: {} }]
    words = { ...w.default, ...mine?.words }
  } catch {
    document.documentElement.lang = 'en'
  }
  // What people improved since the last visit is there the next time: the page never waits for it
  setTimeout(() => askWords(lang).then((x) => (x.v === mine?.v || !Object.keys(x.words).length ? null : keepWords(x))).catch(() => null), 6000)
}
// A language of the people: first its words, then the page in it. Says false when they cannot be loaded.
export async function setLanguage(id) {
  if (!builtIn(id)) {
    try {
      keepWords(await askWords(id))
    } catch {
      return false
    }
  }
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
  return true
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
