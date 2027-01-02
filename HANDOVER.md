# Yaluwo handover

Checked against *Platform Workflow v3*. Setup steps are in `README.md`.

## Before you put this online (in this order)

1. **Email service.** Set `RESEND_API_KEY` or `BREVO_API_KEY`, and `MAIL_FROM` with an address on a domain verified there. Without it nobody can sign up, or log in on a new device.
2. **SMS gateway.** `SMS_PROVIDER=notifylk` or `textlk`, with its key and an approved sender ID. Without it codes go by email only and mobile numbers stay unconfirmed.
3. **Remove `DEMO_CODES`** from the server if it is there.
4. **Server memory.** The face check needs about 350 MB for a few seconds. Use 1 GB or more, or set `IDENTITY_CHECK=off` and staff compare every ID.
5. **A permanent disk** for `STORAGE_DIR`. Without one, ID photos and slips disappear at every restart.
6. **Back up the database**, then deploy. Migration 007 runs by itself when the API starts and only adds tables and columns.
7. **Everyone with an account** enters a code at their next login.
8. **Create the owner admin**: set `OWNER_EMAIL` on the server, then open `/admin/setup`. If that email already has an ordinary account, tick the box on the form to move it. The page closes for good once the owner exists.
9. Invite staff: *Admin, Staff*. Test one real NIC of each kind (old and new) with your own phones.

## How login and ID checks work now

| Step | What happens |
|---|---|
| Sign up | Email and mobile are each confirmed with a real 6-digit code: 5 minutes, 5 guesses, 3 codes an hour |
| Log in | Password, then a code by SMS or email on a new device. A trusted device skips the code for 30 days |
| Camera | Turns on by itself after sign-up: face, head turned left, head turned right, NIC front, NIC back |
| Automatic check | Same face as the ID photo, live person, number on the card, name on the card, birth date, gender, one account per NIC |
| Every check passes | Approved at once |
| Anything unsure, or a different face | Waits for staff with the score and photos side by side. The computer never rejects anyone |
| Staff | Invited by the owner, two-step login, only the screens for their role, every view logged |

Switches in *Admin, Settings*: `accounts.auto_approve_match` (0 = staff decide every ID), `accounts.face_match_pass` (80), `accounts.face_match_fail` (50), `accounts.login_code`, `accounts.trusted_device_days`.

**Limits, stated plainly**

- Measured on 8 people from public sample photos: the same person scored 75 to 97%, different people at most 36%. That is a small test and not of Sri Lankan faces or real NICs. Watch the first 50 to 100 real checks before trusting the automatic approval.
- It compares faces and reads the card. It cannot tell whether a card is genuine. Only an official ID-checking service can.
- Old NICs have no English name, so they always go to staff. So do passports and uploaded photos.
- The head turn stops a printed photo. It does not stop a good video or deepfake.

## Workflow v3: what is done

| Section | State |
|---|---|
| 2 Trip lifecycle | Done |
| 3 Accounts and verification | Done |
| 4 Passwords, owner, staff | Done, except: a second person approving large payouts and fee changes (step-up confirmation is used), and the 48-hour owner email change |
| 5 Public profiles | Done. No 360 degree or video tour |
| 6 Creating a trip | Road routes done. Train, bus and walking legs not built |
| 7, 8 Review, joining, chat | Done. No Translate button |
| 9 Transport | Rate card, requests and offers done. **Not built:** drivers' own standing rates and special prices, self-drive rental, return seats |
| 10 Guides and activities | Registration, licence check, listing, booking, reviews done. Guides have their own page (`/guides/join`), login (`/login?as=guide`), search (`/guides`), trips to offer on, calendar, a sheet for the day and a note to the group. National and chauffeur guides may offer on any trip, area and site guides only near their place. **Not built:** the guide rate card, extra hours |
| 11 Food and stays | Listings, availability, booking near each stop done. Day planner done: times from the road, meals, sights, notes, swap, calendar file, print. **Not built:** each person ordering their own dishes, order ahead, rooms plan |
| 12 Booking and cost split | Done, split equally, with group polls |
| 13, 14 Paying and payouts | Done with PayHere, bank slips and bank files. Tips not built |
| 15 Changes, cancellations, disputes | Cancellations, refunds, disputes done. Changing dates or route after booking not built |
| 16 During the trip | Check-in, SOS, offline trip pass, family link and Arrived safely (11 pm check tells the organiser) done. **Not built:** live location on the family link, telling the emergency contact, shared wallet. Shared expenses are a notebook: no money moves |
| 17 Reviews and badges | Done, with badges for 5 and 10 trips and trusted organiser (3 finished trips, rating 4 or more). Public replies not built |
| Planning (new) | Budget page (`/budget`), shorter order of stops, packing list from the route, who brings what, match with the whole group, CO₂ estimate, share picture and link preview for each trip |
| Timed jobs | They run inside the server, so they stop when a free server sleeps. `.github/workflows/wake.yml` can wake it by hand, but the host refuses automatic wake-ups, so a server that never sleeps is the real answer before launch |
| 18 Advertising | Not built |
| 19 Admin | Today inbox, reports, CSV downloads done. Away mode and daily email not built |
| 20 Navigation | Done, with phone tabs and quick search (Ctrl K) |
| Colours and reading (new) | Six colour sets, light and dark, text size, contrast, less movement. The choice is kept on the device |
| 21 Languages and channels | English, Sinhala and Tamil for everything visitors, travellers and partners see, in-app, email, SMS done. Staff screens, emails, SMS, notices from the server and the legal pages are still English. **Have a native speaker read the Sinhala and Tamil before launch**, above all the ID consent and refund texts. **Not built:** web push, WhatsApp |
| 22 Help and support | Done |
| Helper (new) | "Ask Yaluwo" on every page: place facts, best months, weather, routes, road distance and price, open trips, the person's own trips and ID, help pages, emergency numbers. Free, no key. Add `GEMINI_API_KEY` (free plan) on Render for open questions. It understands everyday Sinhala and Tamil questions without a key |
| 23 Security and privacy | Done, except virus scanning, CAPTCHA and the full leaked-password list |
| 24 Settings | Done. Season rules not built |
| 25 Legal | The legal pages are still drafts: a lawyer must write them |

