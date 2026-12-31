// Runs in its own short-lived process (services/identity.js starts it), so the memory the
// models need is given back and the API never stops answering while it works.
// Everything happens on this server: no photo is sent to another company.
//
// In:  { kind: 'faces', selfie, left, right, card } or { kind: 'text', card }  (file paths)
// Out: { result }  (numbers and booleans, or the words on the card; no face data is kept)
import { createRequire } from 'node:module'
import path from 'node:path'
import sharp from 'sharp'

const require = createRequire(import.meta.url)
let faceapi
let tf
sharp.cache(false)
sharp.concurrency(1)

async function loadModels() {
  faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js')
  const wasm = require('@tensorflow/tfjs-backend-wasm')
  tf = faceapi.tf
  wasm.setWasmPaths(path.join(path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm/package.json')), 'dist') + path.sep)
  wasm.setThreadsCount?.(1)
  await tf.setBackend('wasm')
  await tf.ready()
  const dir = path.join(path.dirname(require.resolve('@vladmandic/face-api/package.json')), 'model')
  await faceapi.nets.tinyFaceDetector.loadFromDisk(dir)
  await faceapi.nets.faceLandmark68Net.loadFromDisk(dir)
  await faceapi.nets.faceRecognitionNet.loadFromDisk(dir)
}

const load = (file) => sharp(file, { limitInputPixels: 60_000_000 }).rotate().removeAlpha().toColourspace('srgb')

async function toTensor(image) {
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
  return tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3], 'int32')
}

// The largest face in the picture, as fractions of it. The photo on an ID card is small, so
// after the whole picture each part of it is searched larger (cheaper than a bigger model input).
const WHOLE = [[0, 0, 1, 1]]
const PARTS = [[0, 0, 1, 1], [0, 0, 0.6, 1], [0.4, 0, 0.6, 1], [0, 0.15, 0.45, 0.8], [0.55, 0.15, 0.45, 0.8]]
async function findFace(file, onCard) {
  const { width: W, height: H } = (await load(file).toBuffer({ resolveWithObject: true })).info
  for (const threshold of [0.5, 0.3]) {
    for (const [px, py, pw, ph] of onCard ? PARTS : WHOLE) {
      const area = { left: Math.floor(px * W), top: Math.floor(py * H), width: Math.floor(pw * W), height: Math.floor(ph * H) }
      const x = await toTensor(sharp(await load(file).toBuffer()).extract(area).resize(640, 640, { fit: 'inside' }))
      const [h, w] = x.shape
      const all = await faceapi.detectAllFaces(x, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: threshold }))
      x.dispose()
      if (!all.length) continue
      const big = all.sort((a, b) => b.box.area - a.box.area)[0].box
      return {
        x: px + (big.x / w) * pw, y: py + (big.y / h) * ph, width: (big.width / w) * pw, height: (big.height / h) * ph,
        others: all.filter((f) => f.box.area > big.area * 0.35).length - 1,
      }
    }
  }
  return null
}

// Cut the face out of the full-size photo, then read its landmarks and its descriptor
async function readFace(file, onCard = false) {
  const found = await findFace(file, onCard)
  if (!found) return null
  // Work on a copy of at most 1800 px: enough for a small ID photo, light on memory
  const { data, info } = await load(file).resize(1800, 1800, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 95 }).toBuffer({ resolveWithObject: true })
  const side = Math.round(Math.min(Math.max(found.width * info.width, found.height * info.height) * 1.7, info.width, info.height))
  const start = (centre, size) => Math.round(Math.min(Math.max(0, centre * size - side / 2), size - side))
  const face = sharp(data).extract({ left: start(found.x + found.width / 2, info.width), top: start(found.y + found.height / 2, info.height), width: side, height: side }).resize(320, 320)
  const x = await toTensor(face)
  const r = await faceapi.detectSingleFace(x, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.2 })).withFaceLandmarks().withFaceDescriptor()
  x.dispose()
  if (!r) return null
  const p = r.landmarks.positions
  // Where the nose sits between the two sides of the jaw: 0.5 looking straight on
  const turn = (p[30].x - p[0].x) / (p[16].x - p[0].x)
  return { descriptor: r.descriptor, turn, pixels: Math.round(found.width * info.width), others: found.others }
}

const distance = (a, b) => (a && b ? Math.round(faceapi.euclideanDistance(a.descriptor, b.descriptor) * 1000) / 1000 : null)
const brief = (f) => (f ? { found: true, turn: Math.round(f.turn * 100) / 100, pixels: f.pixels, others: f.others } : { found: false })

async function readCard(file) {
  const { createWorker, PSM } = require('tesseract.js')
  const lang = path.join(path.dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int')
  const image = (o) => load(file).resize({ width: 1500 }).greyscale().normalise().sharpen(o).png().toBuffer()
  const worker = await createWorker('eng', 1, { langPath: lang, gzip: true, cacheMethod: 'none' })
  try {
    const picture = await image({ sigma: 1 })
    const words = []
    for (const psm of [PSM.SPARSE_TEXT, PSM.AUTO]) {
      await worker.setParameters({ tessedit_pageseg_mode: psm })
      words.push((await worker.recognize(picture)).data.text)
    }
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, tessedit_char_whitelist: '0123456789VX' })
    words.push((await worker.recognize(picture)).data.text)
    return words.join('\n')
  } finally {
    await worker.terminate()
  }
}

const jobs = {
  async faces({ selfie: s, left: l, right: r, card: c }) {
    await loadModels()
    const selfie = await readFace(s)
    const card = await readFace(c, true)
    const left = l ? await readFace(l) : null
    const right = r ? await readFace(r) : null
    return {
      selfie: brief(selfie), card: brief(card), left: brief(left), right: brief(right),
      cardDistance: distance(selfie, card), leftDistance: distance(selfie, left), rightDistance: distance(selfie, right),
    }
  },
  text: ({ card }) => readCard(card),
}

process.on('message', async (job) => {
  const out = {}
  try {
    out.result = await jobs[job.kind](job)
  } catch (e) {
    out.error = e.message
  }
  out.memoryMb = Math.round(process.resourceUsage().maxRSS / 1024)
  process.send(out, () => process.exit(0))
})
