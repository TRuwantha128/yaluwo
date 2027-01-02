import { Link } from 'react-router-dom'
import { BedDouble, CarFront, Compass } from 'lucide-react'
import PageHero from '../components/PageHero'
import { ForDrivers } from '../components/home/Sections'
import { PLACE_BY_ID } from '../lib/places'
import VoteBox from './world/VoteBox'

const DOORS = [
  [CarFront, 'Drive', 'Take groups on the road, and sell the empty seats on your way home.', '/signup?role=DRIVER', 'nuwara'],
  [BedDouble, 'Host', 'Rooms and set menus for a whole group, booked and paid in one go.', '/signup?role=SUPPLIER', 'unawatuna'],
  [Compass, 'Guide', 'Show your licence once. Then choose your trips and your own price.', '/guides/join', 'sigiriya'],
]
export default function PartnersPage() {
  return (
    <>
      <PageHero photo="KE.maasai-mara" title="Work with Yaluwo" text="Groups look for people who know the road, the kitchen and the stories. We check every partner and hold the money safely until the trip is done." />
      <ul className="wrap grid gap-x-6 gap-y-10 md:grid-cols-3">{DOORS.map(([Icon, title, text, to, look]) => (
        <li key={title}><Link to={to} className="group block"><img src={PLACE_BY_ID[look].photos[0].src} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover" /><span className="mt-5 flex items-center gap-3 text-2xl font-bold tracking-tight group-hover:underline group-hover:underline-offset-4"><Icon className="h-7 w-7 text-brand" strokeWidth={1.7} /> <span>{title}</span></span><span className="mt-2 block text-lg text-muted">{text}</span></Link></li>
      ))}</ul>
      <p className="wrap mt-8 text-lg text-muted">Partners can start in Sri Lanka today. Other countries open one after another, and travellers vote for the next one.</p>
      <div className="wrap py-16"><VoteBox /></div>
      <ForDrivers />
    </>
  )
}
