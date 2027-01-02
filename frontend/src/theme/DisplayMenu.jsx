import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Palette } from 'lucide-react'
import { COLOURS, SIZES, useTheme } from './ThemeProvider'

function Switch({ label, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 py-2 text-start font-medium">
      {label}
      <span className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 ring-1 ring-inset ${on ? 'justify-end bg-brand ring-brand' : 'justify-start bg-surface-2 ring-muted'}`}><span className={`h-5 w-5 rounded-full ${on ? 'bg-on-brand' : 'bg-muted'}`} /></span>
    </button>
  )
}

function Choice({ name, items, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-surface-2 p-1">
      {items.map(([id, text]) => (
        <label key={id} className={`cursor-pointer rounded-lg px-2 py-2 text-center text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand ${value === id ? 'bg-surface shadow-sm' : 'text-muted hover:text-ink'}`}>
          <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} className="sr-only" />{text}
        </label>
      ))}
    </div>
  )
}

// One small button; what is chosen here changes every page
export default function DisplayMenu({ className = '', up = false }) {
  const { display, change, reset, changed } = useTheme()
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const button = useRef(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const out = (e) => !box.current?.contains(e.target) && setOpen(false)
    const esc = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', out)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const [, name] = COLOURS.find(([c]) => c === display.colour)
  return (
    <div ref={box} className={`relative ${className}`}>
      <button ref={button} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} aria-label="Colours and reading options" className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2"><Palette className="h-5 w-5" /></button>
      <AnimatePresence>
        {open && (
          <motion.div id={id} role="group" aria-label="Colours and reading options" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} data-lenis-prevent
            className={`fixed inset-x-3 z-[60] max-h-[80vh] overflow-y-auto rounded-3xl bg-surface p-5 text-start text-ink shadow-[0_16px_48px_-12px_rgba(11,43,54,0.35)] ring-1 ring-line sm:absolute sm:inset-x-auto sm:w-80 ${up ? 'bottom-20 sm:bottom-12 sm:start-0' : 'top-[4.5rem] sm:end-0 sm:top-12'}`}>
            <p className="flex items-baseline justify-between font-bold">Colours <span className="text-sm font-medium text-muted" aria-live="polite">{name}</span></p>
            <div role="radiogroup" aria-label="Colours" className="mt-3 grid grid-cols-6 gap-2">
              {COLOURS.map(([c, label, light, dark, accent]) => (
                <label key={c} title={label} className={`relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-full outline-offset-2 has-focus-visible:outline-2 has-focus-visible:outline-ink ${display.colour === c ? 'outline-2 outline-ink' : ''}`} style={{ background: `linear-gradient(135deg, ${display.mode === 'dark' ? dark : light} 0 62%, ${accent} 62%)` }}>
                  <input type="radio" name={`${id}-colour`} aria-label={label} checked={display.colour === c} onChange={() => change({ colour: c })} className="sr-only" />
                  {display.colour === c && <Check className={`h-4 w-4 ${display.mode === 'dark' ? 'text-black' : 'text-white'}`} strokeWidth={3} />}
                </label>
              ))}
            </div>
            <div className="mt-5"><Choice name={`${id}-mode`} label="Light or dark" items={[['light', 'Light'], ['dark', 'Dark']]} value={display.mode} onChange={(mode) => change({ mode })} /></div>
            <p className="mt-5 font-bold">Reading</p>
            <div className="mt-3"><Choice name={`${id}-size`} label="Text size" items={SIZES} value={display.size} onChange={(size) => change({ size })} /></div>
            <div className="mt-3 divide-y divide-line">
              <Switch label="Stronger contrast" on={display.contrast} onChange={(contrast) => change({ contrast })} />
              <Switch label="Less movement" on={display.calm} onChange={(calm) => change({ calm })} />
              <Switch label="Use less data" on={display.lite} onChange={(lite) => change({ lite })} />
            </div>
            <p className="mt-2 text-sm text-muted">Less data: smaller photos, and a map opens only when you tap it.</p>
            {changed && <button onClick={reset} className="mt-3 text-sm font-semibold text-brand underline underline-offset-4">Back to the usual look</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
