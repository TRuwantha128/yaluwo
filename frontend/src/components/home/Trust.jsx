import { Check, X } from 'lucide-react'
import { Avatar } from '../ui'

const Card = () => (
  <svg viewBox="0 0 280 150" aria-hidden="true" className="h-36 w-full">
    <rect x="18" y="28" width="118" height="82" rx="10" fill="var(--surface)" stroke="var(--brand)" strokeWidth="2.5" /><circle cx="50" cy="60" r="13" fill="var(--brand)" opacity="0.85" /><path d="M30 94c3-15 37-15 40 0Z" fill="var(--brand)" opacity="0.85" /><path d="M84 52h38M84 66h38M84 80h24" stroke="var(--line)" strokeWidth="5" strokeLinecap="round" />
    <path d="M146 69h26" stroke="var(--accent)" strokeWidth="3" strokeDasharray="1 7" strokeLinecap="round" />
    <path d="M186 44V30h14M248 30h14v14M262 96v14h-14M200 110h-14V96" fill="none" stroke="var(--brand)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="224" cy="60" r="15" fill="var(--brand)" /><path d="M200 99c4-19 44-19 48 0Z" fill="var(--brand)" /><path d="M182 71h84" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
  </svg>
)
const Ask = () => (
  <div aria-hidden="true" className="grid h-36 content-center gap-3">{[['Amara', 3, true], ['Leo', 4, false]].map(([n, i, yes]) => <div key={n} className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2.5"><Avatar name={n} i={i} size="h-9 w-9 text-xs" ring={false} /><b className="flex-1" translate="no">{n}</b><span className={`grid h-9 w-9 place-items-center rounded-full ${yes ? 'bg-surface-2 text-muted' : 'bg-ink text-bg'}`}><X className="h-4 w-4" /></span><span className={`grid h-9 w-9 place-items-center rounded-full ${yes ? 'bg-brand text-on-brand' : 'bg-surface-2 text-muted'}`}><Check className="h-4 w-4" /></span></div>)}</div>
)
const Home = () => (
  <svg viewBox="0 0 280 150" aria-hidden="true" className="h-36 w-full"><path d="M62 104c46 20 62-54 104-44s24 40 62 16" fill="none" stroke="var(--brand)" strokeWidth="3.5" strokeDasharray="1 9" strokeLinecap="round" /><path d="M26 82 52 60l26 22v32H26Z" fill="var(--brand)" /><rect x="45" y="92" width="14" height="22" rx="2" fill="var(--surface)" /><circle cx="232" cy="72" r="30" fill="none" stroke="var(--accent)" strokeWidth="2.5" className="ping" /><circle cx="232" cy="72" r="10" fill="var(--accent)" /><circle cx="232" cy="72" r="3.5" fill="#fff" /></svg>
)

// Why people can travel with someone new
export default function Trust() {
  const items = [
    [Card, 'A real person behind every seat', 'Everyone who joins shows an ID and takes a live selfie in the app. The face is compared with the ID, and our team looks at every check that is not certain.'],
    [Ask, 'You choose who comes', 'People ask to join your trip. You see who they are and what others wrote about them, and you say yes or no.'],
    [Home, 'Your family can follow', 'Send a link home. They see where the group is, without an account, and only while you want it.'],
  ]
  return (
    <section id="safety" className="scroll-mt-20 bg-brand-soft py-20 md:py-28">
      <div className="wrap">
        <h2 className="max-w-[16ch] text-[clamp(2.1rem,4.4vw,3.6rem)]">New friends, not strangers</h2>
        <ul className="mt-12 grid gap-x-10 gap-y-12 md:grid-cols-3">{items.map(([Art, title, text]) => <li key={title}><div className="max-w-sm"><Art /></div><h3 className="mt-6 text-xl font-bold md:text-2xl">{title}</h3><p className="mt-2 leading-relaxed text-muted">{text}</p></li>)}</ul>
      </div>
    </section>
  )
}
