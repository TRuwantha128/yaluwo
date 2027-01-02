import { Navigate, useLocation } from 'react-router-dom'
import GlobeHero from '../components/home/GlobeHero'
import MeetPlanner from '../components/home/MeetPlanner'
import TryTrip from '../components/home/TryTrip'
import YourCountry from '../components/home/YourCountry'
import SixSides from '../components/home/SixSides'
import Trust from '../components/home/Trust'
import FirstSteps from '../components/FirstSteps'
import { Closing, ForDrivers, OpenTrips, OwnVans } from '../components/home/Sections'
import { useTrips } from '../hooks/useTrips'
import { useMyCountry } from '../lib/where'

// One day around the Earth: night with the film, dawn when friends find a place to meet, the day, and evening at the
// foot of the page. Nothing here is about one country, until we know where the person lives.
export default function Home() {
  const { trips, loading, error } = useTrips()
  const { hash } = useLocation()
  const mine = useMyCountry()
  if (hash === '#plan') return <Navigate to="/places#plan" replace /> // old links to the route planner
  if (hash === '#partners') return <Navigate to="/partners" replace />
  return (
    <>
      <GlobeHero />
      <div className="wrap"><FirstSteps className="mt-10" /></div>
      <YourCountry />
      <OpenTrips trips={trips} loading={loading} error={error} />
      <section id="meet" className="sky scroll-mt-16 pt-20 md:pt-28"><div className="wrap"><MeetPlanner /></div></section>
      <div aria-hidden="true" className="dawn h-56 md:h-80" />
      <TryTrip />
      <SixSides />
      {mine === 'LK' && <OwnVans />}
      <Trust />
      {mine === 'LK' && <ForDrivers />}
      <Closing />
    </>
  )
}