## Needed from people, not code

- PayHere merchant approval and live keys (`PAYHERE_MODE=live`).
- A lawyer for the legal pages, including the face check wording. Sri Lanka's data protection duties apply from 1 January 2027, according to the workflow document.
- An accountant for VAT and invoices, and the bank's agreement to hold customer money.
- An independent security test before real money.

## Tests

`cd backend && npm test`: 125 tests. `cd frontend && npm test`: 57 tests. GitHub runs both, and builds the website, on every pull request (`.github/workflows/test.yml`). An automatic accessibility check (axe, WCAG 2.2 AA rules) finds no problems on more than 30 pages. The main pages were checked in six colour sets, light and dark. Automatic checks find only part of what a person with a screen reader would. The full sign-up was also run in a real browser with a simulated camera.

## Rain plan, trip story, train, phrases, food and temples (January 2027)

- **Rain plan** (trip page): forecast from Open-Meteo, asked by the visitor's browser, up to 16 days ahead. Free for non-commercial use only: get their paid plan before Yaluwo earns money. Indoor places are in `frontend/src/data/indoor.js`.
- **Photos and story**: tables `trip_photos` and `trip_stories` (migration 010). Photos live in the database, because the free server loses files. At most 24 photos for a trip and 8 for a person, made small, with hidden place data removed. The organiser opens the page after the trip; anyone in the group can keep a photo out.
- **Hill train** (`/train`): times and line status are in `frontend/src/data/trains.js` with the date they were checked. After 30 days the page warns visitors by itself. Check the railway's notices, change the file and the date.
- **Phrases** (`/phrases`): `frontend/src/data/phrases.js`. The sounds are a computer voice made by `frontend/scripts/sounds.py`. Ask a Sinhala and a Tamil speaker to check them.
- **Food and temples** (`/taste`): `frontend/src/data/taste.js`.
- The hourly wake-up is off: the host refuses it. Reminders and deadlines run only while the server is awake.

## Private trips, trip again, follow, voice, lost and found, speed (January 2027)

Real features for real accounts, tested in `backend/test/six.test.js`.

- **Private trips:** a tick in Create a trip. Not on the Trip Board, in alerts or for followers. The link holds a secret key, because trip codes can be guessed. The organiser still accepts each person, and can make a new link. Drivers and guides near the route see it as "A private group", so that they can send an offer.
- **Trip again:** on a finished trip, for everyone who was on it. It makes a draft with the same route and plan. When it is published, the old group gets the link.
- **Follow:** anyone with a checked ID can follow drivers and guides. Other people only after a finished trip together, so that nobody can watch a stranger's plans. The followed person is told and can remove a follower.
- **Voice messages:** up to one minute, after the trip is confirmed (before that, nobody can check a recording for phone numbers). Kept in the database for 180 days. Staff hear one only when it is reported.
- **Lost and found:** during the trip and 30 days after it, for the group and its partners. Photos are made small, lose their hidden data, and go after 180 days.
- **Speed:** measured by the phone of someone who shows their place. Above 105 km/h twice in a row, the whole group is warned, at most every 15 minutes. From the second warning of a trip, staff are told too. The system cannot see which road it is, so between 80 and 105 it only shows the number. Only the speed and the time are saved, never the place or whose phone. Train rides and other vehicles can also cause a warning.
- New table file: `015_private_again_follow_voice_lost.js`. The server runs it when it starts.

