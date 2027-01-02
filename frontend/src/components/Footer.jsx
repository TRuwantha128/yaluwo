import { Link } from 'react-router-dom'
import { LanguageLinks } from '../i18n/LanguageMenu'
import { Logo } from './ui'

const COLUMNS = {
  Travel: [
    ['Find trips', '/trips'],
    ['Empty vans going home', '/vans'],
    ['Regular trips', '/regular'],
    ['Groups for offices and clubs', '/groups'],
    ['Create a trip', '/trips/new'],
    ['Destinations', '/places'],
    ['Look around the world', '/world'],
    ['Guess the country', '/world/guess'],
    ['Book a flight (test)', '/flights'],
    ['Share a van from the airport', '/airport-van'],
    ['My first day in Sri Lanka', '/first-day'],
    ['Plan a route', '/#plan'],
    ['Plan for a budget', '/budget'],
    ['Find a guide', '/guides'],
    ['The hill train', '/train'],
    ['Food and temples', '/taste'],
    ['Poya days and festivals', '/calendar'],
    ['Roads today', '/roads'],
    ['Help near me', '/help-near'],
    ['Emergency card', '/card'],
    ['Ready-made trips', '/ready'],
    ['Village and craft visits', '/makers'],
    ['What sharing saves', '/impact'],
    ['Phrases with sound', '/phrases'],
  ],
  Yaluwo: [
    ['How it works', '/#how'],
    ['Safety', '/#safety'],
    ['Get the app', '/app'],
    ['Help centre', '/help'],
    ['Translate Yaluwo', '/translate'],
    ['Drive with Yaluwo', '/signup?role=DRIVER'],
    ['List your hotel or restaurant', '/signup?role=SUPPLIER'],
    ['Become a guide', '/guides/join'],
    ['Log in', '/login'],
    ['Guide login', '/login?as=guide'],
  ],
  Legal: [
    ['Terms of use', '/legal/terms'],
    ['Privacy notice', '/legal/privacy'],
    ['Cancellation and refunds', '/legal/cancellation'],
    ['Community guidelines', '/legal/community'],
  ],
}

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-line bg-surface-2 pb-16 md:pb-0">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="sm:col-span-3 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-muted">Group travel across Sri Lanka, with people who have shown who they are.</p>
          <div className="mt-5"><LanguageLinks /></div>
          <p className="mt-5 max-w-xs text-sm">Emergency on the road: <a href="tel:119" className="font-semibold underline underline-offset-4">Police 119</a>, <a href="tel:1990" className="font-semibold underline underline-offset-4">Suwa Seriya ambulance 1990</a>, <Link to="/help-near" className="font-semibold underline underline-offset-4">Help near me</Link></p>
        </div>
        {Object.entries(COLUMNS).map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <p className="font-bold">{title}</p>
            <ul className="mt-4 space-y-2.5 text-muted">
              {links.map(([label, to]) => (
                <li key={label}><Link to={to} className="hover:text-ink hover:underline hover:underline-offset-4">{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="wrap border-t border-line py-6 text-sm text-muted">© {new Date().getFullYear()} Yaluwo. Made in Sri Lanka.</p>
    </footer>
  )
}
