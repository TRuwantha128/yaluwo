import nodemailer from 'nodemailer'
import { env } from '../config/env.js'
import { db } from '../db/knex.js'

// Email and SMS.
// Email goes out through Resend or Brevo (HTTPS, works on hosts that block SMTP ports)
// or an SMTP server. SMS goes through Notify.lk or Text.lk.
// With nothing set up (development, tests, demos) messages are saved to the dev outbox.
// Both functions return true only when the message was handed to a provider.
let transport = null
const mailer = () => {
  if (!env.smtp.host) return null
  transport ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.password } : undefined,
    connectionTimeout: 10000,
  })
  return transport
}

// "Yaluwo <no-reply@yaluwo.lk>" -> { name, email }
const sender = () => {
  const m = /^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/.exec(env.smtp.from)
  return m ? { name: m[1].trim() || 'Yaluwo', email: m[2].trim() } : { name: 'Yaluwo', email: env.smtp.from.trim() }
}

async function postJson(url, headers, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// The same words as the plain text, laid out for email apps. A 6-digit code gets its own line.
export function emailHtml(subject, text, code) {
  const body = esc(text)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.55">${p.replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#2e3192;font-weight:600;word-break:break-all">$1</a>')}</p>`)
    .join('')
  return `<!doctype html><html><body style="margin:0;background:#f2f4fb;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#15174a">
<div style="max-width:520px;margin:0 auto;padding:28px 16px"><p style="font-size:22px;font-weight:800;margin:0 0 16px;color:#2e3192">yaluwo</p>
<div style="background:#fff;border-radius:14px;padding:28px"><h1 style="font-size:20px;margin:0 0 16px">${esc(subject)}</h1>
${code ? `<p style="font-size:34px;font-weight:800;letter-spacing:8px;margin:0 0 18px">${code}</p>` : ''}${body}</div>
<p style="font-size:12px;color:#5b6088;margin:16px 0 0">Yaluwo never asks for your code or password by phone, email or chat.</p></div></body></html>`
}

export async function sendEmail(to, subject, text, { code = null } = {}) {
  const html = emailHtml(subject, text, code)
  try {
    if (env.resendKey) {
      await postJson('https://api.resend.com/emails', { Authorization: `Bearer ${env.resendKey}` }, { from: env.smtp.from, to: [to], subject, text, html })
      return true
    }
    if (env.brevoKey) {
      await postJson('https://api.brevo.com/v3/smtp/email', { 'api-key': env.brevoKey }, { sender: sender(), to: [{ email: to }], subject, textContent: text, htmlContent: html })
      return true
    }
    const t = mailer()
    if (t) {
      await t.sendMail({ from: env.smtp.from, to, subject, text, html })
      return true
    }
  } catch (e) {
    console.error(`Email to ${to} failed:`, e.message)
    return false
  }
  await db('dev_outbox').insert({ channel: 'EMAIL', to, subject, body: text })
  if (env.isDev) console.log(`\n[email to ${to}] ${subject}\n${text}\n`)
  return false
}

export async function sendSms(to, text) {
  const number = String(to).replace(/^\+/, '') // gateways want 9471XXXXXXX
  try {
    if (env.canSms && env.smsProvider === 'notifylk') {
      const q = new URLSearchParams({ user_id: env.sms.userId, api_key: env.sms.apiKey, sender_id: env.sms.senderId || 'NotifyDEMO', to: number, message: text })
      const res = await fetch(`https://app.notify.lk/api/v1/send?${q}`, { signal: AbortSignal.timeout(12000) })
      const reply = await res.text()
      // Notify.lk can answer 200 with an error inside
      if (!res.ok || /"status"\s*:\s*"error"/i.test(reply)) throw new Error(`${res.status} ${reply.slice(0, 200)}`)
      return true
    }
    if (env.canSms && env.smsProvider === 'textlk') {
      await postJson('https://app.text.lk/api/v3/sms/send', { Authorization: `Bearer ${env.sms.apiKey}`, Accept: 'application/json' }, { recipient: number, sender_id: env.sms.senderId, type: 'plain', message: text })
      return true
    }
  } catch (e) {
    console.error(`SMS to ${to} failed:`, e.message)
    return false
  }
  if (env.smsProvider !== 'dev') console.warn(`SMS provider "${env.smsProvider}" is not set up (needs SMS_API_KEY). Message to ${to} saved to the outbox.`)
  await db('dev_outbox').insert({ channel: 'SMS', to, subject: null, body: text })
  if (env.isDev) console.log(`\n[SMS to ${to}] ${text}\n`)
  return false
}
