import { useEffect, useState } from 'react'
import { Bell, Check, EllipsisVertical, Share, Smartphone, SquarePlus, WifiOff } from 'lucide-react'
import QRCode from 'qrcode'
import { useInstall } from '../components/InstallButton'
import { Notice } from '../components/form'
import { btn } from '../components/ui'
import { install, isPhone } from '../lib/install'

const IPHONE = [[Share, 'Open this page in Safari and press the Share button'], [SquarePlus, 'Choose "Add to Home Screen"'], [Check, 'Press Add. Yaluwo is now with your other apps']]
const ANDROID = [[EllipsisVertical, 'Open this page in Chrome and press the three dots'], [SquarePlus, 'Choose "Add to Home screen" or "Install app"'], [Check, 'Press Install. Yaluwo is now with your other apps']]

function Steps({ title, steps }) {
  return (
    <section className="rounded-3xl bg-surface p-6 ring-1 ring-line">
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      <ol className="mt-4 space-y-4">{steps.map(([Icon, text]) => <li key={text} className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon className="h-5 w-5" /></span><span className="pt-2">{text}</span></li>)}</ol>
    </section>
  )
}

export default function AppPage() {
  const state = useInstall()
  const [qr, setQr] = useState('')
  const phone = isPhone()
  const address = `${window.location.origin}/app`
  useEffect(() => { if (!phone) QRCode.toDataURL(address, { margin: 1, width: 480, errorCorrectionLevel: 'M' }).then(setQr).catch(() => null) }, [phone, address])
  return (
    <div className="wrap max-w-5xl pb-20 pt-28">
      <div className="grid items-center gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <h1 className="text-[clamp(2.2rem,5vw,3.8rem)]">Yaluwo on your phone</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">Put Yaluwo on your home screen. It opens like an app, it is free, and it takes almost no space.</p>
          <ul className="mt-6 space-y-3">
            {[[Smartphone, 'Opens full screen, with its own icon'], [Bell, 'Messages arrive also when Yaluwo is closed'], [WifiOff, 'Your saved trip pass opens without signal']].map(([Icon, text]) => <li key={text} className="flex items-center gap-3"><Icon className="h-5 w-5 shrink-0 text-brand" /> <span>{text}</span></li>)}
          </ul>
          {state === 'ready' && <button onClick={install} className={`${btn.primary} mt-8 !px-7 !py-4 text-lg`}><Smartphone className="h-5 w-5" /> <span>Install Yaluwo</span></button>}
          {state === 'open' && <Notice tone="success" className="mt-8">Yaluwo is already on this device.</Notice>}
        </div>
        {!phone && qr && (
          <figure className="justify-self-center rounded-3xl bg-white p-6 text-center ring-1 ring-line">
            <img src={qr} alt="Code to open Yaluwo on a phone" className="h-60 w-60" />
            <figcaption className="mt-3 font-semibold text-night">Scan with your phone</figcaption>
          </figure>
        )}
      </div>
      {state !== 'open' && (
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {state !== 'iphone' && <Steps title="Android" steps={ANDROID} />}
          {(state === 'iphone' || !phone) && <Steps title="iPhone" steps={IPHONE} />}
        </div>
      )}
    </div>
  )
}
