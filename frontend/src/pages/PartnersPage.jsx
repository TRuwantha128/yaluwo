import { Link } from 'react-router-dom'
import { ArrowRight, BedDouble, CarFront, Compass } from 'lucide-react'
import PageHero from '../components/PageHero'
import { ForDrivers } from '../components/home/Sections'
import VoteBox from './world/VoteBox'

const DOORS = [
  [CarFront, 'Drive', 'Take groups on the road, and sell the empty seats on your way home.', '/signup?role=DRIVER', 'bg-brand text-on-brand'],
  [BedDouble, 'Host', 'Rooms and set menus for a whole group, booked and paid in one go.', '/signup?role=SUPPLIER', 'bg-accent-soft'],
  [Compass, 'Guide', 'Show your licence once. Then choose your trips and your own price.', '/guides/join', 'bg-surface-2'],
]
export default function PartnersPage() {
  return (
    <>
      <PageHero title="Work with Yaluwo" text="Groups look for people who know the road, the kitchen and the stories. We check every partner and hold the money safely until the trip is done." />
      <ul className="wrap grid gap-4 md:grid-cols-3 md:gap-5">{DOORS.map(([Icon, title, text, to, look]) => (
        <li key={title}><Link to={to} className={`group flex h-full min-h-72 flex-col justify-between rounded-4xl p-7 md:p-9 ${look}`}><Icon className="h-11 w-11" strokeWidth={1.5} /><span className="mt-10 block"><span className="flex items-center justify-between gap-3 text-4xl font-bold tracking-tight">{title}<ArrowRight className="h-7 w-7 transition-transform group-hover:translate-x-1 rtl:-scale-x-100" /></span><span className="mt-3 block text-lg leading-snug">{text}</span></span></Link></li>
      ))}</ul>
      <p className="wrap mt-8 text-lg text-muted">Partners can start in Sri Lanka today. Other countries open one after another, and travellers vote for the next one.</p>
      <div className="wrap py-16"><VoteBox /></div>
      <ForDrivers />
    </>
  )
}
