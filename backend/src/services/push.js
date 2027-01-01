import * as webpush from 'web-push'
import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { decrypt, encrypt } from '../lib/crypto.js'

// Notifications on the phone, also when Yaluwo is closed (web push). Free: the browser makers deliver them.
// Only their own servers are allowed, so nobody can make this server call another address.
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/]
export function pushServiceOk(endpoint) {
  try {
    const u = new URL(endpoint)
    return u.protocol === 'https:' && !u.port && !u.username && SERVICES.some((s) => s.test(u.hostname))
  } catch {
    return false
  }
}

let keys = null
export async function pushKeys() {
  if (keys) return keys
  let row = await db('push_keys').where({ id: 1 }).first()
  if (!row) {
    const made = webpush.generateVAPIDKeys()
    await db('push_keys').insert({ id: 1, public_key: made.publicKey, private_key_enc: encrypt(made.privateKey) }).onConflict('id').ignore()
    row = await db('push_keys').where({ id: 1 }).first()
  }
  keys = { publicKey: row.public_key, privateKey: decrypt(row.private_key_enc) }
  return keys
}
export const forgetPushKeys = () => { keys = null }

let send = (device, payload, options) => webpush.sendNotification(device, payload, options)
export const setPushSender = (fn) => { send = fn } // for tests

// Never throws: a phone that can't be reached must not stop anything else
export async function pushTo(userIds, { type, title, body = '', link = null }) {
  try {
    const devices = await db('push_devices').whereIn('user_id', userIds)
    if (!devices.length) return
    const k = await pushKeys()
    const payload = JSON.stringify({ title, body: String(body).slice(0, 200), link: link ?? '/', tag: `${type}:${link ?? ''}` })
    await Promise.all(devices.map(async (d) => {
      try {
        await send({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { vapidDetails: { subject: env.appUrl.startsWith('https') ? env.appUrl : 'https://tharinduruwantha.dev', ...k }, TTL: 24 * 3600, timeout: 8000, urgency: type === 'SOS' ? 'high' : 'normal' })
      } catch (e) {
        if ([404, 410].includes(e.statusCode)) await db('push_devices').where({ id: d.id }).del() // switched off on that phone
        else console.error('push', e.statusCode ?? e.message)
      }
    }))
  } catch (e) {
    console.error('push', e.message)
  }
}
