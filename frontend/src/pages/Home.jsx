import { Navigate, useLocation } from 'react-router-dom'
import GlobeHero from '../components/home/GlobeHero'
import MeetPlanner from '../components/home/MeetPlanner'
import HowItWorks from '../components/home/HowItWorks'
import YourCountry from '../components/home/YourCountry'
import SixSides from '../components/home/SixSides'
import Trust from '../components/home/Trust'
import FirstSteps from '../components/FirstSteps'
import { Closing, ForDrivers, OpenTrips, OwnVans } from '../components/home/Sections'
import { useTrips } from '../hooks/useTrips'
import { useMyCountry } from '../lib/where'

// The film first, then bright pages where the photos bring the colour.
// Nothing here is about one country, until we know where the person lives.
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
      <div className="pt-20 md:pt-28"><HowItWorks /></div>
      <OpenTrips trips={trips} loading={loading} error={error} />
      <section id="meet" className="wrap scroll-mt-20 pb-20 md:pb-28"><MeetPlanner /></section>
      <SixSides />
      {mine === 'LK' && <OwnVans />}
      <Trust />
      {mine === 'LK' && <ForDrivers />}
      <Closing />
    </>
  )
}
