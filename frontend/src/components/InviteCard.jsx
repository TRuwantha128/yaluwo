import { useEffect, useState } from 'react'
import { Copy, MessageCircle } from 'lucide-react'
import { get } from '../api/client'
import { btn } from './ui'
import { tr } from '../i18n/runtime.js'

// Your own link for friends. No prize: the organiser of a trip sees whose friend asks to join.
export default function InviteCard() {
  const [mine, setMine] = useState(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { get('/me/invite').then(setMine).catch(() => null) }, [])
  if (!mine) return null
  const text = `${tr('Travel Sri Lanka with me on Yaluwo:')} ${mine.link}`
  return (
    <section id="invite" className="scroll-mt-24 rounded-3xl bg-brand-soft p-6">
      <h2 className="text-lg font-bold">Invite a friend</h2>
      <p className="mt-1">When your friend asks to join your trip, the organiser sees that you know each other.</p>
      <p className="mt-4 truncate rounded-2xl bg-surface px-4 py-3 text-sm" translate="no">{mine.link}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={btn.primary}><MessageCircle className="h-4 w-4" /> <span>WhatsApp</span></a>
        <button onClick={async () => { await navigator.clipboard?.writeText(mine.link); setCopied(true) }} className={btn.ghost}><Copy className="h-4 w-4" /> <span>{copied ? 'Copied' : 'Copy link'}</span></button>
      </div>
      {mine.joined > 0 && <p className="mt-4 font-semibold">{mine.joined === 1 ? '1 friend joined with your link' : `${mine.joined} friends joined with your link`}</p>}
    </section>
  )
}
