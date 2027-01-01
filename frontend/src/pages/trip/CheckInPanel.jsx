import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, QrCode, X } from 'lucide-react'
import { post } from '../../api/client'
import { Notice, useAction } from '../../components/form'
import { Avatar, btn } from '../../components/ui'
import { Section } from './TripPanels'

// Reads QR codes from the camera. The picture stays on this phone.
function Scanner({ onCode, onClose }) {
  const video = useRef(null)
  const found = useRef(onCode)
  found.current = onCode
  const [error, setError] = useState('')
  useEffect(() => {
    let stream = null
    let timer = null
    let over = false
    let last = { text: '', at: 0 }
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('none')
        const [{ default: jsQR }, s] = await Promise.all([import('jsqr'), navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } })])
        stream = s
        if (over) return s.getTracks().forEach((t) => t.stop())
        video.current.srcObject = s
        await video.current.play()
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        timer = setInterval(() => {
          const v = video.current
          if (!v?.videoWidth) return
          const scale = Math.min(1, 640 / v.videoWidth)
          canvas.width = Math.round(v.videoWidth * scale)
          canvas.height = Math.round(v.videoHeight * scale)
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
          const hit = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })
          // The same code stays in view for a moment: read it once
          if (!hit?.data || (hit.data === last.text && Date.now() - last.at < 4000)) return
          last = { text: hit.data, at: Date.now() }
          found.current(hit.data)
        }, 250)
      } catch {
        if (!over) setError('The camera could not start. Allow it for this website, or tick people off in the list.')
      }
    }
    start()
    return () => {
      over = true
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])
  return (
    <div className="relative mb-5 overflow-hidden rounded-3xl bg-night">
      {error ? <p className="p-6 text-white">{error}</p> : <video ref={video} playsInline muted aria-label="Camera for scanning passes" className="aspect-square w-full object-cover sm:aspect-video" />}
      <button type="button" onClick={onClose} className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white" aria-label="Close the camera"><X className="h-5 w-5" /></button>
    </div>
  )
}

// At the meeting point: scan each pass, or tick people off, and see who is still missing
export default function CheckInPanel({ trip, reload }) {
  const [params, setParams] = useSearchParams()
  const [scanning, setScanning] = useState(false)
  const [last, setLast] = useState(null)
  const a = useAction()
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const open = ['CONFIRMED', 'ONGOING'].includes(trip.status) && trip.startDate <= today
  const done = (r) => { setLast(r); reload() }
  const scan = (text) => {
    let code = text
    try {
      code = new URL(text).searchParams.get('in') ?? ''
    } catch {
      /* not a link */
    }
    setLast(null)
    a.run(async () => done(await post(`/trips/${trip.code}/checkin/scan`, { code })))
  }
  // A pass scanned with the phone's own camera opens this page with the code in the address
  const fromLink = useRef(params.get('in'))
  useEffect(() => {
    if (!open || !fromLink.current) return
    const code = fromLink.current
    fromLink.current = null
    setParams((p) => { p.delete('in'); return p }, { replace: true })
    a.run(async () => done(await post(`/trips/${trip.code}/checkin/scan`, { code })))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  if (!open) return null
  const missing = trip.members.filter((m) => !m.checkedIn)
  return (
    <div id="checkin" className="scroll-mt-24">
      <Section title={missing.length ? 'Who is here?' : 'Everyone is here'} text="Each person opens the trip pass and shows the code. Scan it with this phone." action={<span className="text-2xl font-bold tabular-nums">{trip.members.length - missing.length}/{trip.members.length}</span>}>
        {scanning && <Scanner onCode={scan} onClose={() => setScanning(false)} />}
        <div aria-live="assertive">
          {last && <p className="mb-4 flex items-center gap-3 rounded-2xl bg-[color-mix(in_oklab,var(--success)_14%,var(--surface))] px-4 py-3 text-lg font-bold text-success"><Check className="h-6 w-6 shrink-0" /> <span>{last.already ? `${last.name} was already checked in` : `${last.name} is checked in`}</span></p>}
          {a.error && <Notice tone="danger" className="mb-4">{a.error}</Notice>}
        </div>
        {!scanning && missing.length > 0 && <button onClick={() => { setLast(null); setScanning(true) }} className={btn.primary}><QrCode className="h-5 w-5" /> <span>Scan a pass</span></button>}
        <ul className="mt-5 divide-y divide-line">{[...missing, ...trip.members.filter((m) => m.checkedIn)].map((m, i) => (
          <li key={m.memberId} className="flex items-center gap-3 py-3">
            <Avatar name={m.firstName} i={i} size="h-9 w-9 text-sm" ring={false} />
            <span className="min-w-0 flex-1 truncate font-semibold">{m.firstName}</span>
            {m.checkedIn
              ? <span className="inline-flex items-center gap-1.5 font-semibold text-success"><Check className="h-4 w-4" /> <span>Here</span></span>
              : <><span className="text-sm text-muted max-sm:sr-only">Missing</span><button disabled={a.busy} onClick={() => a.run(async () => done(await post(`/trips/${trip.code}/members/${m.memberId}/checkin`)))} className={`${btn.ghost} !px-3.5 !py-2 text-sm`}>Tick off</button></>}
          </li>
        ))}</ul>
      </Section>
    </div>
  )
}