## Empty vans, price meter, trip alerts, meeting point, access (January 2027)

These are real features for real accounts. The whole way (deal, group, booking, payment, confirmed trip, payout) is tested in `backend/test/deals.test.js`.

- **Empty vans:** `/vans` for travellers, `/partner/empty` for drivers. When an accepted job ends 25 km or more from the vehicle's base, the system offers to sell the way home. The price must be 85% of the normal one-way price or less. Taking a deal makes an ordinary trip with the driver's price already waiting, so joining, paying, refunds and payouts are the usual ones. If the group cancels, the deal is for sale again. If the driver withdraws before he is booked, the trip stays open at the normal price.
- **To decide:** the first group's price still holds the "empty return" part of the rate card, also when the driver sells that road. To change it, lower "Empty return" under Settings and rates.
- **Price meter:** on every open trip. The transport price is for the whole vehicle, so it shows what each person pays now, with one more, and when full.
- **Trip alerts:** on `/trips`. At most 5 for each person. A message comes once, when a trip opens or an empty van is added. Email only if the person ticks it.
- **Meeting point and pickups:** the organiser sets time and place. Only the group and the booked driver see the place. A member can ask to get in on the first road of the trip, at most 12 km extra. The organiser says yes or no, and the driver hears it.
- **Access:** organisers and drivers say what they offer. Yaluwo does not check it, and no health details of a person are stored.
- New table file: `014_deals_alerts_pickups.js`. The server runs it when it starts.

## Staff demo, Poya calendar, road reports, driver on the map, chat translation, impact (January 2027)

- **Staff demo:** `/demo/team`. The admin area with invented people, drawn sample cards and made-up money. Nothing reaches the server (`frontend/src/demo/team.js`). `admin.json` holds the default settings, rates and legal pages.
- **Poya and festivals:** `/calendar`, and a note on a trip whose dates touch a holiday. The dates are in `frontend/src/data/holidays.js`. **Every year somebody must type in the new list from the gazette.** The Kandy and Nallur dates are estimates until the temples announce them, and the page says so.
- **Road reports:** `/roads` and a part on every trip page. Only people with a checked ID write. A report ends after 24 hours unless others confirm it, and after 4 days at the latest. Two people, the writer or the Yaluwo team can close it. Groups travelling today or tomorrow within 10 km get a notification. These are reports from travellers, not official warnings.
- **Driver on the way:** the booked driver can show the van on the live map. He never sees where the travellers are. Nothing is saved.
- **Chat translation:** on the device where the browser can do it. Otherwise the button opens Google Translate with that one message. Nothing is sent before somebody presses it.
- **Impact:** `/impact` counts finished trips and people who checked in. It is an estimate, and it stays empty until the first trips are finished.
- New table files: `013_road_reports.js`. The server runs it when it starts.

## Check-in by QR code, safety check, women-only trips (January 2027)

- **Check-in**: each member's trip pass shows a personal QR code (also without signal). On the start day the organiser scans it on the trip page, or ticks people off by hand, and sees who is missing. The codes are signed, so nobody can make one up.
- **Safety check**: on trip days a member with a checked ID chooses a time. Without "I am safe" their family contact gets one email half an hour later. The email waits at Resend and goes out even while the free server sleeps. Stopping it again needs a Resend key with **Full access** (`RESEND_API_KEY`). With a "Sending access" key the panel says that it is switched off. The contact is told first and can refuse through a link. On a server that never sleeps, `SAFETY_ON_SERVER=true` lets the server send it instead. It is a reminder, not a rescue service, and the pages and the email say so.
- **Women-only trips**: names and photos in these trips are visible only to the group, staff, a booked partner and women with a checked ID. Only people whose ID shows they are women can be accepted (this rule existed already).
- Database: migration 012 only adds tables and columns. New library on the website: `jsqr` (run `npm install` in `frontend`).

## Demo mode, live map, planning by talking (January 2027)

- **Demo**: `/demo` (also a button in the help centre; the home page shows only real things). Sample people and a whole trip, no account. The answers come from `frontend/src/demo/server.js` in the visitor's own tab, so the demo works even while the free server is asleep. Nothing is saved; only the road line and public pages (help, guides) may ask the server. To change the story, edit that file.
- **Live map**: on the days of the trip, in the trip page. A member presses "For 1, 4 or 8 hours". Only members of that trip see it (not staff, not the driver). `backend/src/routes/live.js` keeps places in memory only, never in the database, so a server restart empties the map until the phones send again (within a minute). With more than one server process this would need a shared memory such as Redis. A website can only share while it is open on the screen; a phone app would be needed for the background.
- **Say your trip**: on "Create a trip". It uses the browser's own speech recognition (Chrome, Edge, Safari), and the sentence is read by rules in `frontend/src/helper/talk.js`, not by a paid AI. Typing always works. The browser maker may process the voice on its servers.

