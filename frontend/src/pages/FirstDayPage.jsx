import { Link } from 'react-router-dom'
import { BadgeCheck, Banknote, Bus, Plug, Shirt, ShieldAlert, Smartphone, Siren } from 'lucide-react'
import PageHero from '../components/PageHero'
import { btn } from '../components/ui'

// For people who come to Sri Lanka for the first time. Each fact has the page where it was read, and the month.
const PARTS = [
  { Icon: BadgeCheck, title: 'Before you fly: the ETA', text: ['Get an Electronic Travel Authorization (ETA) on the official website before you travel. The address ends with .gov.lk. Other websites look the same and take more money.', 'Since May 2026 people with a passport of 40 countries get the ETA for 30 days for free.', 'Your passport should be valid for six more months.'], links: [['Official ETA website', 'https://www.eta.gov.lk'], ['The 40 countries', 'https://www.immigration.gov.lk/content/files/visa/Free%20Tourist%20Visas%20for%20Nationals%20of%2040%20Selected%20Countries.pdf']] },
  { Icon: Smartphone, title: 'A SIM card', text: ['Dialog and SLT-Mobitel sell tourist SIM cards and eSIMs in the arrivals lobby. You need your passport.', 'At Dialog a plan for 30 days with 50 GB was Rs 2,450.'], links: [['Dialog tourist plans', 'https://dialog.lk/si/node/3115']] },
  { Icon: Banknote, title: 'Money', text: ['Take some rupees from a machine in the arrivals hall. Small shops, buses and three-wheelers want cash.', 'Ask for small notes. A driver often has no change for Rs 5,000.'], own: [['See prices in your money', '/trips']] },
  { Icon: Bus, title: 'From the airport', text: ['Bus 187 goes to Colombo Fort, day and night. It has air conditioning, and takes about 50 minutes.', 'The airport taxi has a desk in the arrivals hall with fixed prices. Pay there and keep the paper.', 'Going further, to Galle, Kandy or Ella? Share a van with people who land when you do.'], links: [['Airport: to and from', 'https://airport.lk/passenger_guide/getting_arround/to_&_from_airport']], own: [['Share a van from the airport', '/airport-van']] },
  { Icon: Plug, title: 'Electricity', text: ['230 volts. Most new places have sockets with three square holes, like in the United Kingdom. Old houses can have three round holes. Take an adapter for more than one kind.'] },
  { Icon: Shirt, title: 'Temples and clothes', text: ['Cover your shoulders and knees, and take off your shoes and hat.', 'Never turn your back to a Buddha for a photo.'], own: [['How to visit with respect', '/taste#manners']] },
  { Icon: ShieldAlert, title: 'Tricks to know', text: ['"The temple is closed today, I show you another place." Go and look yourself.', 'A friendly person brings you to a shop for gems, wood or tea and gets money for it. You can say no and leave.', 'Before a three-wheeler drives, agree on the price or ask for the meter. An app shows the price first.', 'Real guides carry a licence card from the tourism authority. Ask to see it.'], own: [['Find a checked guide', '/guides']] },
  { Icon: Siren, title: 'If you need help', text: ['Police 119. Ambulance 1990, for free. Tourist police 1912.'], own: [['Hospital and police near me', '/help-near']] },
]
export default function FirstDayPage() {
  return (
    <div className="pb-20">
      <PageHero photo="colombo" title="My first day in Sri Lanka" text="Eight things that make the first day easy, for people who come for the first time." />
      <div className="wrap mt-12 grid gap-x-12 gap-y-12 md:grid-cols-2">
        {PARTS.map(({ Icon, title, text, links = [], own = [] }) => (
          <section key={title}>
            <h2 className="flex items-center gap-3 text-2xl font-bold tracking-tight"><Icon className="h-6 w-6 shrink-0 text-brand" /> <span>{title}</span></h2>
            <ul className="mt-3 list-disc space-y-2 ps-5">{text.map((t) => <li key={t}>{t}</li>)}</ul>
            {(links.length > 0 || own.length > 0) && <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">{own.map(([l, to]) => <Link key={to} to={to} className="font-semibold text-brand underline underline-offset-4">{l}</Link>)}{links.map(([l, to]) => <a key={to} href={to} target="_blank" rel="noreferrer" className="font-semibold text-brand underline underline-offset-4">{l}</a>)}</p>}
          </section>
        ))}
      </div>
      <div className="wrap mt-14"><p className="max-w-[70ch] text-sm text-muted">We read this in January 2027. Rules and prices change, so look at the official pages before you travel.</p><div className="mt-6 flex flex-wrap gap-3"><Link to="/trips?country=LK" className={btn.primary}>See trips in Sri Lanka</Link><Link to="/phrases" className={btn.ghost}>Learn five words</Link></div></div>
    </div>
  )
}
