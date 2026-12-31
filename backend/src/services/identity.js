import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { addMinutes, now } from '../lib/time.js'
import { decrypt } from '../lib/crypto.js'
import { parseNic } from '../lib/nic.js'
import { settings } from './settings.js'
import { filePath } from './files.js'
import { adminIds, notify, pingAdmins } from './notify.js'
import { audit } from './audit.js'
import { approveVerification } from './verifications.js'

// Automatic ID check: is this the same person as on the card, is it a live person, and does
// the card carry the number and name that were typed in?
//   every check passes  -> approved at once (setting accounts.auto_approve_match)
//   anything unsure     -> a person on the team decides, with the results beside the photos
// A machine never rejects anyone: an old ID photo often looks different.
const WORKER = fileURLToPath(new URL('../workers/identity.js', import.meta.url))
const TIMEOUT = 4 * 60 * 1000

function runWorker(job) {
  return new Promise((resolve, reject) => {
    const child = fork(WORKER, [], { env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, NODE_ENV: process.env.NODE_ENV }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
    let err = ''
    child.stderr.on('data', (d) => (err = (err + d).slice(-500)))
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT)
    let done = false
    child.once('message', (m) => {
      done = true
      resolve(m)
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      clearTimeout(timer)
      if (!done) reject(new Error(`The check stopped (${signal ?? code}). ${err}`))
    })
    child.send(job)
  })
}
// Faces first, then the words on the card: two small processes, one after the other,
// need far less memory than one that does both
async function runChecks({ readText, ...job }) {
  const errors = []
  const step = async (kind) => {
    const r = await runWorker({ kind, ...job }).catch((e) => ({ error: e.message }))
    if (r.error) errors.push(`${kind}: ${r.error}`)
    return r.result ?? null
  }
  return { faces: await step('faces'), text: readText ? await step('text') : null, errors }
}
let runner = runChecks
export const setIdentityRunner = (fn) => (runner = fn ?? runChecks) // tests

// Face distance (0 = same photo, about 0.6 = the line between people) as an easy percentage:
// 0.45 is 84%, 0.50 is 75%, 0.60 is 50%, 0.70 is 25%
export const matchPercent = (d) => (d == null ? null : Math.round(100 / (1 + Math.exp((d - 0.6) * 11))))

// ---------- Reading the card ----------
export function numberOnCard(text, typed) {
  if (!text) return { ok: null, note: 'The number on the card could not be read' }
  const clean = text.toUpperCase().replace(/[^0-9VX\n]/g, '')
  const lines = clean.split('\n')
  const found = lines.flatMap((l) => l.match(/\d{12}|\d{9}[VX]/g) ?? [])
  if (found.includes(typed)) return { ok: true, note: 'The number on the card is the number that was typed' }
  // Another complete, valid NIC number was read clearly more than once: probably a different card
  const other = found.find((n) => parseNic(n).valid && found.filter((x) => x === n).length > 1)
  if (other) return { ok: false, note: `The card seems to say ••••${other.slice(-4)}, not the number that was typed` }
  return { ok: null, note: 'The number on the card could not be read clearly' }
}

const oneLetterOff = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
}
export function nameOnCard(text, fullName) {
  const words = String(text ?? '').toUpperCase().match(/[A-Z]{3,}/g) ?? []
  const names = fullName.toUpperCase().match(/[A-Z]{3,}/g) ?? []
  if (!names.length) return { ok: null, note: 'The name could not be compared' }
  const hits = names.filter((n) => words.some((w) => w === n || (n.length >= 6 && oneLetterOff(w, n))))
  // At least two names (or the only one) must be on the card
  if (hits.length >= Math.min(2, names.length)) return { ok: true, note: `Found on the card: ${hits.join(' ')}` }
  return { ok: null, note: 'The name was not read on the card (older cards have no English name)' }
}

// ---------- Live person: straight on, then turned each way, and always the same face ----------
export function liveness(faces, fromCamera) {
  if (!fromCamera) return { ok: null, note: 'Photos were uploaded, not taken with the live camera' }
  if (!faces?.left?.found || !faces?.right?.found || !faces?.selfie?.found) return { ok: null, note: 'The head-turn photos are not complete' }
  const { selfie, left, right } = faces
  const straight = Math.abs(selfie.turn - 0.5) < 0.17
  const turned = Math.abs(left.turn - right.turn) > 0.2 && (left.turn - 0.5) * (right.turn - 0.5) < 0
  const same = Math.max(faces.leftDistance, faces.rightDistance) < 0.62
  if (straight && turned && same) return { ok: true, note: 'Head turned both ways, same face each time' }
  return { ok: null, note: !same ? 'The turned photos may show another person' : 'The head turn was not clear' }
}