## Waiting list, invites, phone notifications, partner numbers (January 2027)

- Migration 011 adds five tables. Server code: `backend/src/routes/friends.js`, `services/waitlist.js`, `services/push.js`; partner numbers: `GET /partner/stats`.
- **Phone notifications** are free (web push). The server makes its own key pair on first use and keeps it in `push_keys`, encrypted with `DATA_KEY`. If `DATA_KEY` changes, empty `push_keys` and `push_devices`; people then turn notifications on again. On an iPhone the person must first add Yaluwo to the Home Screen. The texts on the phone are in English.
- **Waiting list**: when a seat is free everyone on the list gets the message at the same time, and the organiser chooses.
- **Invites** give no prize. They only show the organiser whose friend is asking.

## First steps, help near me, data saver, student groups, repeat trips (1 January 2027)

- **First steps**: a new traveller sees four steps on the home page and under My trips. The card goes away when all are done.
- **Help near me** (`/help-near`): nearest hospital, police station and pharmacy. The server loads the whole list from OpenStreetMap once a month (`backend/src/services/help.js`) and tries again every 5 minutes if the map service is busy. `OVERPASS_URLS` changes the addresses. The list is made by volunteers, so the page tells people to call first. Nobody's location is stored or sent to others.
- **Data saver**: Colours and reading options, "Use less data". Small photos are made with `node backend/scripts/small-photos.js` after new place photos are added.
- **Student groups**: Profile, "Student group". The universities and their email addresses are in `backend/src/services/campus.js`. Only a fingerprint of the address is kept. It lasts 12 months.
- **Repeat trips**: on a published trip, "Repeat this trip". New trips open four weeks before they start (`backend/src/services/repeats.js`).
- Database: migration 016 (runs by itself when the server starts).

## Get the app, likes, bill photos, travel stamps (1 January 2027)

- **Get the app** (`/app`): one button where the browser allows it (Chrome, Edge), steps for an iPhone, and a QR code on a computer.
- **Likes**: Profile, "What do you like on a trip?". Up to 6 of the trip tags. Trips show the ones they share with you, and likes are one quarter of the match score (`backend/src/services/match.js`). Nobody else sees them.
- **Photo of the bill**: on a shared expense, for the group only. Made small, loses its hidden data, and goes after 180 days.
- **Travel stamps** (`/me/stamps`): one for each district. Only finished trips with a check-in count. The start of the trip counts too.
- Database: migration 017 (runs by itself when the server starts).

## Back at the van, food, rooms, sun, other money, trip summary (1 January 2027)

Database change `018_gather_food_rooms.js`. Server: `backend/src/routes/grouplife.js`, `backend/src/services/fx.js`. Tests: `backend/test/life.test.js`, `frontend/test/sun.test.js`.

- **Back at the van.** On a confirmed or running trip the organiser sets a place and a time. Each phone counts down. A message goes out 10 minutes before. Members tap "I am here", and the organiser is told who is missing 2 minutes after the time. The messages need the server to be awake; while the trip page is open the phone also makes its own sound.
- **Who eats what.** Each person answers once. The group sees only the numbers. Names and allergies are only for the organiser. Everything is deleted 30 days after the trip.
- **Rooms.** A person asks for a place, and everyone in the room must say yes. A no sends no message. This is only an agreement in the group: it does not change a hotel booking.
- **Sunrise and sunset.** Worked out on the phone (`frontend/src/lib/sun.js`), right to a few minutes. Hills can hide the sun earlier.
- **Prices in other money.** The choice is in the language menu. Rates come once a day from open.er-api.com, free and without a key. Their rule is that we show a link to them, so keep it. Rates older than 7 days are not shown. Everyone still pays in rupees.
- **Trip summary.** `/trips/CODE/summary`, only for people who were on the trip, and only after it ends. Each person sees only their own costs.

## Dates, ready check, stops on the way, seats, tickets, replay (1 January 2027)

Database change `019_dates_ready_seats.js`. Server: `backend/src/routes/before.js`, `backend/src/services/wayside.js`. Tests: `backend/test/before.test.js`, `frontend/test/six-more.test.js`.

