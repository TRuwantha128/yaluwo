import AskHero from '../components/home/AskHero'
import Planner from '../components/home/Planner'
import ExploreMap from '../components/ExploreMap'
import FirstSteps from '../components/FirstSteps'
import { ForDrivers, HowItWorks, OpenTrips, Promises } from '../components/home/Sections'
import { useTrips } from '../hooks/useTrips'

// The home page: ask, see places, draw the route on a real map, then join or start a trip
export default function Home() {
  const { trips, loading, error } = useTrips()
  return (
    <>
      <AskHero />
      <div className="wrap"><FirstSteps className="mt-10" /></div>
      <Planner />
      <OpenTrips trips={trips} loading={loading} error={error} />
      <HowItWorks />
      <ExploreMap />
      <Promises />
      <ForDrivers />
    </>
  )
}
