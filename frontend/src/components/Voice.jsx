import { useEffect, useRef, useState } from 'react'
import { Loader2, Mic, Pause, Play, Send, Trash2 } from 'lucide-react'

const MOST = 60
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']
export const canRecord = () => typeof window !== 'undefined' && 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia)

// Press, speak, send. The microphone is off again as soon as the recording stops.
export function VoiceButton({ onSend, onError, onRecording, busy }) {
  const [on, setOn] = useState(false)
  const [s, setS] = useState(0)
  const rec = useRef(null)
  const keep = useRef(false)
  const gone = useRef(false)
  const stop = (send) => { keep.current = send; if (rec.current?.state === 'recording') rec.current.stop() }
  useEffect(() => () => { gone.current = true; stop(false) }, [])
  useEffect(() => { onRecording?.(on) }, [on, onRecording])
  useEffect(() => {
    if (!on) return
    const t0 = Date.now()
    const t = setInterval(() => { const n = (Date.now() - t0) / 1000; setS(n); if (n >= MOST) stop(true) }, 250)
    return () => clearInterval(t)
  }, [on])
  const start = async () => {
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      return onError('Your browser did not allow the microphone. Allow it for this website in the browser settings, then try again.')
    }
    const off = () => stream.getTracks().forEach((t) => t.stop())
    if (gone.current) return off()
    const r = new MediaRecorder(stream, { mimeType: TYPES.find((t) => MediaRecorder.isTypeSupported(t)), audioBitsPerSecond: 32000 })
    const parts = []
    const began = Date.now()
    r.ondataavailable = (e) => e.data.size && parts.push(e.data)
    r.onstop = () => {
      off()
      const seconds = (Date.now() - began) / 1000
      if (!gone.current) { setOn(false); setS(0) }
      if (keep.current && seconds >= 0.7) onSend(new File(parts, 'voice', { type: r.mimeType }), seconds)
    }
    rec.current = r
    keep.current = false
    r.start()
    setOn(true)
  }
  if (!on) return <button type="button" disabled={busy} onClick={start} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2" aria-label="Record a voice message"><Mic className="h-5 w-5" /></button>
  return (
    <div className="flex flex-1 items-center gap-2 rounded-2xl bg-surface-2 ps-4">
      <span className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-danger" />
      <span role="timer" className="flex-1 whitespace-nowrap font-semibold tabular-nums"><span className="sr-only">Recording</span> {clock(s)} / {clock(MOST)}</span>
      <button type="button" onClick={() => stop(false)} aria-label="Delete the recording" className="grid h-11 w-11 place-items-center rounded-full text-danger"><Trash2 className="h-5 w-5" /></button>
      <button type="button" onClick={() => stop(true)} aria-label="Send the recording" className="grid h-11 w-11 place-items-center rounded-full bg-brand text-on-brand"><Send className="h-5 w-5" /></button>
    </div>
  )
}

// Loaded only when somebody presses play. iPhones need the whole file at once.
export function VoicePlayer({ voice }) {
  const [state, setState] = useState('off')
  const [at, setAt] = useState(0)
  const audio = useRef(null)
  const src = useRef(null)
  useEffect(() => () => { audio.current?.pause(); if (src.current) URL.revokeObjectURL(src.current) }, [])
  const toggle = async () => {
    if (state === 'on') { audio.current.pause(); return }
    try {
      if (!audio.current) {
        setState('load')
        const res = await fetch(voice.url)
        if (!res.ok) throw new Error()
        src.current = URL.createObjectURL(await res.blob())
        const x = new Audio(src.current)
        x.ontimeupdate = () => setAt(x.currentTime)
        x.onended = () => { setState('off'); setAt(0) }
        x.onpause = () => setState('off')
        audio.current = x
      }
      await audio.current.play()
      setState('on')
    } catch {
      audio.current = null
      setState('bad')
    }
  }
  if (state === 'bad') return <p className="text-sm">This recording cannot be played here, or it is no longer kept.</p>
  const Icon = state === 'load' ? Loader2 : state === 'on' ? Pause : Play
  return (
    <div className="flex min-w-44 items-center gap-3 py-1">
      <button type="button" onClick={toggle} aria-label={state === 'on' ? 'Pause' : 'Play the voice message'} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface text-ink ring-1 ring-line"><Icon className={`h-5 w-5 ${state === 'load' ? 'animate-spin' : ''}`} /></button>
      <span aria-hidden="true" className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-current/25"><span className="block h-full rounded-full bg-current" style={{ width: `${Math.min(100, (at / Math.max(1, voice.seconds)) * 100)}%` }} /></span>
      <span className="text-sm tabular-nums">{clock(state === 'on' ? at : voice.seconds)}</span>
    </div>
  )
}
