import { useState } from 'react'
import { Languages } from 'lucide-react'
import { lang } from '../i18n/runtime.js'

const script = (t) => (/[\u0D80-\u0DFF]/.test(t) ? 'si' : /[\u0B80-\u0BFF]/.test(t) ? 'ta' : 'en')

// Read a chat message in my language. Some browsers can translate on the device; then nothing leaves the phone.
// The others open Google Translate with this one message, and only when the reader presses the button.
export default function Translate({ text }) {
  const [out, setOut] = useState(null)
  const [busy, setBusy] = useState(false)
  const from = script(text)
  // Letters of my own language: nothing to translate. On the English site, Latin letters count as English.
  if (from === lang || text.trim().length < 2) return null
  const go = async () => {
    setBusy(true)
    try {
      const pair = { sourceLanguage: from, targetLanguage: lang }
      if ('Translator' in window && (await window.Translator.availability(pair)) === 'available') {
        const t = await window.Translator.create(pair)
        setOut(await t.translate(text))
        t.destroy?.()
        return
      }
    } catch {
      /* not on this device: the web page below */
    } finally {
      setBusy(false)
    }
    window.open(`https://translate.google.com/?sl=auto&tl=${lang}&text=${encodeURIComponent(text)}&op=translate`, '_blank', 'noopener,noreferrer')
  }
  if (out) return <p className="mt-1 border-t border-line pt-1 text-sm" translate="no">{out}</p>
  return <button type="button" disabled={busy} onClick={go} title="Opens Google Translate if this browser cannot translate by itself" className="mt-1 inline-flex min-h-6 items-center gap-1 text-xs font-semibold text-brand hover:underline"><Languages className="h-3.5 w-3.5" /> <span>Translate</span></button>
}
