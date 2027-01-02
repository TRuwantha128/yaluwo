import { Navigate, useLocation } from 'react-router-dom'
import GlobeHero from '../components/home/GlobeHero'
import YourCountry from '../components/home/YourCountry'
import ChooseCountry from '../components/home/ChooseCountry'
import FirstSteps from '../components/FirstSteps'
import { ForDrivers, HowItWorks, OpenTrips, OwnVans, Promises } from '../components/home/Sections'
import { useTrips } from '../hooks/useTrips'

// The home page is for the whole world. Sri Lanka, where Yaluwo has its own vans, has its page at /places.
export default function Home() {
  const { trips, loading, error } = useTrips()
  const { hash } = useLocation()
  if (hash === '#plan') return <Navigate to="/places#plan" replace /> // old links to the route planner
  return (
    <>
      <GlobeHero />
      <div className="wrap"><FirstSteps className="mt-10" /></div>
      <YourCountry />
      <OpenTrips trips={trips} loading={loading} error={error} />
      <ChooseCountry />
      <HowItWorks />
      <OwnVans />
      <Promises />
      <ForDrivers />
    </>
  )
}
