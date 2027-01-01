import { useEffect, useState } from 'react'
import { BellRing } from 'lucide-react'
import { pushIsOn, pushOff, pushOn, pushSupport } from '../lib/push'
import { Notice, useAction } from './form'
import { btn } from './ui'

// At the bottom of the notifications list
export default function PushSwitch() {
  const a = useAction()
  const [on, setOn] = useState(null)
  const support = pushSupport()
  useEffect(() => { if (support === 'yes') pushIsOn().then(setOn).catch(() => setOn(false)) }, [support])
  if (support === 'home') return <p className="border-t border-line px-5 py-4 text-sm text-muted">For notifications on an iPhone: press Share, then Add to Home Screen, and open Yaluwo from there.</p>
  if (support === 'no' || on === null) return null
  return (
    <div className="border-t border-line px-5 py-4">
      {on ? (
        <p className="flex items-center justify-between gap-3 text-sm"><span>Notifications are on for this device</span><button disabled={a.busy} onClick={() => a.run(async () => { await pushOff(); setOn(false) })} className="shrink-0 font-semibold text-brand hover:underline">Turn off</button></p>
      ) : (
        <>
          <p className="text-sm text-muted">Hear it at once when a seat is free, the driver answers or someone needs help, also when Yaluwo is closed.</p>
          <button disabled={a.busy} onClick={() => a.run(async () => { await pushOn(); setOn(true) })} className={`${btn.primary} mt-3 w-full`}><BellRing className="h-4 w-4" /> <span>Turn on for this device</span></button>
        </>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </div>
  )
}
