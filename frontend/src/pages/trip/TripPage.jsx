import { tr, trServer } from '../../i18n/runtime.js'
import { formatDate } from '../../i18n/dates.js'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Accessibility, CalendarDays, Car, Check, Clock, ArrowRight, Flag as FlagIcon, GraduationCap, Lock, MapPinned, MessageCircle, Pencil, Route } from 'lucide-react'
import { get, post } from '../../api/client'
import { useAuth } from '../../auth/AuthProvider'
import { useTrip } from '../../hooks/useTrips'
import { useConfig, vehicleName, settingOf } from '../../config/useConfig'
import RouteMap from '../../maps/RouteMap'
import Chat from '../../components/Chat'
import { Notice, PageLoader, StatusBadge, input, useAction } from '../../components/form'
import { Cover, btn } from '../../components/ui'
import { dateRange, googleMapsRouteUrl, rs, stopDates, tripDays, nightsText } from '../../lib/format'
import { abroadTrip, flightTimes } from '../../lib/abroad'
import { useCountryPlaces } from '../../lib/regions'
import { COUNTRY, hoursFrom, nameOf } from '../../lib/world'
import { Flag } from '../../components/Flag'
import { AwayCover } from '../../components/WorldPhoto'
import FlightsPanel from './FlightsPanel'
import AbroadPanel from './AbroadPanel'
import HotelsPanel from './HotelsPanel'
import GoalPanel from './GoalPanel'
import CostPanel from './CostPanel'
import NotFound from '../NotFound'
import TripTabs, { NextStep, useTripTab } from './TripTabs'
import DayPlanner from '../../components/DayPlan'
import { PollsPanel, TakeAlongPanel } from './GroupPanels'
import { ExpensesPanel, GreenLine, GuidePanel, MatchBox, PackingPanel } from './TogetherPanels'
import ShareCard from './ShareCard'
import { TrainHint } from '../../components/TrainInfo'
import HolidayNote from '../../components/HolidayNote'
import RoadPanel from './RoadPanel'
import LostPanel from './LostPanel'
import DatesPanel from './DatesPanel'
import ReadyPanel from './ReadyPanel'
import SeatsPanel from './SeatsPanel'
import WayStopsPanel from './WayStopsPanel'
import { TicketList } from '../../components/Tickets'
import { ticketFor } from '../../lib/tickets'
import { buildDays } from '../../lib/dayplan'
import { keepPass, readPass } from '../../lib/pass'
import GatherPanel from './GatherPanel'
import MealsPanel from './MealsPanel'
import RoomsPanel from './RoomsPanel'
import About from '../../components/About'
import { CampusGate } from '../../components/Campus'
import { GroupGate } from '../../components/Groups'
import { AgainPanel, PrivatePanel, RepeatPanel } from './LinkPanels'
import MeetingPanel from './MeetingPanel'
import PriceMeter from '../../components/PriceMeter'
import { TRIP_ACCESS, accessName } from '../../lib/access'
import CheckInPanel from './CheckInPanel'
import SafetyPanel from './SafetyPanel'
import LivePanel from './LivePanel'
import { WomenNote } from '../TripsPage'
import RainPanel from './RainPanel'
import StoryPanel from './StoryPanel'
import ServicesPanel from './ServicesPanel'
import { PayPanel } from './TripMoney'
import { BookingPanel, DisputePanel, DuringTripPanel, JoinPanel, MembersPanel, PaymentStatusPanel, PersonChip, RequestsPanel, ReviewPanel, Section } from './TripPanels'

const TRACK = [
  ['OPEN', 'Open'],
  ['BOOKING', 'Booking'],
  ['PAYMENT_DUE', 'Payment'],
  ['CONFIRMED', 'Confirmed'],
  ['ONGOING', 'On the trip'],
  ['COMPLETED', 'Reviews'],
  ['CLOSED', 'Closed'],
]
const TRACK_AWAY = [['OPEN', 'Open'], ['BOOKING', 'Flights'], ['CONFIRMED', 'Confirmed'], ['ONGOING', 'On the trip'], ['COMPLETED', 'Reviews'], ['CLOSED', 'Closed']]
const ORDER = ['DRAFT', 'UNDER_REVIEW', 'OPEN', 'FULL', 'BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING', 'COMPLETED', 'CLOSED']

