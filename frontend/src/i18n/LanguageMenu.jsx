import { useEffect, useRef, useState } from 'react'
import { Check, Languages } from 'lucide-react'
import MoneyChoice from '../components/MoneyChoice'
import { LANGS, lang, setLanguage } from './runtime.js'

// English, Sinhala or Tamil for the whole website. Each language is written in its own letters.
export default function LanguageMenu({ className = '' }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const out = (e) => (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) && setOpen(false)
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', out)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', out) }
  }, [open])
  const now = LANGS.find(([id]) => id === lang)
  return (
    <div ref={box} className={`relative ${className}`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${now[2]}, language: ${now[1]}`} className="flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-bold hover:bg-surface-2"><Languages className="h-5 w-5" /><span lang={lang}>{now[2]}</span></button>
      {open && (
        <div className="absolute right-0 top-12 z-[60] w-60 rounded-3xl bg-surface p-2 text-ink shadow-[0_16px_48px_-12px_rgba(11,43,54,0.35)] ring-1 ring-line"><ul>
          {LANGS.map(([id, name]) => (
            <li key={id}><button lang={id} aria-current={id === lang ? 'true' : undefined} onClick={() => (id === lang ? setOpen(false) : setLanguage(id))} className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left font-semibold hover:bg-surface-2 ${id === lang ? 'text-brand' : ''}`}><span translate="no">{name}</span>{id === lang && <Check className="h-4 w-4" />}</button></li>
          ))}
        </ul><MoneyChoice /></div>
      )}
    </div>
  )
}

// The same choice as three plain links, for the footer
export function LanguageLinks() {
  return <p className="flex flex-wrap gap-x-5 gap-y-2">{LANGS.map(([id, name]) => <button key={id} translate="no" lang={id} aria-current={id === lang ? 'true' : undefined} onClick={() => id !== lang && setLanguage(id)} className={`font-semibold underline-offset-4 ${id === lang ? 'text-ink' : 'text-brand underline'}`}>{name}</button>)}</p>
}