- **Find a date together.** Only on private trips that are still open. Each person marks free days in the next 12 weeks. The organiser can take one of the best dates, and the group gets a message. The marked days are deleted when the group is locked.
- **Ready check.** At 4 pm the day before, everyone is asked. At 8 pm the people who did not answer are asked once more, and the organiser hears their names. A problem is shown only to the organiser. The messages need the server to be awake.
- **Stops on the way.** Toilets, fuel and cafes within 300 metres of the road, from OpenStreetMap. They come with the same monthly list as the hospitals (`services/help.js`). Without a real road line there is no list, because it would be wrong.
- **Seats.** One seat for each person in the booked vehicle. Someone who gets sick on the road can ask for the front seat, and only the person who sits there can give it.
- **Entrance tickets.** All prices are in `frontend/src/data/tickets.js`, with the month and the seller. Look at them every few months. Only the foreign prices of the Temple of the Tooth and Peradeniya were read on the office's own page; the others come from travel guides. The park prices are the 2022 fees with 18% tax.
- **Trip replay.** On the trip summary and on the public story page. It is drawn from our own map shapes and needs no map service.

## Yaluwo World, people from other countries, trip tabs (1 January 2027)

Database change `020_world.js` (one table, `country_votes`). Server: `backend/src/routes/world.js`, `backend/src/lib/countries.js`. Website: `frontend/src/pages/world/`, `frontend/src/components/World.jsx`, `frontend/src/lib/world.js`, `wiki.js`, `myWorld.js`. Tests: `backend/test/world.test.js`, `frontend/test/world.test.js`.

- **The rule.** Drivers, vans, guides, hosts and payments are only in Sri Lanka. Since the next part a group can also plan a trip to another country, but it flies and pays by itself. Every world page says so.
- **Partners only in Sri Lanka.** Drivers, fleets, hotels, guides and activity hosts need a Sri Lankan mobile number (+94). The server checks it at sign-up and when a traveller becomes a guide. Travellers can join from any country, with their own number and a passport.
- **Countries.** 196: the members of the United Nations without Sri Lanka, and Vatican City, Palestine, Taiwan and Kosovo. About 1,000 places are written by hand in `frontend/scripts/world/places.txt`. After a change run `node scripts/world-build.mjs` in `frontend` (the first lines of the file say which packages it needs).
- **Photos and texts** come live from Wikipedia and Wikimedia Commons, without a key. The licences ask for the photographer's name next to each photo, so never remove that line. If Wikipedia does not answer, the page says so and the rest still works.
- **Emergency numbers** are written by hand for the countries where the number is well known. For the others nothing is shown, because a wrong number is worse than none.
- **Like this? See Sri Lanka.** Each place has a feeling (mountain, beach, temple...). `frontend/src/data/worldThemes.js` says which Sri Lankan places have the same one.
- **My world list** stays in the browser. The link that a friend gets holds the whole list; nothing is saved on the server.
- **Votes.** "Bring Yaluwo to my country": one vote for each account, it can move. Only the totals are public. Opening another country for real needs its own drivers, licences, prices, insurance, payment company and law check.
- **The trip page** has five tabs for the people on the trip: Today, Plan, Group, Money, Photos. Old links such as `/trips/CODE#pay` open the right tab (`frontend/src/pages/trip/TripTabs.jsx`). A new panel with a link needs its name in `PARTS` there. Drivers, staff and visitors still see one page.

## Trips in other countries, flights, airport vans, many more places (1 January 2027)

Database change `021_abroad_flights_places.js`. Server: `backend/src/routes/flights.js`, `airportvan.js`, `backend/src/services/airports.js`, `worldplaces.js`, `arrivals.js`. Website: `frontend/src/pages/trip/FlightsPanel.jsx`, `AbroadPanel.jsx`, `frontend/src/pages/world/Regions.jsx`, `GuessPage.jsx`, `frontend/src/pages/AirportVanPage.jsx`, `FirstDayPage.jsx`, `frontend/src/components/Tour.jsx`. Tests: `backend/test/abroad.test.js`, `frontend/test/abroad.test.js`.

