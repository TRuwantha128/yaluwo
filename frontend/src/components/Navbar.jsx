import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { BadgeCheck, ChevronDown, CreditCard, LifeBuoy, LogOut, Map, Menu, MessageCircle, Plus, Repeat, Search, Shield, User, X, Stamp, HeartPulse } from 'lucide-react'
import { Avatar, Logo, btn } from './ui'
import { useAuth } from '../auth/AuthProvider'
import { initials } from '../lib/format'
import Notifications from './Notifications'
import { lang } from '../i18n/runtime.js'
import LanguageMenu from '../i18n/LanguageMenu'
import DisplayMenu from '../theme/DisplayMenu'
import { useIsland } from '../lib/where'
import { isGuide } from '../lib/guides'
import { openSearch } from './QuickSearch'

// Before login the menu is the same for the whole world. Sri Lanka comes with a person from there, or on its own pages.
const WORLD_LINKS = [
  ['Find trips', '/trips'],
  ['Destinations', '/world'],
  ['Where to meet', '/meet'],
]
const ISLAND_LINKS = [
  ['Sri Lanka', '/places'],
  ['Guides', '/guides'],
  ['Stays & food', '/stays'],
  ['Experiences', '/experiences'],
]
const PUBLIC_LINKS = [...WORLD_LINKS, ['How it works', '/#how'], ['For partners', '/partners']]
const PUBLIC_ISLAND = [...WORLD_LINKS, ...ISLAND_LINKS, ['For partners', '/partners']]
const TRAVELLER_LINKS = [...WORLD_LINKS, ['My world list', '/world/list'], ['My trips', '/me']]
const TRAVELLER_ISLAND = [...WORLD_LINKS, ...ISLAND_LINKS, ['My trips', '/me']]
const PARTNER_LINKS = [
  ['Dashboard', '/partner'],
  ['Requests', '/partner/requests'],
  ['Find trips', '/partner/offers'],
  ['Earnings', '/partner/earnings'],
]

const HOST_LINKS = [
  ['Dashboard', '/partner'],
  ['Requests', '/partner/requests'],
  ['Listings', '/partner/listings'],
  ['Earnings', '/partner/earnings'],
]
const GUIDE_LINKS = [
  ['Dashboard', '/partner'],
  ['Requests', '/partner/requests'],
  ['Trips to guide', '/partner/guide-trips'],
  ['Calendar', '/partner/guide-calendar'],
  ['Earnings', '/partner/earnings'],
]
const drives = (user) => user.roles.some((r) => ['DRIVER', 'FLEET'].includes(r))

