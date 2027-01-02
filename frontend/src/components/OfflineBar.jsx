import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { readCard } from '../lib/medicalCard'
import { savedPasses } from '../lib/pass'

// No internet: show the way to the trips that are on this phone
export default function OfflineBar() {
  const [off, setOff] = useState(() => navigator.onLine === false)
  const { pathname } = useLocation()
  useEffect(() => {
    const look = () => setOff(navigator.onLine === false)
    window.addEventListener('online', look); window.addEventListener('offline', look)
    return () => { window.removeEventListener('online', look); window.removeEventListener('offline', look) }
  }, [])
  const list = off ? savedPasses() : []
  const card = off && readCard()
  if ((!list.length && !card) || pathname.endsWith('/pass') || pathname === '/card') return null
  return (
    <aside aria-label="No internet" className="fixed inset-x-3 bottom-[5.25rem] z-[55] mx-auto max-w-lg rounded-3xl bg-ink p-5 pr-20 text-bg shadow-[0_24px_70px_-16px_rgba(0,0,0,0.55)] md:bottom-6 print:hidden">
      <p role="status" className="flex items-center gap-3 text-lg font-bold"><WifiOff className="h-5 w-5 shrink-0" /> <span>{list.length ? 'No internet. Your trips are on this phone.' : 'No internet'}</span></p>
      <ul className="mt-2 space-y-1">{list.map((p) => <li key={p.code}><Link to={`/trips/${p.code}/pass`} className="font-semibold underline underline-offset-4" translate="no">{p.title}</Link></li>)}{card && <li><Link to="/card" className="font-semibold underline underline-offset-4">My emergency card</Link></li>}</ul>
    </aside>
  )
}