- **Two kinds of trips.** In Sri Lanka nothing changed: vans, checked drivers, one shared payment. In another country there are no Yaluwo vans, drivers, guides or payments. Every stop must be in the country of the trip. It starts at least 14 days from now, and the organiser needs a checked ID.
- **Steps of a trip abroad.** Open, Flights, Confirmed, On the trip, Reviews, Closed. When the group is locked, each person buys a ticket at the airline and marks it. When everyone has the way there (or needs no flight), the trip is confirmed by itself. It is never cancelled by itself for a missing payment.
- **Yaluwo sells no flights.** The search opens Google Flights or Skyscanner with the airports, dates and people filled in. The group then writes the flight in. Selling tickets needs a contract with a seller, real payments, and perhaps a travel agency licence. Ask a lawyer before you change this.
- **Times.** Each flight time is the clock of its own airport. The server knows the time zones of 7,393 airports. It adds 90 minutes after a landing for passport and bags, and three hours before the flight home. The organiser can move the start of the trip behind the last landing with one button. These times are estimates: check with the airline.
- **Regions.** 20 files in `frontend/public/regions`, made by `frontend/scripts/regions-build.mjs` from Natural Earth (public domain). They are simple shapes for choosing a region, not official borders.
- **More places.** They come from Wikidata through our server and are kept for 120 days in `world_places`. The first visitor of a country waits about 15 seconds. Wikidata answers only a few questions at a time, so the server asks one by one and waits when it is told to. Every minute it also loads one more country by itself, while the server is awake. Places that were in a country only in the past are left out. For Sri Lanka there are more kinds of places (about 360). If Wikidata is too busy for a big country, one kind is left out until the next day. The answer of `/api/v1/world/places/FR` says `why` when a list is missing. Texts and photo lists stay a week in the browser of the visitor. The Sri Lankan districts use the same list under "more places". Nobody has visited or checked these places for Yaluwo, and the page says so.
- **Share a van from the airport** (`/airport-van`). People write when they land and where they go. Others see only time and place. People who fit land close in time (`WAIT` in `airportvan.js`) and go the same way. A new van is a normal Yaluwo trip with a driver and a payment.
- **First day in Sri Lanka** (`/first-day`). The facts were read in January 2027 on eta.gov.lk, immigration.gov.lk, airport.lk and dialog.lk. Read them again every few months.
- **Languages.** People write in their profile what they speak; trips show the languages of the group and can be filtered by them.
- **Safety abroad.** SOS shows the emergency number of that country, if we know it well. The team cannot send help there.

## Test tickets, late flights, ready to fly, hotels, costs, trips without internet (2 January 2027)

Database change `022_tickets_ready_hotels.js`. Server: `backend/src/routes/tickets.js`, `away.js`, `flights.js` and `backend/src/services/testair.js`. Website: `frontend/src/pages/FlightTicketsPage.jsx`, `FlightTicketPage.jsx`, `frontend/src/pages/trip/HotelsPanel.jsx`, `CostPanel.jsx`, `AbroadPanel.jsx`, `frontend/src/lib/pass.js`, `frontend/src/components/OfflineBar.jsx`. Tests: `backend/test/fly.test.js`.

- **Test tickets** (`/flights`, or from the flights of a trip). The seller is "Test Air", an airline that does not exist. Times and prices are made up by a formula. No card is asked for and no money moves. Every ticket says "Test ticket. Not valid for travel." A test ticket shows in the trip, but never counts as a real ticket: it does not confirm the trip and does not tick "ticket" in Ready to fly.
- **To sell real tickets later.** Write a service with the same `search()` and `book()` as `testair.js` for the seller (for example Duffel), use it in `tickets.js`, and take a real payment before `book()`. You need first: a seller who accepts a company from Sri Lanka (ask them, we have not checked), live payments, rules for refunds and changes, the details that airlines want (birth date, sometimes passport), and advice from a lawyer about travel agency rules. Keep the seller's key only on the server.
- **The price a person saw.** Each offer goes to the page signed and comes back with the order, so nobody can change the price. It is good for 40 minutes.
- **The flight lands at another time.** People on the flight, the person who added it, or the organiser can write the new time. The group and a booked driver get a message. The organiser can move the start with one press, also on the first day. Yaluwo does not read airline systems: somebody has to write the time.
- **Ready to fly.** Ticks for passport, visa and insurance; the ticket comes from the flights. Only the organiser sees what is open. Reminders go 30, 14, 7 and 3 days before. We never ask for a passport number or a photo of it here.
- **Hotels.** Links, likes and "I booked this one", for each place with a night. Only `https` links.
- **Costs.** For one person: my flight or the lowest real price in the list, my hotel or the one most people like, and daily amounts the group writes. Test flights are not used.
- **Without internet.** When people on a trip open it, the plan, their flights and hotels and the emergency number are saved on that phone. Without internet the trip page opens this copy. Logging out removes it.

## Expenses in other money, listen to a place, postcards, a Japan trip in demo mode (2 January 2027)

Database change `023_expense_money.js` (two new columns, nothing else). Server: `backend/src/routes/together.js`. Website: `frontend/src/components/Listen.jsx`, `frontend/src/pages/trip/Postcard.jsx`, `TogetherPanels.jsx`, `frontend/src/demo/abroad.js`.

- **Expenses in other money.** On a trip abroad the form starts with the money of that country. The rate of the day (the same free rates as before, exchangerate-api.com) turns it into rupees. The rupees are saved with the expense and never change later; who owes whom is counted in rupees. A person can write the real rupees from the bank instead. If these are more than double or less than half of the rate, the server asks to check them. Without a rate (the rates are older than a week) the rupees must be written.
- **Listen.** Uses the voice that is in the phone or the computer, so it is free. With some voices the browser itself asks its own maker (for example Google) to read the text. Many phones have no Sinhala or Tamil voice: then the page says so and reads in English.
- **Postcards.** Made in the browser, from a photo of the album or of the phone. A photo of the phone is not sent to us. Photos marked "Only our group" or kept out of the story are not offered.
- **Demo mode.** `DEMO-JAPAN` is a ready trip abroad. Flights, late times, hotels, costs and ready to fly work inside the browser tab. Its flight numbers start with XX, so no real airline is meant. Trips abroad that a visitor makes in the demo work too.

