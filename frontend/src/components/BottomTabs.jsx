import { NavLink } from 'react-router-dom'
import { Compass, HandCoins, Home, Inbox, LayoutList, Map, MessageCircle, Plus, User } from 'lucide-react'
import { isGuide } from '../lib/guides'
import { useAuth } from '../auth/AuthProvider'

// Phones: the five places people go most, under the thumb (workflow section 20)
export default function BottomTabs() {
  const { user, mode, unread } = useAuth()
  if (!user || user.isAdmin) return null
  const guide = isGuide(user)
  const drives = user.roles.some((r) => ['DRIVER', 'FLEET'].includes(r))
  const tabs = mode === 'partner'
    ? [['/partner', 'Home', Home, true], ['/partner/requests', 'Requests', Inbox], drives ? ['/partner/vehicles', 'Vehicles', LayoutList] : guide ? ['/partner/guide-trips', 'Trips', Compass] : ['/partner/listings', 'Listings', LayoutList], ['/messages', 'Messages', MessageCircle], ['/partner/earnings', 'Earnings', HandCoins]]
    : [['/trips', 'Explore', Compass, true], ['/me', 'My trips', Map, true], ['/trips/new', 'Create', Plus], ['/messages', 'Messages', MessageCircle], ['/me/profile', 'Profile', User]]
  return (
    <nav aria-label="Main tabs" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">{tabs.map(([to, label, Icon, end]) => (
        <li key={to} className="min-w-0"><NavLink to={to} end={Boolean(end)} className={({ isActive }) => `flex min-w-0 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}>
          <span className={`relative grid h-7 w-7 place-items-center ${label === 'Create' ? 'rounded-xl bg-brand text-on-brand' : ''}`}><Icon className="h-5 w-5" />{label === 'Messages' && unread.messages > 0 && <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface" />}</span><span className="max-w-full truncate px-0.5">{label}</span>
        </NavLink></li>
      ))}</ul>
    </nav>
  )
}
