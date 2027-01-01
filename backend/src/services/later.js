import { env } from '../config/env.js'
import { emailHtml } from './messages.js'

// Emails that wait at the email service (Resend) and go out at a set time by themselves. A family alert must
// not depend on our own server being awake. Stopping a waiting email needs a "Full access" key at Resend;
// a "Sending access" key can only send, so then the alerts stay switched off instead of half working.
const API = 'https://api.resend.com'
const call = (path, method, body) => fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${env.resendKey}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) })

let known = null // { ok, at }
export async function canHoldEmails() {
  if (!env.resendKey) return false
  if (known && Date.now() - known.at < (known.ok ? 6 * 36e5 : 60000)) return known.ok
  try {
    // A key that may not stop an email may not read this either (401 restricted_api_key)
    const res = await call('/domains', 'GET')
    known = { ok: res.ok, at: Date.now() }
  } catch {
    return known?.ok ?? false
  }
  return known.ok
}

// The id of the waiting email, or null when it was not accepted
export async function holdEmail(to, subject, text, at) {
  try {
    const res = await call('/emails', 'POST', { from: env.smtp.from, to: [to], subject, text, html: emailHtml(subject, text), scheduled_at: at.toISOString() })
    if (res.ok) return (await res.json()).id ?? null
    console.error('Waiting email refused:', res.status, (await res.text()).slice(0, 200))
  } catch (e) {
    console.error('Waiting email failed:', e.message)
  }
  return null
}

export async function dropEmail(id) {
  try {
    const res = await call(`/emails/${encodeURIComponent(id)}/cancel`, 'POST')
    if (res.ok) return true
    console.error('Waiting email could not be stopped:', res.status, (await res.text()).slice(0, 200))
  } catch (e) {
    console.error('Waiting email could not be stopped:', e.message)
  }
  return false
}
