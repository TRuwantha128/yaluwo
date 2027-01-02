import { Suspense, lazy, useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import BottomTabs from './components/BottomTabs'
import PicksTray from './components/PicksTray'
import QuickSearch from './components/QuickSearch'
import HelperPanel from './helper/HelperPanel'
import OfflineBar from './components/OfflineBar'
import Tour from './components/Tour'
import DemoBar, { DemoStart } from './demo/Demo'
import { SharingPill } from './pages/trip/LivePanel'
import { setLenis } from './lib/smoothScroll'
import PageGuard from './components/PageGuard'
import { RequireAuth } from './auth/guards'
import Login, { ForgotPassword, NotMe, ResetPassword } from './pages/auth/Login'
import { ConsentGate, DriverProfile, LegalPage, PersonProfile } from './pages/PublicPages'
import { PaymentReturnPage, PaymentTestPage } from './pages/trip/TripMoney'

// Destination pages load when first opened
const DestinationsPage = lazy(() => import('./pages/DestinationsPage'))
const DistrictPage = lazy(() => import('./pages/DistrictPage'))
const PlacePage = lazy(() => import('./pages/PlacePage'))
// Signed-in areas load when first opened
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })))
const Verify = lazy(() => import('./pages/me/Verify'))
const MyTrips = lazy(() => import('./pages/me/MyTrips'))
const Profile = lazy(() => import('./pages/me/Profile'))
const Security = lazy(() => import('./pages/me/Security'))
const Payments = lazy(() => import('./pages/me/Payments'))
const Messages = lazy(() => import('./pages/me/Messages'))
const partner = () => import('./pages/partner/PartnerPages')
const PartnerDashboard = named(partner, 'PartnerDashboard')
const PartnerRequests = named(partner, 'PartnerRequests')
const PartnerOffers = named(partner, 'PartnerOffers')
const PartnerVehicles = named(partner, 'PartnerVehicles')
const PartnerCalendar = named(partner, 'PartnerCalendar')
const PartnerEarnings = named(partner, 'PartnerEarnings')
const PartnerListings = lazy(() => import('./pages/partner/PartnerListings'))
const HelpPage = lazy(() => import('./pages/HelpPage'))
const services = () => import('./pages/ServicesPages')
const ServicesPage = named(services, 'ServicesPage')
const ListingPage = named(services, 'ListingPage')
const guides = () => import('./pages/GuidesPages')
const GuidesPage = named(guides, 'GuidesPage')
const GuideJoinPage = named(guides, 'GuideJoinPage')
const desk = () => import('./pages/partner/GuideDesk')
const GuideTrips = named(desk, 'GuideTrips')
const GuideCalendar = named(desk, 'GuideCalendar')
const GuideSheet = named(desk, 'GuideSheet')
const Signup = lazy(() => import('./pages/auth/Signup'))
const TripsPage = lazy(() => import('./pages/TripsPage'))
const CreateTrip = lazy(() => import('./pages/CreateTrip'))
const TripPage = lazy(() => import('./pages/trip/TripPage'))
const MeetPage = lazy(() => import('./pages/MeetPage'))
const PartnersPage = lazy(() => import('./pages/PartnersPage'))
const WorldPage = lazy(() => import('./pages/world/WorldPage'))
const CountryPage = lazy(() => import('./pages/world/CountryPage'))
const WorldPlacePage = lazy(() => import('./pages/world/WorldPlacePage'))
const GuessPage = lazy(() => import('./pages/world/GuessPage'))
const FirstDayPage = lazy(() => import('./pages/FirstDayPage'))
const AirportVanPage = lazy(() => import('./pages/AirportVanPage'))
const MyWorldPage = lazy(() => import('./pages/world/MyWorldPage'))
const StoryPage = lazy(() => import('./pages/StoryPage'))
const TrainPage = lazy(() => import('./pages/TrainPage'))
const PhrasesPage = lazy(() => import('./pages/PhrasesPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const RoadsPage = lazy(() => import('./pages/RoadsPage'))
const SummaryPage = lazy(() => import('./pages/trip/SummaryPage'))
const AppPage = lazy(() => import('./pages/AppPage'))
const StampsPage = lazy(() => import('./pages/me/StampsPage'))
const HelpNearPage = lazy(() => import('./pages/HelpNearPage'))
const ReadyPage = lazy(() => import('./pages/ReadyPage'))
const CardPage = lazy(() => import('./pages/CardPage'))
const ImpactPage = lazy(() => import('./pages/ImpactPage'))
const translate = () => import('./pages/TranslatePages')
const TranslatePage = named(translate, 'TranslatePage')
const TranslateLanguagePage = named(translate, 'TranslateLanguagePage')
const RegularPage = lazy(() => import('./pages/RegularPage'))
const DayPage = lazy(() => import('./pages/partner/DayPage'))
const groups = () => import('./pages/GroupsPages')
const GroupsPage = named(groups, 'GroupsPage')
const GroupPage = named(groups, 'GroupPage')
const GroupJoinPage = named(groups, 'GroupJoinPage')
const VansPage = lazy(() => import('./pages/VansPage'))
const EmptyVans = lazy(() => import('./pages/partner/EmptyVans'))
const TastePage = lazy(() => import('./pages/TastePage'))
const BudgetPage = lazy(() => import('./pages/BudgetPage'))
const team = () => import('./pages/admin/AdminTeam')
const StaffJoin = named(team, 'StaffJoin')
const OwnerSetup = named(team, 'OwnerSetup')
const FlightTicketsPage = lazy(() => import('./pages/FlightTicketsPage'))
const FlightTicketPage = lazy(() => import('./pages/FlightTicketPage'))
const PassPage = lazy(() => import('./pages/trip/PassPage'))
const FollowPage = lazy(() => import('./pages/FollowPage'))
const NoSafetyEmails = lazy(() => import('./pages/NoSafetyEmails'))
const AdminArea = lazy(() => import('./pages/admin/AdminArea'))
const AdminLogin = named(() => import('./pages/admin/AdminShell'), 'AdminLogin')
// Development only: try the camera without an account (this route is not in a production build)
const CaptureTest = import.meta.env.DEV ? lazy(() => import('./pages/CaptureTest')) : null
const DRIVERS = ['DRIVER', 'FLEET']
const PARTNER = [...DRIVERS, 'SUPPLIER', 'GUIDE', 'ACTIVITY']
const HOSTS = ['SUPPLIER', 'GUIDE', 'ACTIVITY']

let lenis

// Go to the top on page change, or to the #section in the link
function ScrollManager() {
  const { pathname, hash } = useLocation()
  const seen = useRef(null)
  useEffect(() => {
    if (!hash || seen.current !== pathname) {
      window.scrollTo(0, 0)
      lenis?.scrollTo(0, { immediate: true, force: true })
    }
    seen.current = pathname
    if (!hash) return
    // A page that loads later has its section a moment after the link was pressed
    let tries = 0
    let later
    const look = setInterval(() => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (!el && ++tries < 40) return
      clearInterval(look)
      if (el) later = setTimeout(() => { lenis?.resize(); window.scrollTo(0, document.getElementById(el.id).getBoundingClientRect().top + window.scrollY - 80) }, 250)
    }, 100)
    return () => { clearInterval(look); clearTimeout(later) }
  }, [pathname, hash])
  return null
}

export default function App() {
  useEffect(() => {
    // allowNestedScroll: the page keeps scrolling over sideways rows (cards, chips)
    lenis = new Lenis({ autoRaf: true, lerp: 0.12, allowNestedScroll: true })
    setLenis(lenis)
    return () => {
      lenis.destroy()
      lenis = undefined
      setLenis(null)
    }
  }, [])

  const { pathname } = useLocation()
  if (pathname.startsWith('/admin')) {
    return (
      <PageGuard at={pathname}><Suspense fallback={<div className="min-h-screen" />}>
        <DemoBar />
        <Routes>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/join/:token" element={<StaffJoin />} />
          <Route path="/admin/setup" element={<OwnerSetup />} />
          <Route path="/admin/setup/:token" element={<StaffJoin base="/owner-setup" />} />
          <Route path="/admin/*" element={<RequireAuth admin><AdminArea /></RequireAuth>} />
        </Routes>
      </Suspense></PageGuard>
    )
  }

  const auth = (el, role) => <RequireAuth role={role}>{el}</RequireAuth>
  return (
    <>
      <a href="#main" className="sr-only z-[90] rounded-2xl bg-brand px-5 py-3 font-semibold text-on-brand focus:not-sr-only focus:fixed focus:start-3 focus:top-3">Skip to the content</a>
      <ScrollManager />
      <ConsentGate />
      <Navbar />
      <SharingPill />
      <Tour />
      <OfflineBar />
      <DemoBar />
      <main id="main" tabIndex={-1} className="outline-none">
        <PageGuard at={pathname}>
        <Suspense fallback={<div className="min-h-screen" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/demo" element={<DemoStart />} />
            <Route path="/demo/team" element={<DemoStart side="team" />} />
            <Route path="/demo/driver" element={<DemoStart side="driver" />} />
            <Route path="/trips" element={<TripsPage />} />
            <Route path="/meet" element={<MeetPage />} />
            <Route path="/partners" element={<PartnersPage />} />
            <Route path="/vans" element={<VansPage />} />
            <Route path="/translate" element={<TranslatePage />} />
            <Route path="/translate/:code" element={<TranslateLanguagePage />} />
            <Route path="/regular" element={<RegularPage />} />
            <Route path="/groups" element={auth(<GroupsPage />)} />
            <Route path="/groups/join/:key" element={<GroupJoinPage />} />
            <Route path="/groups/:code" element={auth(<GroupPage />)} />
            <Route path="/trips/new" element={auth(<CreateTrip />)} />
            <Route path="/trips/:code/edit" element={auth(<CreateTrip />)} />
            <Route path="/trips/:id/summary" element={auth(<SummaryPage />)} />
            <Route path="/trips/:code/pass" element={<PassPage />} />
            <Route path="/trips/:id" element={<TripPage />} />
            <Route path="/follow/:token" element={<FollowPage />} />
            <Route path="/no-safety-emails/:token" element={<NoSafetyEmails />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
            <Route path="/not-me/:token" element={<NotMe />} />
            <Route path="/verify" element={auth(<Verify />)} />
            <Route path="/me" element={auth(<MyTrips />)} />
            {/* Older messages link here */}
            <Route path="/me/trips" element={<Navigate to="/me" replace />} />
            <Route path="/me/profile" element={auth(<Profile />)} />
            <Route path="/me/stamps" element={auth(<StampsPage />)} />
            <Route path="/me/payments" element={auth(<Payments />)} />
            <Route path="/settings/security" element={auth(<Security />)} />
            <Route path="/messages/:threadId?" element={auth(<Messages />)} />
            <Route path="/pay/test/:orderId" element={auth(<PaymentTestPage />)} />
            <Route path="/pay/return" element={auth(<PaymentReturnPage />)} />
            <Route path="/pay/cancelled" element={auth(<PaymentReturnPage cancelled />)} />
            <Route path="/partner" element={auth(<PartnerDashboard />, PARTNER)} />
            <Route path="/partner/today" element={auth(<DayPage />, DRIVERS)} />
            <Route path="/partner/requests" element={auth(<PartnerRequests />, PARTNER)} />
            <Route path="/partner/offers" element={auth(<PartnerOffers />, DRIVERS)} />
            <Route path="/partner/empty" element={auth(<EmptyVans />, DRIVERS)} />
            <Route path="/partner/vehicles" element={auth(<PartnerVehicles />, DRIVERS)} />
            <Route path="/partner/calendar" element={auth(<PartnerCalendar />, DRIVERS)} />
            <Route path="/partner/earnings" element={auth(<PartnerEarnings />, PARTNER)} />
            <Route path="/partner/listings" element={auth(<PartnerListings />, HOSTS)} />
            <Route path="/partner/guide-trips" element={auth(<GuideTrips />, ['GUIDE'])} />
            <Route path="/partner/guide-calendar" element={auth(<GuideCalendar />, ['GUIDE'])} />
            <Route path="/partner/jobs/:id" element={auth(<GuideSheet />, ['GUIDE'])} />
            <Route path="/guides" element={<GuidesPage />} />
            <Route path="/guides/join" element={<GuideJoinPage />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/story/:token" element={<StoryPage />} />
            <Route path="/train" element={<TrainPage />} />
            <Route path="/phrases" element={<PhrasesPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/roads" element={<RoadsPage />} />
            <Route path="/app" element={<AppPage />} />
            <Route path="/ready" element={<ReadyPage />} />
            <Route path="/makers" element={<ServicesPage page="makers" />} />
            <Route path="/card" element={<CardPage />} />
            <Route path="/help-near" element={<HelpNearPage />} />
            <Route path="/impact" element={<ImpactPage />} />
            <Route path="/taste" element={<TastePage />} />
            <Route path="/stays" element={<ServicesPage page="stays" />} />
            <Route path="/experiences" element={<ServicesPage page="experiences" />} />
            <Route path="/listings/:id" element={<ListingPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/drivers/:id" element={<DriverProfile />} />
            <Route path="/people/:id" element={<PersonProfile />} />
            <Route path="/legal/:slug" element={<LegalPage />} />
            <Route path="/world" element={<WorldPage />} />
            <Route path="/world/list" element={<MyWorldPage />} />
            <Route path="/world/guess" element={<GuessPage />} />
            <Route path="/first-day" element={<FirstDayPage />} />
            <Route path="/flights" element={<FlightTicketsPage />} />
            <Route path="/flights/ticket/:ref" element={<FlightTicketPage />} />
            <Route path="/airport-van" element={<AirportVanPage />} />
            <Route path="/world/:cc" element={<CountryPage />} />
            <Route path="/world/:cc/:place" element={<WorldPlacePage />} />
            <Route path="/places" element={<DestinationsPage />} />
            <Route path="/places/:districtId" element={<DistrictPage />} />
            <Route path="/places/:districtId/:placeId" element={<PlacePage />} />
            {CaptureTest && <Route path="/capture-test" element={<CaptureTest />} />}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        </PageGuard>
      </main>
      <Footer />
      <PicksTray />
      <HelperPanel />
      <QuickSearch />
      <BottomTabs />
    </>
  )
}
