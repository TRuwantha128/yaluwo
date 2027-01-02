import { CURRENCIES, SOURCE, setCurrency, useCurrency } from '../lib/currency'

// Prices also in the visitor's own money
export default function MoneyChoice() {
  const { code, rates } = useCurrency()
  return (
    <div className="mt-1 border-t border-line px-3 pb-2 pt-3">
      <label className="block text-sm font-semibold"><span>Show prices also in</span>
        <select value={code} onChange={(e) => setCurrency(e.target.value)} className="mt-1.5 h-11 w-full rounded-2xl bg-surface-2 px-3 text-sm font-medium outline-none focus:ring-2 focus:ring-brand">
          <option value="">Only rupees</option>
          {CURRENCIES.map(([c, label]) => <option key={c} value={c}>{label}</option>)}
        </select>
      </label>
      {code && <p className="mt-2 text-xs text-muted"><span>{rates ? 'Only about that much. You pay in rupees.' : 'The rates are not here right now.'}</span> <a href={SOURCE} target="_blank" rel="noreferrer" className="underline" translate="no">Rates By Exchange Rate API</a></p>}
    </div>
  )
}
