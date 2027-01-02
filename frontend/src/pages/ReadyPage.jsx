import { Link } from 'react-router-dom'
import { ReadyTrips } from '../components/EmptyTrips'
import PageHero from '../components/PageHero'

// Good routes for somebody who does not know where to begin
export default function ReadyPage() {
  return (
    <div className="wrap pb-20 pt-28">
      <PageHero photo="ella" bleed title="Ready-made trips" text="Press one, choose your date, and invite people. You can change every place and every night." />
      <ReadyTrips className="mt-10" />
      <p className="mt-10 text-muted"><span>The months are the usual good time. Look at the weather before you go.</span> <Link to="/trips/new" className="font-semibold text-brand underline underline-offset-4">Plan your own route</Link></p>
    </div>
  )
}
