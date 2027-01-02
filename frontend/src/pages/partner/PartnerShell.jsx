import { NavLink } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { isGuide } from '../../lib/guides'
import { CalendarDays, Car, IdCard, Gauge, HandCoins, Inbox, LayoutList, Send, Sun, Undo2 } from 'lucide-react'

const HOST_TABS = [
  ['/partner', 'Dashboard', Gauge],
  ['/partner/requests', 'Requests', Inbox],
  ['/partner/listings', 'Listings', LayoutList],
  ['/partner/earnings', 'Earnings', HandCoins],
]
const GUIDE_TABS = [
  ['/partner', 'Dashboard', Gauge],
  ['/partner/requests', 'Requests', Inbox],
  ['/partner/guide-trips', 'Trips to guide', Send],
  ['/partner/guide-calendar', 'Calendar', CalendarDays],
  ['/partner/listings', 'My profile', IdCard],
  ['/partner/earnings', 'Earnings', HandCoins],
]
const TABS = [
  ['/partner', 'Dashboard', Gauge],
  ['/partner/today', 'My day', Sun],
  ['/partner/requests', 'Requests', Inbox],
  ['/partner/offers', 'Find trips', Send],
  ['/partner/empty', 'Empty way home', Undo2],
  ['/partner/vehicles', 'Vehicles', Car],
  ['/partner/calendar', 'Calendar', CalendarDays],
  ['/partner/earnings', 'Earnings', HandCoins],
]

export default function PartnerShell({ title, text, children, action }) {
  const { user } = useAuth()
  const tabs = user.roles.some((r) => ['DRIVER', 'FLEET'].includes(r)) ? TABS : isGuide(user) ? GUIDE_TABS : HOST_TABS
  return (
    <div className="wrap pb-16 pt-24">
      <nav className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 pb-2" aria-label="Partner menu">
        {tabs.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => `inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-ink text-bg' : 'bg-surface ring-1 ring-inset ring-line hover:bg-surface-2'}`}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
          {text && <p className="mt-1 text-muted">{text}</p>}
        </div>
        {action}
      </div>
      <div className="mt-8">{children}</div>
    </div>
  )
}
