import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { env } from './config/env.js'
import { errorHandler, limiter } from './middleware/http.js'
import { requireAuth } from './middleware/auth.js'
import authRoutes from './routes/auth.js'
import passkeyRoutes from './routes/passkeys.js'
import tipRoutes from './routes/tips.js'
import languageRoutes, { adminLanguages } from './routes/languages.js'
import circleRoutes from './routes/circles.js'
import regularRoutes from './routes/regular.js'
import reachRoutes, { driverDay } from './routes/day.js'
import adminLaunch from './routes/admin/launch.js'
import publicRoutes from './routes/public.js'
import meRoutes from './routes/me.js'
import tripRoutes from './routes/trips.js'
import chatRoutes from './routes/chat.js'
import partnerRoutes from './routes/partner.js'
import paymentRoutes from './routes/payments.js'
import serviceRoutes from './routes/services.js'
import supportRoutes from './routes/support.js'
import groupRoutes from './routes/group.js'
import liveRoutes from './routes/live.js'
import roadRoutes from './routes/road.js'
import beforeRoutes from './routes/before.js'
import lifeRoutes from './routes/grouplife.js'
import nextRoutes from './routes/next.js'
import flightRoutes from './routes/flights.js'
import ticketRoutes from './routes/tickets.js'
import awayRoutes from './routes/away.js'
import airportRoutes from './routes/airportvan.js'
import worldRoutes from './routes/world.js'
import afterRoutes from './routes/afterwards.js'
import alertRoutes from './routes/alerts.js'
import { driverDeals, publicDeals } from './routes/deals.js'
import pickupRoutes, { vanAccess } from './routes/pickups.js'
import safetyRoutes from './routes/safety.js'
import storyRoutes from './routes/story.js'
import friendRoutes from './routes/friends.js'
import togetherRoutes from './routes/together.js'
import { guideDesk, publicGuides } from './routes/guides.js'
import listingRoutes from './routes/listings.js'
import trustRoutes from './routes/trust.js'
import adminCore from './routes/admin/core.js'
import adminTeam, { staffJoin } from './routes/admin/team.js'
import ownerSetup from './routes/admin/setup.js'
import adminMoney from './routes/admin/money.js'
import adminSettings from './routes/admin/settings.js'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)
  app.disable('x-powered-by')
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }))
  // The website calls the API from its own address only
  app.use(cors({ origin: env.corsOrigins, credentials: true }))
  app.use(cookieParser())
  app.use(express.json({ limit: '1mb' }))

  const api = express.Router()
  api.use('/auth', authRoutes)
  api.use('/auth', passkeyRoutes)
  api.use('/', afterRoutes) // also files kept in the database, before the signed files
  api.use('/', beforeRoutes) // /trips/:code/dates, /ready, /seats, /way-stops (POST)
  api.use('/', lifeRoutes) // /trips/:code/gather, /meals, /rooms, /summary, /rates
  api.use('/', nextRoutes) // /me/first-steps, /me/campus, /help-near, /trips/:code/repeat
  api.use('/', flightRoutes) // /airports, /trips/:code/flights
  api.use('/', ticketRoutes) // /tickets, /tickets/offers
  api.use('/', awayRoutes) // /trips/:code/fly-ready, /hotels, /costs
  api.use('/', airportRoutes) // /airport-van
  api.use('/', worldRoutes) // /world/votes
  api.use('/', storyRoutes) // before the signed files, which also live under /files
  api.use('/', publicRoutes)
  api.use('/staff-join', limiter(20), staffJoin)
  api.use('/owner-setup', limiter(10, 60), ownerSetup)
  api.use('/', friendRoutes)
  api.use('/', alertRoutes) // /me/alerts
  api.use('/me', meRoutes)
  api.use('/', paymentRoutes) // includes the PayHere webhook (no login)
  api.use('/', tripRoutes)
  api.use('/', groupRoutes)
  api.use('/', liveRoutes)
  api.use('/', safetyRoutes)
  api.use('/', roadRoutes)
  api.use('/', publicDeals)
  api.use('/', pickupRoutes)
  api.use('/', togetherRoutes)
  api.use('/', tipRoutes)
  api.use('/', languageRoutes) // /languages
  api.use('/', circleRoutes) // /circles
  api.use('/', regularRoutes) // /regular
  api.use('/', reachRoutes) // /trips/:code/reach
  api.use('/', publicGuides)
  api.use('/', trustRoutes)
  api.use('/', serviceRoutes)
  api.use('/', supportRoutes)
  api.use('/', chatRoutes)
  api.use('/partner/guide', guideDesk)
  api.use('/partner', driverDay) // /partner/day
  api.use('/partner', driverDeals)
  api.use('/partner', vanAccess)
  api.use('/partner', listingRoutes)
  api.use('/partner', partnerRoutes)
  api.use('/admin', requireAuth, adminCore)
  api.use('/admin', requireAuth, adminSettings)
  api.use('/admin', requireAuth, adminLaunch)
  api.use('/admin', requireAuth, adminLanguages)
  api.use('/admin', requireAuth, adminTeam)
  api.use('/admin', requireAuth, adminMoney)
  api.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: `No API route ${req.method} ${req.path}` } }))

  app.use('/api/v1', api)
  app.use(errorHandler)
  return app
}