## Copy a trip, emergency card, scan a bill, expenses file, fingerprint login, no white screens (2 January 2027)

Database change `024_passkeys.js` (two new tables). Server: `backend/src/routes/passkeys.js`. Website: `pages/CardPage.jsx`, `lib/medicalCard.js`, `lib/bill.js`, `lib/expenseFile.js`, `lib/passkey.js`, `components/PageGuard.jsx`.

- **Copy this trip.** A button on every story page. The places, nights and daily times go into a new trip. Notes of the old group are never given out. A visitor logs in first and comes back to the copied trip.
- **Emergency card** (`/card`). Needs no account and no internet. It is kept only in the browser of that phone: Yaluwo does not get it, so we cannot bring it back. Logging out removes it. The fixed words are in `data/medicalCard.js` in three languages. Let a doctor or nurse read them once.
- **Scan the bill.** The photo is read on the phone with Tesseract (files in `frontend/public/ocr`, about 7 MB, loaded the first time). It finds the word Total. Printed English bills work best; handwriting and Sinhala or Tamil bills often do not. The person always checks the amount. The photo itself is saved with the expense, as before.
- **Download for Excel.** A CSV file made in the browser.
- **Fingerprint or face login** (passkeys). One more way in; the password login did not change. Only a public key is saved. To add a device the password is asked again, and an email with "This was not me" goes out. Resetting the password or using that link takes all devices away. Admin and staff cannot use it. It belongs to the address `APP_URL`: with a new domain people must turn it on again.
- **No white screens.** A page that cannot load shows what is saved on the phone. After a new version of the website an old tab loads itself again once.

## Ready-made trips, tips from travellers, save together, village and craft hosts (2 January 2027)

Database change `025_tips_savings_makers.js` (three new tables, and reports may be about a tip). Server: `backend/src/routes/tips.js`. Website: `pages/ReadyPage.jsx`, `components/PlaceTips.jsx`, `pages/trip/GoalPanel.jsx`.

- **Ready-made trips** (`/ready`). Ten routes in `frontend/src/data/readyTrips.js`. To add one, copy a line and use place ids from the places list; a test checks them. The good months are the usual ones, not a promise.
- **Tips.** One tip for each person and place, only after a finished Yaluwo trip with that place as a stop and a check-in. No phone numbers or links. Three reports hide a tip until staff decide under Reports. If staff take a tip away, that person cannot write another one there.
- **Save together** (Money on the trip). The organiser sets an amount and a date. Yaluwo holds no money. Others see only who is ready, never how much somebody has. One reminder a week before the date.
- **Village and craft hosts** (`/makers`). They register as "Hotel, restaurant or village host" and add a listing "Village or craft visit". Instead of a business registration they may send a letter of the Grama Niladhari; staff check it by eye. Ask a lawyer and an accountant if this paper is enough before real money. Groups book them like an activity. The page is empty until real hosts join.

## Driver's day, regular trips, groups, WhatsApp, ready for real money (2 January 2027)

- **My day** (`/partner/today`, drivers): pickups in order with times, one "Got in" button for each person, the road of the day in Google Maps, and what the driver keeps. Server: `backend/src/routes/day.js`.
- **Regular trips** (`/regular`): every public trip that repeats, with its open dates. People can follow one and get a message for each new date. A driver can put the same empty road on sale for up to 8 weeks ("Empty way home"); days that do not work are left out and named. Server: `routes/regular.js`, `routes/deals.js`.
- **Groups** (`/groups`): a company, school, club or family. People come in only by a secret link. A trip of a group is invisible to everybody else (Trip Board, alerts, direct address). Taking a person out changes the link. When a group ends, its trips become private, never public. Server: `services/circles.js`, `routes/circles.js`; the rule is `fitsCampus` in `services/campus.js`.
- **WhatsApp**: under "Meeting point". The message opens ready in the sender's own WhatsApp, so it is free and Yaluwo sends nothing. A phone number is shown to the organiser and the driver only if that person says yes for that trip, and only until it ends.
- **Ready for real money?** (`/admin/launch`, owner): what the server can check by itself, and what the owner ticks. It switches nothing on. Real payments start only when `PAYHERE_MODE=live` is set on the server with the real keys. From then on the test airline refuses to sell.
- Demo: `/demo/driver` shows the driver's side.
- Still to be done by the owner: the PayHere approval, the lawyer, and a contract with a ticket seller. They need the owner's name and papers.

