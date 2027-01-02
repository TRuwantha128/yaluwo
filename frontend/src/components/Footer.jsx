import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { LanguageLinks } from '../i18n/LanguageMenu'
import { Logo } from './ui'
import { COUNTRY, nameOf } from '../lib/world'
import { useIsland, useMyCountry } from '../lib/where'

// Six links in a group at most. Everything else is in the search and on the pages themselves.
const TRAVEL = ['Travel', [
  ['Find trips', '/trips'],
  ['Create a trip', '/trips/new'],
  ['Where can we meet?', '/meet'],
  ['Regular trips', '/regular'],
  ['Groups for offices and clubs', '/groups'],
  ['Emergency card', '/card'],
]]
const WORLD = ['The world', [
  ['All countries', '/world'],
  ['My world list', '/world/list'],
  ['Guess the country', '/world/guess'],
  ['Vote for your country', '/world#vote'],
]]
// Only for people from Sri Lanka, and on the pages about it
const ISLAND = [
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
]
const YALUWO = ['Yaluwo', [
  ['How it works', '/#how'],
  ['Safety', '/#safety'],
  ['Get the app', '/app'],
  ['What sharing saves', '/impact'],
  ['Translate Yaluwo', '/translate'],
  ['Help centre', '/help'],
]]
const PARTNERS = ['For partners', [
  ['Work with Yaluwo', '/partners'],
  ['Partner login', '/login?as=guide'],
]]
const LEGAL = [
  ['Terms of use', '/legal/terms'],
  ['Privacy notice', '/legal/privacy'],
  ['Cancellation and refunds', '/legal/cancellation'],
  ['Community guidelines', '/legal/community'],
]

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
  const island = useIsland()
  const c = COUNTRY[useMyCountry()]
  const groups = island ? [TRAVEL, ...ISLAND, YALUWO, PARTNERS] : [TRAVEL, WORLD, YALUWO, PARTNERS]
  return (
    <footer className="mt-20 print:hidden">
      <div className="border-t border-line bg-surface-2 pb-16 pt-14 md:pb-0 md:pt-20">
        <div className="wrap">
          <div className="flex flex-col gap-10 pb-12 lg:flex-row lg:items-end lg:justify-between lg:pb-16">
            <p className="display max-w-[15ch] text-[clamp(1.9rem,3.6vw,3rem)]">See you somewhere in the world</p>
            <ul className="flex flex-wrap gap-x-9 gap-y-5">
              {island ? <>
                <li><a href="tel:119" className={call}><span className="text-sm text-muted">Police in Sri Lanka</span> <b className={big}>119</b></a></li>
                <li><a href="tel:1990" className={call}><span className="text-sm text-muted">Ambulance in Sri Lanka</span> <b className={big}>1990</b></a></li>
                <li><Link to="/help-near" className={call}><span className="text-sm text-muted">If you need help</span> <b className={big}>Help near me</b></Link></li>
              </> : <>
                {c?.sos && <li className="block"><span className="text-sm text-muted">{`Emergency number: ${nameOf(c)}`}</span> <b className="block text-2xl font-bold tracking-tight" translate="no">{c.sos}</b></li>}
                <li><Link to="/card" className={call}><span className="text-sm text-muted">Before you go</span> <b className={big}>Make an emergency card</b></Link></li>
              </>}
            </ul>
          </div>
          <div className={`grid border-t border-line md:gap-x-8 md:gap-y-12 md:py-12 ${island ? 'md:grid-cols-3 lg:grid-cols-5' : 'md:grid-cols-4'}`}>{groups.map(([title, links]) => <Group key={title} title={title} links={links} />)}</div>
          <div className="flex flex-col gap-8 py-8 md:border-t md:border-line lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-wrap items-center gap-x-10 gap-y-5"><Logo /><LanguageLinks /></div>
            <div className="text-sm text-muted lg:me-28 lg:text-end">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 lg:justify-end">{LEGAL.map(([label, to]) => <li key={label}><Link to={to} className="hover:text-ink hover:underline hover:underline-offset-4">{label}</Link></li>)}</ul>
              <p className="mt-3" translate="no">© {new Date().getFullYear()} Yaluwo</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
