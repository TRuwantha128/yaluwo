// Reads the total of a bill on this device. The photo is not sent anywhere for this.
const AMOUNT = /(?:\d{1,3}(?:[,. ]\d{3})+|\d+)(?:[.,]\d{1,2})?(?!\d)/g
const TOTAL = /\b(grand\s*total|net\s*(total|amount)|total\s*(due|amount|payable)?|amount\s*(due|payable)|bill\s*(total|amount)|to\s*pay|payable|balance\s*due)\b/i
const NOT = /\b(sub\s*-?\s*total|total\s*(items?|qty|quantity|pcs|discount|savings?)|cash|change|tender(ed)?|paid|card|visa|master|discount|tax|vat|service|points?|balance(?!\s*due))\b/i
const BEST = /\b(grand\s*total|net\s*(total|amount)|amount\s*(due|payable)|total\s*(due|payable)|balance\s*due|to\s*pay)\b/i

// "1,250.00", "1.250,00", "1 250" and "12500" are all numbers people print
export function toNumber(s) {
  let t = s.replace(/\s/g, '')
  const cents = t.match(/[.,](\d{1,2})$/)
  if (cents) t = `${t.slice(0, -cents[0].length).replace(/[.,]/g, '')}.${cents[1]}`
  else t = t.replace(/[.,]/g, '')
  return Number(t)
}
const clean = (l) => l.replace(/(?<=[\d.,])[oO](?=[\d.,oO]|\b)/g, '0').replace(/(?<=\d)\s*([.,])\s*(?=\d)/g, '$1')
// Dates, times and phone numbers are not prices
const noise = (l) => l.replace(/\d{1,4}[/-]\d{1,2}[/-]\d{1,4}|\d{1,2}:\d{2}(:\d{2})?|\b0\d{2}[ -]?\d{3}[ -]?\d{4}\b|\b\d{9,}\b|#\s*\d+/g, ' ')
const numbers = (l) => (noise(clean(l)).match(AMOUNT) ?? []).map(toNumber).filter((n) => n >= 1 && n < 1e8)

// { total, others, sure }: the best guess and up to three more, so that a person can choose
export function readBill(text) {
  const lines = String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  const found = []
  lines.forEach((l, i) => {
    if (!TOTAL.test(l) || NOT.test(l)) return
    // Sometimes the amount stands on the next line
    const n = numbers(l).at(-1) ?? (i + 1 < lines.length && !/[a-z]{3}/i.test(lines[i + 1]) ? numbers(lines[i + 1]).at(-1) : undefined)
    if (n) found.push({ n, rank: BEST.test(l) ? 2 : 1 })
  })
  const top = Math.max(0, ...found.map((x) => x.rank))
  const best = found.filter((x) => x.rank === top).sort((a, b) => b.n - a.n)[0]?.n
  // Without the word "total": prices have cents, the largest one is the best guess
  const priced = [...new Set(lines.filter((l) => !/\b(cash|tender(ed)?|change)\b/i.test(l)).flatMap((l) => (noise(clean(l)).match(AMOUNT) ?? []).filter((s) => /[.,]\d{2}$/.test(s) || /[,]\d{3}$/.test(s)).map(toNumber)))].sort((a, b) => b - a)
  const total = best ?? priced[0] ?? null
  return { total, sure: best !== undefined, others: priced.filter((n) => n !== total).slice(0, 3) }
}

// Dark letters on light paper, large enough to read, at most 1600 points wide
async function forReading(file) {
  const img = await createImageBitmap(file)
  const k = Math.min(1600 / img.width, 2600 / img.height, Math.max(1, 1100 / img.width))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  const g = c.getContext('2d')
  g.filter = 'grayscale(1) contrast(1.35)'
  g.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  return c
}
export async function scanBill(file, onStep) {
  const { createWorker } = await import('tesseract.js')
  const at = `${window.location.origin}/ocr`
  const worker = await createWorker('eng', 1, { workerPath: `${at}/worker.min.js`, corePath: `${at}/tesseract-core-simd-lstm.wasm.js`, langPath: at, gzip: true, workerBlobURL: false, logger: (m) => m.status === 'recognizing text' && onStep?.(Math.round(m.progress * 100)) })
  try {
    const picture = await forReading(file)
    await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }) // one block of lines: a bill
    const one = readBill((await worker.recognize(picture)).data.text)
    if (one.sure) return one
    await worker.setParameters({ tessedit_pageseg_mode: '4' })
    const two = readBill((await worker.recognize(picture)).data.text)
    return two.sure || !one.total ? two : one
  } finally {
    await worker.terminate()
  }
}
