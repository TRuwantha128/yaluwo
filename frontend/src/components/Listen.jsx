import { useEffect, useRef, useState } from 'react'
import { Square, Volume2 } from 'lucide-react'
import { LOCALE, lang, tr } from '../i18n/runtime.js'
import { inPieces, pickVoice } from '../lib/listen'
import { btn } from './ui'

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null

// Reads a text aloud with the voice of the phone itself: free, and nothing is sent by Yaluwo.
// `text` is in the language of the page; `english` is used when the phone has no voice for that language.
export default function Listen({ text, english, own = true, title, className = '' }) {
  const [voices, setVoices] = useState(() => synth?.getVoices() ?? [])
  const [on, setOn] = useState(false)
  const [failed, setFailed] = useState(false)
  const turn = useRef(0)
  useEffect(() => {
    if (!synth) return
    const look = () => setVoices(synth.getVoices())
    look()
    synth.addEventListener?.('voiceschanged', look)
    return () => synth.removeEventListener?.('voiceschanged', look)
  }, [])
  const stop = () => { turn.current++; synth.cancel(); setOn(false) }
  // Another place or another page: silence
  useEffect(() => () => { if (synth && turn.current) { turn.current++; synth.cancel() } }, [])
  useEffect(() => { if (on) stop() }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!synth || !text) return null
  const mine = own ? LOCALE : 'en-GB'
  const voice = pickVoice(voices, mine)
  const spare = !voice && voices.length > 0 && !mine.startsWith('en')
  const say = spare ? english : text
  const play = () => {
    setFailed(false)
    const me = ++turn.current
    synth.cancel()
    setOn(true)
    const pieces = inPieces(title && !spare ? `${title}. ${say}` : say)
    pieces.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p)
      const v = spare ? pickVoice(voices, 'en-GB') : voice
      u.lang = v?.lang ?? (spare ? 'en-GB' : mine)
      if (v) u.voice = v
      u.rate = 0.95
      u.onend = () => { if (turn.current === me && i === pieces.length - 1) setOn(false) }
      u.onerror = (e) => { if (turn.current === me && !['interrupted', 'canceled'].includes(e.error)) { stop(); setFailed(true) } }
      synth.speak(u)
    })
  }
  // No voice for this language and no English text either: a button that stays silent helps nobody
  if (spare && !(english && pickVoice(voices, 'en-GB'))) return null
  return (
    <div className={className}>
      <button type="button" onClick={on ? stop : play} className={`${btn.ghost} !px-4 !py-2.5 text-sm`}>{on ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />} <span>{on ? 'Stop' : 'Listen'}</span></button>
      {spare && <p className="mt-2 text-sm text-muted">{tr(lang === 'si' ? 'This phone has no Sinhala voice, so you hear it in English.' : 'This phone has no Tamil voice, so you hear it in English.')}</p>}
      {failed && <p role="alert" className="mt-2 text-sm text-danger">The voice did not start. Check the sound of your phone and try again.</p>}
    </div>
  )
}
