import { db } from '../db/knex.js'
import { env } from '../config/env.js'
import { now } from '../lib/time.js'

// About how much a price is in other money. Everyone still pays in rupees.
// Free rates, once a day, from exchangerate-api.com. Their rule: show a link to them where rates are used.
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'INR', 'CNY', 'JPY', 'CHF', 'SGD', 'AED', 'RUB', 'KRW', 'MYR']
const DAY = 864e5
const TOO_OLD = 7 * DAY // after a week without news the prices in other money go away

export async function loadRates({ wait = false } = {}) {
  if (!env.fxUrl) return 'off'
  const last = await db('fx_rates').orderBy('id', 'desc').first()
  if (last && now() - new Date(last.created_at) < (last.rates ? DAY : 30 * 60000)) return 'fresh'
  // Written first, so the next minute does not ask again while this one waits
  const [id] = await db('fx_rates').insert({ created_at: now() })
  const work = (async () => {
    try {
      const res = await fetch(env.fxUrl, { signal: AbortSignal.timeout(20000) })
      const d = await res.json()
      const rates = Object.fromEntries(CURRENCIES.filter((c) => Number(d.rates?.[c]) > 0).map((c) => [c, Number(d.rates[c])]))
      if (d.base_code !== 'LKR' || !rates.USD) throw new Error(`answer ${res.status}`)
      await db('fx_rates').where({ id }).update({ rates: JSON.stringify(rates), rate_time: new Date(d.time_last_update_unix * 1000) })
      await db('fx_rates').where('id', '<', id).del()
    } catch (e) {
      console.warn('Exchange rates could not be loaded:', e.message)
    }
  })()
  if (wait) await work
  return 'started'
}
export async function rates() {
  const x = await db('fx_rates').whereNotNull('rates').orderBy('id', 'desc').first()
  if (!x || now() - new Date(x.created_at) > TOO_OLD) return { rates: null }
  return { rates: typeof x.rates === 'string' ? JSON.parse(x.rates) : x.rates, from: x.rate_time }
}