export function judge({ out, typed, name, type, fromCamera, limits, earlier = [] }) {
  const checks = []
  const f = out.faces
  const score = matchPercent(f?.cardDistance)
  const face = !f ? { ok: null, note: 'The face check did not run: compare by eye' }
    : !f.selfie.found ? { ok: null, note: 'No clear face in the live photo' }
    : !f.card.found ? { ok: null, note: 'No clear face found on the ID photo' }
    : score >= limits.pass ? { ok: true, note: `${score}% match` }
    : score < limits.fail ? { ok: false, note: `${score}% match: the faces look different. The ID photo may be old, so compare carefully` }
    : { ok: null, note: `${score}% match: not certain. The ID photo may be old` }
  checks.push({ name: 'Face matches the ID photo', ...face })
  checks.push({ name: 'Live person', ...liveness(f, fromCamera) })
  if (f?.selfie?.others > 0) checks.push({ name: 'Only one person in the photo', ok: null, note: 'More than one face was seen' })
  if (type === 'NIC') {
    checks.push({ name: 'Number on the card', ...numberOnCard(out.text, typed) })
    checks.push({ name: 'Name on the card', ...nameOnCard(out.text, name) })
  }
  const all = [...earlier, ...checks]
  const result = checks[0].ok === false || all.some((c) => c.ok === false) ? 'MISMATCH' : all.every((c) => c.ok === true) ? 'MATCH' : 'REVIEW'
  return { checks, score, result }
}

const json = (v, d) => (v == null ? d : typeof v === 'string' ? JSON.parse(v) : v)

export async function checkVerification(id) {
  const taken = await db('verifications').where({ id, auto_status: 'QUEUED' }).update({ auto_status: 'RUNNING', auto_started_at: now() }).increment('auto_tries', 1)
  if (!taken) return null
  const v = await db('verifications').where({ id }).first()
  const user = await db('users').where({ id: v.user_id }).first()
  const keys = json(v.file_keys, {})
  const details = json(v.details, {})
  const at = (k) => (keys[k] && /\.(jpe?g|png|webp)$/i.test(keys[k]) ? filePath(keys[k]) : null)
  let out
  try {
    if (!at('selfie') || !at('front')) throw new Error('A PDF or video was sent, so the photos are compared by eye')
    out = await runner({ selfie: at('selfie'), left: at('left'), right: at('right'), card: at('front'), readText: v.type === 'NIC' })
    if (out.errors?.length) console.warn(`[identity ${id}]`, out.errors.join('; '))
  } catch (e) {
    console.error(`[identity ${id}]`, e.message)
    out = { faces: null, text: null }
  }
  const s = await settings({ pass: 'accounts.face_match_pass', fail: 'accounts.face_match_fail', auto: 'accounts.auto_approve_match' })
  const { checks, score, result } = judge({ out, typed: decrypt(v.number_enc), name: user.full_name, type: v.type, fromCamera: details.fromCamera, limits: s, earlier: details.checks })
  details.checks = [...(details.checks ?? []), ...checks]

  return db.transaction(async (trx) => {
    const row = await trx('verifications').where({ id }).forUpdate().first()
    if (row.status !== 'PENDING') return null // decided or replaced meanwhile
    await trx('verifications').where({ id }).update({ auto_status: out.faces ? 'DONE' : 'FAILED', auto_result: result, face_score: score, details: JSON.stringify(details) })
    if (result === 'MATCH' && s.auto && v.type === 'NIC') {
      await approveVerification({ ...row, details }, { trx, reviewerId: null, note: 'Approved automatically: every check passed' })
      await audit({ actorId: null, action: 'VERIFICATION_AUTO_APPROVED', targetType: 'VERIFICATION', targetId: id, details: { score } }, trx)
      pingAdmins('verifications')
      return { result, score, approved: true }
    }
    await notify(await adminIds(trx, 'VERIFICATION'), { type: 'VERIFICATION_SUBMITTED', title: `${v.type === 'NIC' ? 'NIC' : 'Passport'} to check: ${user.full_name}`, body: result === 'MISMATCH' ? 'The automatic check found a difference.' : 'The automatic check was not certain.', link: `/admin/verifications/${id}` }, trx)
    await notify(v.user_id, { type: 'VERIFICATION_REVIEW', title: 'A person is checking your ID', body: 'The automatic check was not certain, which is common with older ID photos. You will get an email with the decision.', link: '/verify' }, trx)
    pingAdmins('verifications')
    return { result, score, approved: false }
  })
}

// ---------- One check at a time ----------
let chain = Promise.resolve()
export function queueCheck(id) {
  chain = chain.then(() => checkVerification(id)).catch((e) => console.error(`[identity ${id}]`, e))
  return chain
}
// Used by the scheduler: picks up checks that were waiting when the server restarted
export async function resumeChecks() {
  await db('verifications').where({ auto_status: 'RUNNING' }).where('auto_started_at', '<', addMinutes(now(), -10)).where('auto_tries', '<', 2).update({ auto_status: 'QUEUED' })
  // Tried twice without an answer: leave it to the team
  await db('verifications').where({ auto_status: 'RUNNING' }).where('auto_started_at', '<', addMinutes(now(), -10)).update({ auto_status: 'FAILED', auto_result: 'REVIEW' })
  const waiting = await db('verifications').where({ auto_status: 'QUEUED', status: 'PENDING' }).where('created_at', '<', addMinutes(now(), env.isTest ? 0 : -1)).orderBy('id').limit(5)
  for (const v of waiting) await queueCheck(v.id)
  return waiting.length
}
