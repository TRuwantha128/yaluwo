import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { LanguageLinks } from '../i18n/LanguageMenu'
import { Logo } from './ui'

// Six links in a group at most. Everything else is in the search and on the pages themselves.
const GROUPS = [
  ['Travel', [
    ['Find trips', '/trips'],
    ['Create a trip', '/trips/new'],
    ['Destinations', '/world'],
    ['My world list', '/world/list'],
    ['Regular trips', '/regular'],
    ['Emergency card', '/card'],
  ]],
  ['Sri Lanka', [
    ['All places', '/places'],
    ['Ready-made trips', '/ready'],
    ['Plan for a budget', '/budget'],
    ['Find a guide', '/guides'],
    ['Empty vans going home', '/vans'],
    ['Share a van from the airport', '/airport-van'],
  ]],
  ['Good to know', [
    ['My first day in Sri Lanka', '/first-day'],
    ['Food and temples', '/taste'],
    ['The hill train', '/train'],
    ['Phrases with sound', '/phrases'],
    ['Poya days and festivals', '/calendar'],
    ['Roads today', '/roads'],
  ]],
  ['Yaluwo', [
    ['How it works', '/#how'],
    ['Safety', '/#safety'],
    ['Get the app', '/app'],
    ['Groups for offices and clubs', '/groups'],
    ['What sharing saves', '/impact'],
    ['Help centre', '/help'],
  ]],
  ['For partners', [
    ['Drive with Yaluwo', '/signup?role=DRIVER'],
    ['List your hotel or restaurant', '/signup?role=SUPPLIER'],
    ['Become a guide', '/guides/join'],
    ['Guide login', '/login?as=guide'],
  ]],
]
const LEGAL = [
  ['Terms of use', '/legal/terms'],
  ['Privacy notice', '/legal/privacy'],
  ['Cancellation and refunds', '/legal/cancellation'],
  ['Community guidelines', '/legal/community'],
]

// The hill country in the evening: nine arches and a small train. The colours follow the chosen theme.
const ARCHES = Array.from({ length: 9 }, (_, i) => 648 + i * 34)
function Hills() {
  return (
    <svg viewBox="0 0 1440 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="block h-28 w-full sm:h-40 lg:h-48">
      <circle cx="560" cy="104" r="34" fill="var(--accent)" />
      <path fill="var(--hill-1)" d="M0 128C120 84 210 78 320 112s170 20 260-16 170-54 268-16 150 58 250 24 220-52 342-8v104H0Z" />
      <path fill="var(--hill-2)" d="M0 152c90-26 190-34 300-10s190 30 300 4c40-9 70-9 110 6h180c50-30 110-52 190-38 120 20 220 6 360-20v106H0Z" />
      <path fill="var(--foot)" fillRule="evenodd" d={`M630 104h350v96H630Z${ARCHES.map((x) => `M${x} 200v-66a13 13 0 0 1 26 0v66Z`).join('')}`} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${716 + i * 50} 84)`}>
          <rect width="47" height="17" rx={i === 3 ? 6 : 3} fill="var(--train)" />
          {[6, 17, 28].map((x) => <rect key={x} x={x} y="4" width="8" height="6" rx="1.5" fill="var(--foot)" />)}
          <path d="M6 18.5h10M31 18.5h10" stroke="var(--foot)" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <path fill="var(--foot)" d="M0 176c110-20 210-52 330-58 130-6 220-16 318-14v52c40 26 90 36 150 34s120-14 164-40v-46c90-4 150 18 240 22s160-22 238-18v92H0Z" />
    </svg>
  )
}

function Group({ title, links }) {
  const [open, setOpen] = useState(false)
  return (
    <nav aria-label={title} className="border-b border-line md:border-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between py-4 text-start font-bold md:hidden">{title}<ChevronDown className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} /></button>
      <p className="hidden font-bold md:block">{title}</p>
      <ul className={`${open ? 'block' : 'hidden'} space-y-3 pb-5 text-muted md:mt-4 md:block md:pb-0`}>
        {links.map(([label, to]) => <li key={label}><Link to={to} className="hover:text-ink hover:underline hover:underline-offset-4">{label}</Link></li>)}
      </ul>
    </nav>
  )
}

const call = 'group block'
const big = 'block text-2xl font-bold tracking-tight group-hover:underline group-hover:underline-offset-4'

export default function Footer() {
  return (
    <footer className="foot mt-auto pt-16 print:hidden">
      <Hills />
      <div className="bg-[var(--foot)] pb-16 text-ink md:pb-0">
        <div className="wrap">
          <div className="flex flex-col gap-10 pb-10 pt-6 lg:flex-row lg:items-end lg:justify-between lg:pb-14">
            <div>
              <Logo />
              <p className="mt-5 max-w-lg text-xl font-medium leading-snug sm:text-2xl">Travel together anywhere, with people who have shown who they are.</p>
            </div>
            <ul className="flex flex-wrap gap-x-9 gap-y-5">
              <li><a href="tel:119" className={call}><span className="text-sm text-muted">Police in Sri Lanka</span> <b className={big}>119</b></a></li>
              <li><a href="tel:1990" className={call}><span className="text-sm text-muted">Ambulance in Sri Lanka</span> <b className={big}>1990</b></a></li>
              <li><Link to="/help-near" className={call}><span className="text-sm text-muted">If you need help</span> <b className={big}>Help near me</b></Link></li>
            </ul>
          </div>
          <div className="grid border-t border-line md:grid-cols-3 md:gap-x-8 md:gap-y-12 md:py-12 lg:grid-cols-5">{GROUPS.map(([title, links]) => <Group key={title} title={title} links={links} />)}</div>
          <div className="flex flex-col gap-8 py-8 md:border-t md:border-line lg:flex-row lg:items-start lg:justify-between">
            <div><LanguageLinks /></div>
            <div className="text-sm text-muted lg:me-28 lg:text-end">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 lg:justify-end">{LEGAL.map(([label, to]) => <li key={label}><Link to={to} className="hover:text-ink hover:underline hover:underline-offset-4">{label}</Link></li>)}</ul>
              <p className="mt-3">© {new Date().getFullYear()} Yaluwo. Made in Sri Lanka.</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