function AccountMenu() {
  const { user, logout, isPartner, mode, setMode } = useAuth()
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const close = (e) => !box.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const switchMode = () => {
    const next = mode === 'partner' ? 'traveller' : 'partner'
    setMode(next)
    navigate(next === 'partner' ? '/partner' : '/me')
  }
  const item = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface-2'
  const notVerified = !user.verified

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1 rounded-xl p-1 pe-2 hover:bg-surface-2" aria-label={`${initials(user.fullName)}, account menu`} aria-expanded={open}>
        <Avatar name={user.fullName} size="h-8 w-8 text-xs" ring={false} />
        <ChevronDown className="h-4 w-4 text-muted @max-[21rem]:hidden" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="nav-pop absolute end-0 top-12 w-64 rounded-3xl bg-surface p-2 shadow-[0_16px_48px_-12px_rgba(11,43,54,0.28)] ring-1 ring-line">
            <div className="px-3 py-2">
              <p className="truncate font-bold">{user.fullName}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            {notVerified && (
              <Link to="/verify" className={`${item} text-accent`}><BadgeCheck className="h-4 w-4" /> Verify your ID</Link>
            )}
            <Link to="/me" className={item}><Map className="h-4 w-4" /> My trips</Link>
            <Link to="/me/profile" className={item}><User className="h-4 w-4" /> Profile</Link>
            <Link to="/me/stamps" className={item}><Stamp className="h-4 w-4" /> My travel stamps</Link>
            <Link to="/card" className={item}><HeartPulse className="h-4 w-4" /> <span>Emergency card</span></Link>
            <Link to="/me/payments" className={item}><CreditCard className="h-4 w-4" /> Payments</Link>
            <Link to="/settings/security" className={item}><Shield className="h-4 w-4" /> Login, security and data</Link>
            <Link to="/help" className={item}><LifeBuoy className="h-4 w-4" /> Help</Link>
            {isPartner && (
              <button onClick={switchMode} className={item}><Repeat className="h-4 w-4" /> {mode === 'partner' ? 'Switch to travelling' : drives(user) ? 'Switch to driving' : isGuide(user) ? 'Switch to guiding' : 'Switch to hosting'}</button>
            )}
            <div className="my-1 border-t border-line" />
            <button onClick={async () => { await logout(); navigate('/') }} className={`${item} text-muted`}><LogOut className="h-4 w-4" /> Log out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// The bar is one line. Links that do not fit (long words, small laptop, large text) wrap to a hidden
// second row; they are taken out of the tab order here and stay reachable in the menu button's list.
function useLinksThatFit(links) {
  const row = useRef(null)
  const [fit, setFit] = useState(links.length)
  useLayoutEffect(() => {
    const el = row.current
    const measure = () => {
      const items = [...el.children]
      setFit(items.filter((li) => li.offsetWidth && li.offsetTop === items[0].offsetTop && li.offsetLeft + li.offsetWidth <= el.clientWidth + 1).length)
    }
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    document.fonts?.ready.then(measure)
    return () => seen.disconnect()
  }, [links])
  return [row, fit]
}

export default function Navbar() {
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [overFilm, setOverFilm] = useState(pathname === '/')
  const [open, setOpen] = useState(false)
  const { hash } = useLocation()
  const { user, ready, mode, unread } = useAuth()

  useEffect(() => {
    const onScroll = () => { setScrolled(window.scrollY > 8); const film = document.getElementById('film'); setOverFilm(Boolean(film) && film.getBoundingClientRect().bottom > 90) }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])

  useEffect(() => setOpen(false), [pathname, hash])

  const island = useIsland()
  const links = !user ? (island ? PUBLIC_ISLAND : PUBLIC_LINKS) : mode === 'partner' ? (drives(user) ? PARTNER_LINKS : isGuide(user) ? GUIDE_LINKS : HOST_LINKS) : island ? TRAVELLER_ISLAND : TRAVELLER_LINKS
  const [row, fit] = useLinksThatFit(links)
  const allFit = fit >= links.length
  const linkClass = ({ isActive }) => `block whitespace-nowrap rounded-lg px-3 py-2 transition-colors ${isActive && !hash ? 'text-brand' : 'text-ink hover:bg-surface-2'}`
  const icon = 'grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-surface-2'

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-colors ${overFilm ? 'sky border-transparent' : `bg-bg ${scrolled || open ? 'border-line' : 'border-transparent'}`}`}>
      <nav className="wrap @container" aria-label="Main">
        <div className="flex h-[var(--nav)] items-center gap-2 sm:gap-4">
        <Logo word={user ? '@max-[19rem]:hidden' : ''} />
        <ul ref={row} className="relative ms-3 hidden h-12 min-w-0 flex-1 flex-wrap items-center gap-y-6 overflow-hidden p-1 text-[0.94rem] font-semibold lg:flex">
          {links.map(([label, to], i) => (
            <li key={label} className={i < fit ? '' : 'invisible'}>
              {to.includes('#') ? (
                <Link to={to} className={linkClass({ isActive: false })}>{label}</Link>
              ) : (
                <NavLink to={to} end={!['/places'].includes(to)} className={linkClass}>{label}</NavLink>
              )}
            </li>
          ))}
        </ul>
        <div className="ms-auto flex shrink-0 items-center gap-1">
          <button onClick={openSearch} className={`${icon} @max-[24rem]:!hidden`} aria-label="Search everything" title="Search (Ctrl K)"><Search className="h-5 w-5" /></button>
          <LanguageMenu />
          <DisplayMenu className="@max-[22rem]:hidden" />
          {ready && !user && (
            <>
              <Link to="/login" className="hidden whitespace-nowrap rounded-2xl px-4 py-2.5 text-[0.94rem] font-semibold hover:bg-surface-2 sm:block">Log in</Link>
              <Link to="/signup" className={`${btn.primary} whitespace-nowrap !px-4 !py-2.5 text-[0.94rem] ${lang === 'en' ? '@max-[20rem]:!hidden' : '@max-[24rem]:!hidden'}`}>Sign up</Link>
            </>
          )}
          {user && (
            <>
              {mode !== 'partner' && (
                <Link to="/trips/new" className={`${btn.primary} me-1 !hidden !px-4 !py-2.5 text-[0.94rem] sm:!inline-flex`}>
                  <Plus className="h-4 w-4" /> Create a trip
                </Link>
              )}
              <Link to="/messages" className={`relative ${icon} !hidden md:!grid`} aria-label={`Messages${unread.messages ? `, ${unread.messages} unread` : ''}`}>
                <MessageCircle className="h-5 w-5" />
                {unread.messages > 0 && <span className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent">{unread.messages > 9 ? '9+' : unread.messages}</span>}
              </Link>
              <Notifications />
              <AccountMenu />
            </>
          )}
          <button onClick={() => setOpen(!open)} className={`${icon} ${allFit ? 'lg:!hidden' : ''}`} aria-label="Menu" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        </div>
      </nav>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className={`overflow-hidden ${allFit ? 'lg:hidden' : ''}`}>
            <ul className="wrap divide-y divide-line border-t border-line pb-4 text-lg font-semibold">
              {links.map(([label, to]) => <li key={label}><Link to={to} onClick={() => setOpen(false)} className="block py-3.5">{label}</Link></li>)}
              {user && mode !== 'partner' && <li><Link to="/trips/new" className="block py-3.5 text-brand">Create a trip</Link></li>}
              {!user && <li><Link to="/login" className="block py-3.5">Log in</Link></li>}
              {!user && <li><Link to="/signup" className="block py-3.5">Sign up</Link></li>}
              <li><button onClick={() => { setOpen(false); openSearch() }} className="block w-full py-3.5 text-start">Search</button></li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