// Every trip has exactly one status; this shows where it is on the path
function StatusTrack({ status, away }) {
  if (status === 'CANCELLED') return null
  const at = ORDER.indexOf(status === 'FULL' ? 'OPEN' : status)
  return (
    <ol tabIndex={0} className="scrollbar-none flex gap-1 overflow-x-auto" aria-label="Trip progress">
      {(away ? TRACK_AWAY : TRACK).map(([s, label]) => {
        const i = ORDER.indexOf(s)
        const done = at > i
        const now = at === i || (s === 'OPEN' && status === 'FULL')
        return (
          <li key={s} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${now ? 'bg-brand text-on-brand' : done ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-muted'}`}>
            {done && <Check className="h-3.5 w-3.5" />} {label}
          </li>
        )
      })}
    </ol>
  )
}

function OrganiserBar({ trip, reload }) {
  const a = useAction()
  const config = useConfig()
  const [cancel, setCancel] = useState(false)
  const [reason, setReason] = useState('')
  const min = settingOf(config, 'trips.min_group', 2)
  return (
    <Section title="Organiser" text={{ DRAFT: 'Your trip is a draft. Finish it and publish.', UNDER_REVIEW: 'Yaluwo is checking your first trip (within 24 hours).', OPEN: 'Accept people who fit. When you are ready, lock the group and book transport.', FULL: 'Every seat is taken. Lock the group to book transport.', BOOKING: 'Book transport, then ask everyone to pay.', PAYMENT_DUE: 'Everyone pays their own share. The trip is confirmed when all have paid.', CONFIRMED: 'Everything is booked and paid.', ONGOING: 'Have a great trip! Everyone checks in at the first pickup.', COMPLETED: 'The trip is over. Rate your driver and trip mates.', CLOSED: 'This trip is closed.', CANCELLED: 'This trip was cancelled. Refunds go back the way people paid.', ...(abroadTrip(trip) && { OPEN: 'Accept people who fit. When you are ready, lock the group and choose the flights.', FULL: 'Every seat is taken. Lock the group and choose the flights.', BOOKING: 'Everyone gets a flight now. The trip is confirmed when all have a ticket.', CONFIRMED: 'Everyone has a ticket. Check the days and the meeting point.', ONGOING: 'Have a great trip!', COMPLETED: 'The trip is over. Rate your trip mates.', CANCELLED: 'This trip was cancelled.' }) }[trip.status]}>
      <div className="flex flex-wrap gap-2">
        {['DRAFT', 'OPEN', 'FULL'].includes(trip.status) && <Link to={`/trips/${trip.code}/edit`} className={btn.ghost}><Pencil className="h-4 w-4" /> Edit</Link>}
        {trip.status === 'DRAFT' && <Link to={`/trips/${trip.code}/edit`} className={btn.accent}>Finish and publish</Link>}
        {['OPEN', 'FULL'].includes(trip.status) && (
          <button disabled={a.busy || trip.members.length < min} onClick={() => a.run(async () => { await post(`/trips/${trip.code}/lock`); reload() })} className={btn.primary} title={trip.members.length < min ? `At least ${min} people` : ''}>
            <Lock className="h-4 w-4" /> Lock the group ({trip.members.length})
          </button>
        )}
        {!['ONGOING', 'COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status) && <button onClick={() => setCancel(!cancel)} className={`${btn.ghost} text-danger`}>Cancel trip</button>}
      </div>
      {trip.waiting > 0 && <p className="mt-3 text-sm">{trip.waiting === 1 ? '1 person is on the waiting list.' : `${trip.waiting} people are on the waiting list.`} They get a message when a seat is free.</p>}
      {cancel && (
        <div className="mt-4 space-y-3 rounded-2xl bg-surface-2 p-4">
          {abroadTrip(trip) ? <p className="text-sm">Yaluwo took no money for this trip. Everyone asks their own airline and hotel about money back.</p> : <p className="text-sm">Everyone who paid gets 100% back. {trip.status === 'PAYMENT_DUE' || trip.status === 'CONFIRMED' ? 'Your listing deposit (if any) is kept and this counts as a strike.' : ''}</p>}
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tell the group why" className={input} />
          <button disabled={reason.length < 3 || a.busy} onClick={() => a.run(async () => { await post(`/trips/${trip.code}/cancel`, { reason }); reload() })} className={btn.accent}>Cancel the trip</button>
        </div>
      )}
      {a.error && <Notice tone="danger" className="mt-3">{a.error}</Notice>}
    </Section>
  )
}

function MemberBar({ trip, reload }) {
  const a = useAction()
  const [terms, setTerms] = useState(null)
  const beforePay = ['OPEN', 'FULL', 'BOOKING'].includes(trip.status)
  const paying = ['PAYMENT_DUE', 'CONFIRMED'].includes(trip.status)
  if (!beforePay && !paying) return null
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {beforePay && <button onClick={() => a.run(async () => { await post(`/trips/${trip.code}/leave`); reload() })} className="font-semibold text-muted hover:text-danger">Leave this trip</button>}
      {paying && !terms && <button onClick={() => a.run(async () => setTerms(await get(`/trips/${trip.code}/cancel-seat`)))} className="font-semibold text-muted hover:text-danger">Cancel my seat</button>}
      {terms && (
        <div className="w-full rounded-2xl bg-surface-2 p-4">
          <p className="font-semibold">{terms.rule}</p>
          <p className="mt-1 text-muted">Refund: {rs(terms.refund)} of {rs(terms.paid)} paid.</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => setTerms(null)} className={btn.ghost}>Keep my seat</button>
            <button onClick={() => a.run(async () => { await post(`/trips/${trip.code}/cancel-seat`, {}); reload() })} className={btn.accent}>Cancel my seat</button>
          </div>
        </div>
      )}
      {a.error && <Notice tone="danger" className="w-full">{a.error}</Notice>}
    </div>
  )
}

function ReportTrip({ trip }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [done, setDone] = useState(false)
  const config = useConfig()
  if (done) return <p className="text-xs text-muted">Reported. Thank you.</p>
  if (!open) return <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-danger"><FlagIcon className="h-3.5 w-3.5" /> Report</button>
  return (
    <span className="flex items-center gap-2">
      <select value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-full bg-surface-2 px-3 py-1.5 text-xs">
        <option value="">Why?</option>
        {(config?.lists?.REPORT_REASON ?? []).map((r) => <option key={r.code}>{r.label_en}</option>)}
      </select>
      <button disabled={!reason} onClick={async () => { await post('/reports', { targetType: 'TRIP', tripCode: trip.code, reason }); setDone(true) }} className="text-xs font-semibold text-danger">Send</button>
    </span>
  )
}

// The gates of the day plan, and what one person pays there
function TicketsPanel({ trip }) {
  const ids = [...new Set([...trip.stops.map((s) => s.placeRef), ...buildDays({ stops: trip.stops, legs: trip.legs, plan: trip.dayPlan, startTime: trip.startTime }).flatMap((d) => d.items.map((x) => (x.kind === 'visit' ? x.place?.id : null)))])].filter(ticketFor)
  if (!ids.length || ['COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status)) return null
  return <Section id="tickets" title="Entrance tickets" text="For the places in the day plan. Each person pays at the gate, not on Yaluwo."><TicketList ids={ids} /></Section>
}

const SummaryLink = ({ trip }) => <Link to={`/trips/${trip.code}/summary`} className="flex items-center justify-between gap-4 rounded-3xl bg-brand p-6 text-on-brand hover:bg-brand-strong"><span><b className="block text-xl">Your trip in one page</b><span>The places, the distance, what you spent and the photos.</span></span><ArrowRight className="h-6 w-6 shrink-0" /></Link>

export default function TripPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const config = useConfig()
  const { trip, loading, error, reload } = useTrip(id)
  const [times, setTimes] = useState(null)
  const land = COUNTRY[trip?.country]
  const { list: pool } = useCountryPlaces(land)
  const sights = useMemo(() => (land ? pool.filter((p) => p.lat != null && p.theme !== 'town') : undefined), [land, pool])
  const flights = useMemo(() => flightTimes(trip?.stops ? trip : null, times), [trip, times])
  const shift = land && trip ? hoursFrom(land.tz, new Date(`${trip.startDate}T06:00:00Z`)) : 0
  const [tab, setTab, opened] = useTripTab(id, Boolean(trip?.viewer))
  // People on the trip always have it on the phone, without pressing anything
  useEffect(() => {
    if (!trip?.viewer || !user || !['ORGANISER', 'MEMBER'].includes(trip.viewer.role) || !['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING'].includes(trip.status)) return
    const t = setTimeout(() => keepPass(trip, user.fullName), 2500)
    return () => clearTimeout(t)
  }, [trip, user, tab])
  if (loading) return <PageLoader />
  if (!trip && error !== 'NOT_FOUND' && readPass(id)) return <Navigate to={`/trips/${id}/pass`} replace />
  if (error === 'NOT_FOUND' || !trip) return <NotFound />

  if (trip.groupOnly) return <GroupGate code={id} />
  if (trip.campusOnly) return <CampusGate campus={trip.campusOnly} code={id} />

  const role = trip.viewer.role
  const inside = ['ORGANISER', 'MEMBER', 'ADMIN'].includes(role)
  const away = abroadTrip(trip)
  const legs = trip.legs ?? []
  const hm = (m) => `${Math.floor(m / 60)} h ${m % 60} min`

  const over = ['COMPLETED', 'CLOSED', 'CANCELLED'].includes(trip.status)
  const booked = ['BOOKING', 'PAYMENT_DUE', 'CONFIRMED', 'ONGOING', 'COMPLETED'].includes(trip.status)
  const mine = role === 'ORGANISER'
  const routeCard = (
    <Section title="Route" action={<a href={googleMapsRouteUrl(trip.stops)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><MapPinned className="h-4 w-4" /> Open in Google Maps</a>}>
      <RouteMap stops={trip.stops} className="h-[300px] rounded-2xl ring-1 ring-line md:h-[360px]" />
      <ol className="mt-5">
        {trip.stops.map((s, i) => (
          <li key={i}>
            <div className="flex items-center gap-3 text-sm">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold bg-brand text-on-brand`}>{i + 1}</span>
              <span className="font-semibold">{s.name}</span>
              <span className="text-muted">{stopDates(trip.startDate, trip.stops)[i]}{s.nights > 0 && ` · ${tr(nightsText(s.nights))}`}</span>
            </div>
            {legs[i] && i < trip.stops.length - 1 && <p className="ms-3.5 border-s-2 border-dotted border-line py-2 ps-6 text-xs text-muted">{legs[i].km} km{away ? '' : ` · ${hm(legs[i].minutes)}`}</p>}
          </li>
        ))}
      </ol>
      {!away && <TrainHint trip={trip} />}
      {!away && !over && <HolidayNote from={trip.startDate} to={trip.endDate} stops={trip.stops} className="mt-5" />}
    </Section>
  )
  const dayCard = trip.stops.length > 1 && <Section title="Day by day"><DayPlanner key={JSON.stringify(trip.dayPlan)} trip={trip} canEdit={role === 'ORGANISER' && !over} pool={sights} flights={flights} shift={shift} /></Section>
  const aboutCard = trip.description && <Section title="About this trip"><p className="whitespace-pre-wrap">{trip.description}</p></Section>

  // People on the trip get five tabs. Visitors, drivers and staff see one page.
  const tabs = ['ORGANISER', 'MEMBER'].includes(role) && {
    today: (
      <>
        <NextStep trip={trip} mine={mine} />
        {mine && <OrganiserBar trip={trip} reload={reload} />}
        {trip.private && ['OPEN', 'FULL'].includes(trip.status) && <PrivatePanel trip={trip} reload={reload} />}
        <ReadyPanel trip={trip} />
        {mine && <RequestsPanel trip={trip} reload={reload} />}
        <JoinPanel trip={trip} user={user} reload={reload} />
        <MeetingPanel key={`${trip.startTime}${trip.meetPlace}`} trip={trip} reload={reload} />
        {['COMPLETED', 'CLOSED'].includes(trip.status) && <SummaryLink trip={trip} />}
        <ReviewPanel trip={trip} />
        <GatherPanel trip={trip} />
        <DuringTripPanel trip={trip} reload={reload} />
        {mine && <CheckInPanel trip={trip} reload={reload} />}
        <SafetyPanel trip={trip} user={user} />
        <LivePanel trip={trip} />
        {!away && <RoadPanel trip={trip} user={user} />}
        <LostPanel trip={trip} />
        {['COMPLETED', 'CLOSED'].includes(trip.status) && <AgainPanel trip={trip} />}
        {mine && !away && !trip.deal && !['DRAFT', 'UNDER_REVIEW', 'CANCELLED'].includes(trip.status) && <RepeatPanel trip={trip} />}
      </>
    ),
    plan: (
      <>
        {!away && booked && <BookingPanel trip={trip} reload={reload} />}
        {!away && booked && <ServicesPanel trip={trip} reload={reload} />}
        {!away && <GuidePanel trip={trip} reload={reload} />}
        <FlightsPanel trip={trip} reload={reload} onTimes={setTimes} />
        {away && <HotelsPanel trip={trip} />}
        {away && !over && <AbroadPanel trip={trip} />}
        {!away && <RainPanel trip={trip} reload={reload} />}
        {routeCard}
        {dayCard}
        {!away && <WayStopsPanel trip={trip} />}
        {aboutCard}
      </>
    ),
    group: (
      <>
        <DatesPanel trip={trip} reload={reload} />
        <PollsPanel trip={trip} />
        <SeatsPanel trip={trip} />
        <RoomsPanel trip={trip} />
        <MealsPanel trip={trip} />
        <PackingPanel trip={trip} />
      </>
    ),
    money: (
      <>
        {!away && trip.myMoney && ['PAYMENT_DUE', 'CONFIRMED', 'ONGOING'].includes(trip.status) && <PayPanel trip={trip} />}
        {mine && !away && <PaymentStatusPanel trip={trip} reload={reload} />}
        {away && !over && tab === 'money' && <CostPanel trip={trip} />}
        <GoalPanel trip={trip} />
        <ExpensesPanel trip={trip} />
        {!away && <TicketsPanel trip={trip} />}
        <DisputePanel trip={trip} />
      </>
    ),
    photos: <StoryPanel trip={trip} />,
  }

  return (
    <div className="pb-16 pt-20">
      <div className="relative h-[38vh] min-h-64 overflow-hidden">
        {away && !trip.cover ? <AwayCover trip={trip} /> : <Cover src={trip.cover} kind={trip.stops[1]?.kind ?? trip.stops[0]?.kind} alt={trip.title} />}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
      </div>
      <div className="wrap -mt-28">
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={trip.status} />
            {trip.private && <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-bg"><Lock className="h-3.5 w-3.5" /> <span>Private trip</span></span>}
            {trip.circle && <Link to={`/groups/${trip.circle.code}`} className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-bg"><Lock className="h-3.5 w-3.5" /> <span translate="no">{trip.circle.name}</span></Link>}
            {trip.campus && <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-bg"><GraduationCap className="h-3.5 w-3.5" /> <span>{trip.campus.name}</span></span>}
            {trip.womenOnly && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">Women only</span>}
            {trip.genderRule === 'MEN' && <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-on-brand">Men only</span>}
            {away && <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-line"><Flag cc={trip.country} className="w-5" /> <span translate="no">{land && nameOf(land)}</span></span>}
            {trip.flexible && <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-line">Flexible route</span>}
            <span className="rounded-full bg-surface px-2.5 py-1 font-mono text-xs ring-1 ring-inset ring-line">{trip.code}</span>
          </div>
          {trip.access?.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{trip.access.map((k) => <li key={k} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-sm font-semibold ring-1 ring-inset ring-line"><Accessibility className="h-4 w-4 text-brand" /> <span>{accessName(TRIP_ACCESS, k)}</span></li>)}</ul>}
          <h1 className="mt-3 text-4xl font-bold tracking-[-0.03em] md:text-5xl">{trip.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-muted">
            <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> {dateRange(trip.startDate, trip.stops)}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {trip.startTime ? <span>{`Starts at ${trip.startTime}`}</span> : <span>{tripDays(trip.stops) === 1 ? '1 day' : `${tripDays(trip.stops)} days`}</span>}</span>
            {trip.km && <span className="flex items-center gap-1.5"><Route className="h-4 w-4" /> {trip.km} km{trip.routeSource === 'ESTIMATE' ? ' (est.)' : ''}</span>}
            {trip.vehicle && <span className="flex items-center gap-1.5"><Car className="h-4 w-4" /> {vehicleName(config, trip.vehicle)}</span>}
          </p>
          <div className="mt-5"><StatusTrack status={trip.status} away={away} /></div>
        </div>

        {trip.womenOnly && !inside && <WomenNote hidden={trip.namesHidden} className="mt-6" />}
        {params.get('published') && <Notice tone="success" className="mt-6">{trip.private ? 'Your private trip is ready. Send the link below to your group.' : 'Your trip is live on the Trip Board. Share it with friends!'}</Notice>}
        {params.get('review') && <Notice className="mt-6">Thanks! Yaluwo checks your first trip within 24 hours. You'll get an email.</Notice>}
        {trip.status === 'CANCELLED' && <Notice tone="danger" className="mt-6">This trip was cancelled{trip.cancelReason ? `: ${trip.cancelReason}` : '.'} Anything paid is refunded.</Notice>}
        {trip.rejectedReason && trip.status === 'DRAFT' && <Notice tone="warning" className="mt-6">Yaluwo asked for changes: {trip.rejectedReason}</Notice>}

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
          {tabs ? <TripTabs parts={tabs} tab={tab} setTab={setTab} opened={opened} /> : (
            <div className="min-w-0 space-y-6">
              <JoinPanel trip={trip} user={user} reload={reload} />
              {role === 'PARTNER' && <MeetingPanel key={`${trip.startTime}${trip.meetPlace}`} trip={trip} reload={reload} />}
              {!away && inside && booked && <BookingPanel trip={trip} reload={reload} />}
              {!away && inside && booked && <ServicesPanel trip={trip} reload={reload} />}
              {role === 'PARTNER' && <DuringTripPanel trip={trip} reload={reload} />}
              {role === 'PARTNER' && <LivePanel trip={trip} />}
              {role === 'PARTNER' && <RoadPanel trip={trip} user={user} />}
              {role === 'PARTNER' && <LostPanel trip={trip} />}
              {inside && <StoryPanel trip={trip} />}
              {inside && <ReviewPanel trip={trip} />}
              {routeCard}
              {dayCard}
              {!away && <WayStopsPanel trip={trip} />}
              {!away && <TicketsPanel trip={trip} />}
              {aboutCard}
              {inside && <DisputePanel trip={trip} />}
            </div>
          )}

          <aside className={`min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start ${tabs && tab !== 'group' ? 'max-lg:hidden' : ''}`}>
            <div className="rounded-3xl bg-surface p-6 ring-1 ring-line">
              {trip.price && <p className="text-sm text-muted"><span>{trip.status === 'OPEN' ? 'Each person, when every seat is taken' : 'Estimated per person'}</span><span className="block text-3xl font-bold tracking-tight text-ink">{rs(Math.round(trip.price))}</span><About rs={trip.price} className="block" /><span className="text-xs">transport share and booking fee; stays and food extra</span></p>}
              {trip.deal && <p className="mt-3 rounded-2xl bg-accent-soft px-4 py-3"><b>{`Empty van: ${trip.deal.saves}% less`}</b><span className="block text-sm">{`The whole van costs ${rs(trip.deal.price)}, not ${rs(trip.deal.normal)}. The driver goes home this way.`}</span></p>}
              {away && <p><b className="flex items-center gap-2.5 text-lg"><Flag cc={trip.country} /> <span translate="no">{land && nameOf(land)}</span></b><span className="mt-1 block text-sm text-muted">Everyone pays their own flight, hotel and tickets. Yaluwo takes no money for this trip.</span></p>}
              {trip.languages?.length > 0 && <p className="mt-3 text-sm"><span className="text-muted">The group speaks</span> <b>{trip.languages.map(tr).join(', ')}</b></p>}
              <PriceMeter trip={trip} inside={inside && role !== 'ADMIN'} />
              <div className="mt-5 border-t border-line pt-5"><PersonChip p={trip.organiser} sub={`Organiser${trip.organiser.tripsCompleted ? ` · ${trip.organiser.tripsCompleted} trips` : ''}`} /></div>
              {role !== 'ORGANISER' && <MatchBox trip={trip} user={user} />}
              {!away && <GreenLine trip={trip} />}
              <div className="mt-4 flex items-center justify-between">
                <ShareCard trip={trip} />
                {user && !inside && <ReportTrip trip={trip} />}
              </div>
              {role === 'MEMBER' && <div className="mt-4 border-t border-line pt-4"><MemberBar trip={trip} reload={reload} /></div>}
            </div>
            {inside && role !== 'ADMIN' && <TakeAlongPanel trip={trip} />}
            <MembersPanel trip={trip} reload={reload} />
            {inside && role !== 'ADMIN' && trip.threadId && (
              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-bold"><MessageCircle className="h-4 w-4" /> Group chat</p>
                <Chat threadId={trip.threadId} compact className="h-[480px]" />
              </div>
            )}
            {inside && trip.history?.length > 0 && (
              <Section title="Trip history">
                <ol className="space-y-2 text-sm">{trip.history.slice(0, 12).map((h, i) => <li key={i} className="flex justify-between gap-3"><span>{trServer(h.text)}</span><span className="shrink-0 text-xs text-muted">{formatDate(new Date(h.at), { day: 'numeric', month: 'short' })}</span></li>)}</ol>
              </Section>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
