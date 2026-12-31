// Lists every sentence on the site: node scripts/i18n-extract.mjs [missing]
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { transformSync } from '@babel/core'
import plugin from './i18n-babel.js'

const root = new URL('../src/', import.meta.url).pathname
const files = readdirSync(root, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/^(i18n|data)\/|districtShapes|CaptureTest/.test(f))
const found = new Map()
for (const f of files) {
  transformSync(readFileSync(join(root, f), 'utf8'), { filename: f, babelrc: false, configFile: false, parserOpts: { plugins: ['jsx'] }, plugins: [[plugin, { collect: (key) => key && !found.has(key) && found.set(key, f) }]] })
}
export { found }
if (process.argv[1].endsWith('i18n-extract.mjs')) {
  const by = {}
  let words = 0
  const have = process.argv[2] === 'missing' && existsSync(join(root, 'i18n/si.json')) ? JSON.parse(readFileSync(join(root, 'i18n/si.json'), 'utf8')) : {}
  for (const [k, f] of found) if (!have[k]) { (by[f] ??= []).push(k); words += k.split(/\s+/).length }
  if (process.argv[3]) for (const [f, ks] of Object.entries(by)) { if (new RegExp(process.argv[3]).test(f)) { console.log(`# ${f}`); ks.forEach((k) => console.log(k)) } }
  else { for (const [f, ks] of Object.entries(by)) console.log(String(ks.length).padStart(4), String(ks.join(' ').split(/\s+/).length).padStart(5), f); console.log([...found.keys()].filter((k) => !have[k]).length, 'sentences', words, 'words') }
}