## Translate Yaluwo, German (2 January 2027)

- **Translate Yaluwo** (`/translate`, migration 027, `routes/languages.js`, `services/words.js`). A person with a checked ID can add a language. Everybody with an account can write texts, one at a time. Another person with a checked ID says good or wrong. In a new language one "good" is enough; once the language is on the website it takes two. Nobody can say good to his own text.
- **Safety, money and law.** About 460 texts (the word list is `CAREFUL` in `scripts/i18n-build.mjs`) are used only after the team or a trusted person says good. The server refuses a text that loses a `{0}`, changes a number such as 119, or holds a link, a phone number or an email.
- **You decide** in the admin under **Languages**: put a language on the website or take it off, name trusted people, remove an empty language. A text without a translation stays English.
- **How it loads.** The words of an added language come from `GET /api/v1/languages/:code/words` and stay in the browser, so the page does not wait for the server the next time. Better Sinhala, Tamil and German texts from people are put over the files in the same way.
- **Right to left.** Arabic, Hebrew, Urdu and others turn the page around (`dir="rtl"`, rules at the end of `index.css`). In new code use `ms- me- ps- pe- start- end- text-start`, not `ml- left- text-left`.
- **German is a computer translation.** No German speaker has read it. The website says so in the language menu and the footer. Ask a German speaker to read the money, safety and cancellation texts first.
- **New English texts** need Sinhala and Tamil in `scripts/words/`, and German in `src/i18n/de.json`. `node scripts/i18n-build.mjs de` prints what German misses.
- Staff pages, emails, SMS and legal pages stay English.

## A home page for the whole world (2 January 2027)

- **Home** (`pages/Home.jsx`, `components/home/`) asks "Where do you want to go?" and searches every country and place (`lib/globe.js`, Sri Lanka is one of them). The famous places turn every day, so no country is always first. Photos come from Wikipedia with the name of the photographer; without them the flag is shown.
- **After login** people see places in their own country: the one they chose, else the one of their mobile number. We do not ask for a location. The choice stays in the browser.
- **Sri Lanka** moved to `/places`, with the route planner at `/places#plan` (old links to `/#plan` still work). Drivers, vans, rooms and payments through Yaluwo work only there, and the page says so.
- The name for search engines and shared links is now "Yaluwo: travel together, anywhere".

## The film of the Earth on the home page (2 January 2027)

- The first screen has a 44 second film: one flight around the Earth with eight stops (Machu Picchu, Eiffel Tower, Giza, Taj Mahal, Sigiriya, Mount Fuji, Sydney, Grand Canyon). Lines of light from other cities meet at each stop, like friends meeting. It was made for Yaluwo with three.js from NASA pictures (`frontend/scripts/film`, with a README), so it costs nothing.
- It has no words and no sound, so one film works in every language. The card with the place, its country and its photo is part of the page (`components/home/WorldFilm.jsx`) and turns at the right second. Each card opens the page of that place.
- Computers get `public/media/film/world-wide.mp4`, phones get `world-tall.mp4`. The film is fetched after the rest of the page, and it stops when nobody sees it. Visitors can stop it with the button.
- With "Use less data" or "Less movement", only a still picture is shown.

## The fresh look and the global home page (2 January 2027)

- **The look:** bright white pages, one colour for buttons, and real travel photos bring the rest of the colour. Only the film on the home page and the photos are dark. `components/PageHero.jsx` is the top of a page: give it `photo` ("sigiriya" for one of our places, "JP.mount-fuji" for one of the world), or nothing for a plain title. The class `.sky` in `index.css` gives light text on a dark photo; `.day` is a bright box on a photo, for a search.
- **The home page:** the film, places, open trips, `MeetPlanner`, `TryTrip`, `SixSides`, `Trust`, a last photo and the footer.
- **Where can we meet? (`/meet`)** People choose the countries where their friends live. `lib/meet.js` finds five countries where the longest flight is short for everyone. The hours are an estimate on a straight line. Countries where many governments advise against travel are in the list `NOT_NOW`; look at this list from time to time. A link (`/meet?from=BR,DE,JP`) opens the same friends.
- **Sri Lanka** is not on the home page, in the menu or in the footer before login. `lib/where.js` decides: it shows for people whose country is Sri Lanka (their choice, else their mobile number), and on the pages that are about Sri Lanka.
- **For partners** has its own page now: `/partners`. Old links to `/#partners` go there.

## Only real things on the home page (2 January 2027)

- `HowItWorks.jsx` explains a trip in four steps. It took the place of the sample trip (`TryTrip.jsx`), because visitors thought the sample people and prices were real.
- "Where can we meet?" starts empty and asks where the visitor lives. Logged-in people start with their own country.
- The demo (`/demo`) opens from the help centre only. `/flights` shows the real search first and the test booking below it.
