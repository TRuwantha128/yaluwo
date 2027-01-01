import { Check } from 'lucide-react'

const FLAGS = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', { query: '?no-inline', import: 'default', eager: true })
export function Flag({ cc, className = 'w-8' }) {
  return <img src={FLAGS[`/node_modules/flag-icons/flags/4x3/${cc.toLowerCase()}.svg`]} alt="" width="40" height="30" loading="lazy" className={`aspect-[4/3] shrink-0 rounded-[3px] object-cover ring-1 ring-line ${className}`} />
}

export const Chip = ({ on, children, ...rest }) => <button type="button" aria-pressed={on} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-semibold ring-1 ring-inset transition ${on ? 'bg-brand text-on-brand ring-brand' : 'bg-surface ring-line hover:ring-brand'}`} {...rest}>{on && <Check className="h-4 w-4" />}{children}</button>
