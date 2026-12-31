import { useRef, useState } from 'react'
import { LOCALE } from '../i18n/runtime.js'

// Speak instead of typing, in browsers that can (Chrome, Edge, Safari). Free, no key.
const Recognition = typeof window === 'undefined' ? null : window.SpeechRecognition ?? window.webkitSpeechRecognition

export function useVoice(onText) {
  const [listening, setListening] = useState(false)
  const rec = useRef(null)
  const toggle = () => {
    if (listening) return rec.current?.stop()
    const r = new Recognition()
    r.lang = LOCALE
    r.interimResults = true
    r.onresult = (e) => onText([...e.results].map((x) => x[0].transcript).join(' '), e.results[e.results.length - 1].isFinal)
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    rec.current = r
    setListening(true)
    r.start()
  }
  return { can: Boolean(Recognition), listening, toggle }
}
