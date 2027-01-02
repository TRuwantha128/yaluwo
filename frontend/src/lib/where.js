import { useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { chosenCountry, countryOfPhone, onCountry } from './globe'

// The country of the person who is logged in: what they chose, else the one of their mobile number.
// Before login we do not know it, so the website is the same for the whole world.
export function useMyCountry() {
  const { user } = useAuth()
  const chosen = useSyncExternalStore(onCountry, chosenCountry)
  return user ? (chosen ?? countryOfPhone(user.phone)) : null
}
// Pages that are only about Sri Lanka
const ISLAND = /^\/(places|ready|budget|guides|stays|experiences|vans|airport-van|first-day|taste|train|phrases|calendar|roads|help-near|listings?)(\/|$)/
// Sri Lanka is in the menu and in the footer for people from there, and on its own pages
export function useIsland() {
  const mine = useMyCountry()
  return ISLAND.test(useLocation().pathname) || mine === 'LK'
}
