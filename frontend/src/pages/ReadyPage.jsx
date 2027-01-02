import { Link } from 'react-router-dom'
import { ReadyTrips } from '../components/EmptyTrips'

// Good routes for somebody who does not know where to begin
export default function ReadyPage() {
  return (
    <div className="wrap pb-20 pt-28">
      <h1 className="text-[clamp(2.2rem,5vw,3.8rem)]">Ready-made trips</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Press one, choose your date, and invite people. You can change every place and every night.</p>
      <ReadyTrips className="mt-10" />
      <p className="mt-10 text-muted"><span>The months are the usual good time. Look at the weather before you go.</span> <Link to="/trips/new" className="font-semibold text-brand underline underline-offset-4">Plan your own route</Link></p>
    </div>
  )
}
