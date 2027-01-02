import { HousePlus, ScanFace, UserCheck } from 'lucide-react'

// Why people can travel with someone new
export default function Trust() {
  const items = [
    [ScanFace, 'A real person behind every seat', 'Everyone who joins shows an ID and takes a live selfie in the app. The face is compared with the ID, and our team looks at every check that is not certain.'],
    [UserCheck, 'You choose who comes', 'People ask to join your trip. You see who they are and what others wrote about them, and you say yes or no.'],
    [HousePlus, 'Your family can follow', 'Send a link home. They see where the group is, without an account, and only while you want it.'],
  ]
  return (
    <section id="safety" className="wrap scroll-mt-20 pb-20 md:pb-28">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.5fr]">
        <h2 className="max-w-[10ch] text-[clamp(2.1rem,4.4vw,3.6rem)]">New friends, not strangers</h2>
        <ul className="divide-y divide-line border-y border-line">{items.map(([Icon, title, text]) => <li key={title} className="grid gap-x-7 gap-y-3 py-8 sm:grid-cols-[3.5rem_1fr]"><Icon className="h-11 w-11 text-brand" strokeWidth={1.5} /><div><h3 className="text-xl font-bold md:text-2xl">{title}</h3><p className="mt-2 max-w-[60ch] text-lg leading-relaxed text-muted">{text}</p></div></li>)}</ul>
      </div>
    </section>
  )
}
