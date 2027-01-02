import { readFileSync } from 'node:fs'

// Every English text of the website: [id, text, careful]. Made by frontend/scripts/i18n-build.mjs.
// careful: safety, money or the law. A wrong word there can hurt somebody, so only a trusted person lets it through.
export const WORDS = JSON.parse(readFileSync(new URL('../data/words.json', import.meta.url), 'utf8')).map(([id, text, careful]) => ({ id, text, careful: Boolean(careful) }))
export const WORD = new Map(WORDS.map((w) => [w.id, w]))
const holes = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join(' ')

// What is wrong with a translation, in words for the person who wrote it. null: nothing.
export function wrongWith(word, text) {
  if (holes(word.text) !== holes(text)) return holes(word.text) ? `Keep ${holes(word.text)} in your text, each one once. A name or a number goes there.` : 'Please leave out the signs { and }.'
  if (text.length > word.text.length * 4 + 40) return 'This is much longer than the English text. It will not fit on the page.'
  if (/[<>]|https?:|www\./i.test(text) && !/[<>]|https?:|www\./i.test(word.text)) return 'Please leave out links.'
  const digits = (s) => (s.normalize('NFKC').match(/\d{3,}/g) ?? []).sort().join()
  // 119 must stay 119, and Rs 100,000 must not lose a zero
  if (digits(word.text.replace(/\{\d+\}/g, '')) && digits(text.replace(/\{\d+\}/g, '')) !== digits(word.text.replace(/\{\d+\}/g, ''))) return 'The numbers must be the same as in the English text, in the figures 0 to 9.'
  return null
}
