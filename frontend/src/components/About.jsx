import { inMoney, useCurrency } from '../lib/currency'

// "about $31", next to a price in rupees. Nothing when the visitor chose no other money.
export default function About({ rs, className = 'block text-sm text-muted' }) {
  const { code, rates } = useCurrency()
  if (!code || !rates?.[code] || !(Number(rs) > 0)) return null
  return <span className={className}>{`about ${inMoney(rs, code, rates[code])}`}</span>
}
