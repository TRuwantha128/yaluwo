import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Languages, Loader2, Plus } from 'lucide-react'
import { get } from '../api/client'
import MoneyChoice from '../components/MoneyChoice'
import { LANGS, MACHINE, NOW, lang, setLanguage, tt } from './runtime.js'

// English, Sinhala, Tamil, German, and every language that people finished on /translate.
// Each language is written in its own letters.
let asked = null
const others = () => (asked ??= get('/languages').then((r) => r.languages.filter((l) => l.on && !l.builtIn).map((l) => [l.code, l.name])).catch(() => { asked = null; return [] }))

export default function LanguageMenu({ className = '' }) {
  const [open, setOpen] = useState(false)
  const [more, setMore] = useState(LANGS.includes(NOW) ? [] : [NOW])
  const [busy, setBusy] = useState(null)
  const [failed, setFailed] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    others().then((list) => list.length && setMore(list))
    const out = (e) => (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) && setOpen(false)
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', out)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', out) }
  }, [open])
  const choose = async (id) => {
    if (id === lang) return setOpen(false)
    setBusy(id); setFailed(false)
    if (!(await setLanguage(id))) { setBusy(null); setFailed(true) }
  }
  return (
    <div ref={box} className={`relative ${className}`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={tt('{0}, language: {1}', [NOW[2], NOW[1]])} className="flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-bold hover:bg-surface-2"><Languages className="h-5 w-5" /><span lang={lang} translate="no">{NOW[2]}</span></button>
      {open && (
        <div data-lenis-prevent className="absolute end-0 top-12 z-[60] max-h-[75vh] w-64 max-sm:fixed max-sm:inset-x-4 max-sm:top-[calc(var(--nav)+0.25rem)] max-sm:w-auto overflow-y-auto rounded-3xl bg-surface p-2 text-ink shadow-[0_16px_48px_-12px_rgba(11,43,54,0.35)] ring-1 ring-line"><ul>
          {[...LANGS, ...more].map(([id, name]) => (
            <li key={id}><button lang={id} disabled={Boolean(busy)} aria-current={id === lang ? 'true' : undefined} onClick={() => choose(id)} className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-start font-semibold hover:bg-surface-2 ${id === lang ? 'text-brand' : ''}`}><span><span translate="no">{name}</span>{MACHINE.includes(id) && <span lang={lang} className="block text-xs font-medium text-muted">Computer translation</span>}</span>{busy === id ? <Loader2 className="h-4 w-4 animate-spin" /> : id === lang && <Check className="h-4 w-4" />}</button></li>
          ))}
        </ul>
          {failed && <p role="alert" className="px-4 py-2 text-sm text-danger">This language cannot be loaded now. Try again in a minute.</p>}
          <Link to="/translate" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-brand hover:bg-surface-2"><Plus className="h-4 w-4" /> <span>Add your language</span></Link>
          <MoneyChoice /></div>
      )}
    </div>
  )
}

// The same choice as plain links, for the footer
export function LanguageLinks() {
  const list = LANGS.includes(NOW) ? LANGS : [...LANGS, NOW]
  return (
    <>
      <p className="flex flex-wrap gap-x-5 gap-y-2">{list.map(([id, name]) => <button key={id} translate="no" lang={id} aria-current={id === lang ? 'true' : undefined} onClick={() => id !== lang && setLanguage(id)} className={`font-semibold underline-offset-4 ${id === lang ? 'text-ink' : 'text-brand underline'}`}>{name}</button>)}</p>
      <p className="mt-3 text-sm">{MACHINE.includes(lang) && <><span>A computer translated this page.</span> </>}<Link to="/translate" className="font-semibold text-brand underline underline-offset-4">{MACHINE.includes(lang) ? 'Help to make it better' : 'Translate Yaluwo into your language'}</Link></p>
    </>
  )
}
