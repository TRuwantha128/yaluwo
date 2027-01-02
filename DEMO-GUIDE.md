# Showing Yaluwo in 8 minutes

For a competition or an exam. Practise it twice. Open the site one minute early: the free server sleeps and needs up to a minute to wake.

## The story

"In Sri Lanka a van costs the same with 2 people or 8. Yaluwo fills the seats with people who have proved who they are, and each person pays only their own share."

## What to show

| Minute | Do this | Say this |
|---|---|---|
| 1 | Home page: type *quiet beaches in the east* | "The page is a question, and the photos are the answer." |
| 2 | Ask *5 days, hills and one beach*, then *How much for 4 people?*, then *Show on the map* | "It plans from our own places and real road distances. It needs no paid AI service." |
| 3 | Open *See it day by day* | "It works out where the group is at each hour, so lunch is on the road, not back in the hotel." |
| 4 | Sign up: the email code, then the camera | "Real codes, and the camera takes the photos itself, with the head turned both ways." |
| 5 | Admin: Verifications, then Staff | "The computer never rejects anyone. A person decides, and staff see only the screens for their role." |
| 6 | A trip page: poll, day plan, trip pass, family link | "Turn off the internet: the pass still opens." |
| 7 | The palette button: change the colour, then the text size | "One choice changes every page. All six colour sets pass the contrast rule." |
| 8 | Audit log and Growth and money | "Every staff action is recorded." |

**Languages.** Press the language button at the top and choose සිංහල or தமிழ். Then type "දවස් 5යි, කඳු සහ එක වෙරළක්" in Draw your route: it draws the route from the Sinhala sentence.

**Travel guides.** Open `/guides/join`, type a day price and show what the guide receives. Then log in as a guide: the desk shows only trips the licence allows, on days the guide is free.

**The group's money.** On a locked trip, add "Lunch, 4,500" under Shared expenses. It works out who gives whom how much, in cents, and only the person who receives the money can say it arrived.

**Empty vans (the strongest idea).** Say: "A driver brings a group to Ella and drives back to Colombo alone. On Yaluwo he sells that road, and travellers pay less." Show `/partner/empty` as a driver, then `/vans`, press **Take this van**, and show how the price falls with every person. Needs one checked driver with an approved vehicle, and a day at least 5 days ahead.

**A private trip with your own friends (the easiest real demonstration).** Create a trip, tick **Private trip**, publish it and send the link by WhatsApp. Your friends ask to join from their phones while the judges watch. Open the same address without the link's key: "Page not found".

**Budget.** `/budget`: change the number of people from 4 to 8 and show how the price for each person falls.

## How it is built, in one minute

- **Website:** React and Vite, on Vercel. **Server:** Node and Express, on Render. **Database:** PostgreSQL, on Neon.
- The website never talks to the database. It asks the server, and the server checks who is asking every time.
- Every price and deadline is a setting with a history, not a number in the code.
- Deadlines run by themselves: a job each minute closes unanswered requests and unpaid seats.

- Every change runs 141 automatic tests on GitHub before it is published.

## Questions you may get

- **How is the match worked out?** Six questions with weights: budget 25, smoking 20, pace 20, mornings 15, drinking 10, food 10. Answers next to each other count for half. The organiser counts as much as the rest of the group together. Smoking, drinking and food count but are never named, because that would tell strangers a person's habits or religion.
- **How is the shortest order found?** With up to 7 stops in the middle it tries every order and stops early when one is already too long. With more it turns parts of the route around while that helps. The first and last stop stay.

- **How do you match a face?** A neural network turns each face into 128 numbers. Two photos of one person give close numbers. It runs on our own server, and only the result is kept. On the free server it is switched off, and staff compare by eye.
- **What if someone uses a photo of a photo?** The head must turn left and right. It does not stop a good deepfake, and we say so.
- **Where are ID numbers kept?** Encrypted (AES-256-GCM). After sending it, a person sees only the last digits of their own.
- **What stops someone taking the money and leaving?** Travellers pay Yaluwo, and the driver is paid after the trip.
- **Is Ask Yaluwo an AI?** It reads the sentence with rules and answers from our own data, so it cannot invent a place. A language model can be added with one key.
- **What is not finished?** Be honest: `HANDOVER.md` has the list. Payments are in test mode.

Read `backend/src/services/pricing.js`, `backend/src/routes/auth.js` and `frontend/src/helper/planner.js` before you present. They are short, and they are the parts people ask about.
If your exam or competition has rules about help from AI tools, follow them and say what help you had.

## If the judges try it themselves

For the staff side, open `tharinduruwantha.dev/demo/team`: **Check an ID against a live photo** (22% match: reject it with a reason), **Match a bank slip**, **Pay the drivers**. It uses drawn sample cards, so you can show it on a big screen without showing anybody's real ID.

Put `tharinduruwantha.dev/demo` on your last slide (as a QR code too). It needs no account and works while the server is asleep. A good two minutes:

1. Press **See your friends on the live map**, then **For 1 hour**. The people move.
2. Press **Accept a new person, book a driver and pay**: accept Tharushi, lock the group, request a driver (he says yes after 3 seconds), ask everyone to pay, pay by test card. The trip becomes Confirmed.
3. Press **Plan a trip by talking**, tap the microphone and say "3 days in Ella with 4 friends, 80,000 rupees". Needs Chrome, internet and a quiet room; have the sentence ready to type.

Say clearly that the people and the money in the demo are made up.

## One strong story: travelling safely with new people

1. Every person shows an ID and a selfie before they can join.
2. **Check-in**: open the demo, press "Check people in at the meeting point", then "Scan a pass". Show a pass on a second phone (My trips, trip pass). In the demo any QR code checks in the next person.
3. **Safety check**: press "Set a safety check for your family" and open "What the email says".
4. **Women only**: on "Find a trip" press "Women only". Strangers see no names and no photos.

## New things to show

1. `/train`: the line as it runs today, with the trains of the chosen day.
2. `/phrases`: press the sound, then the big letters.
3. A trip that starts within 15 days: the rain plan shows the forecast, "Ask the group" starts a vote, "Put in the plan" changes the day.
4. A finished trip: add photos, make the story page, open the link in a private window.
5. A full trip: join the waiting list, let a member leave, and watch the message arrive.
6. Profile, Invite a friend: open the link in a private window.
7. Partner dashboard: the last 6 months.

## New: easy things to show live

- **Help near me**: open `/help-near`, press "Use my location". Works without an account.
- **Use less data**: the palette button at the top, then "Use less data". The home page then loads about 0.2 MB of photos and map instead of 1.7 MB (measured on 1 January 2027).
- **Student group**: Profile, then confirm a university email. You need a real university address for this.
- **Get the app**: open `/app` on the projector. The judges scan the code and have Yaluwo on their own phones.
- **Travel stamps**: in the demo, open `/me/stamps` (sample trips, 8 of 25 districts).

## New: on the trip

- **Back at the van**: open the practice trip (`/demo`), tap "In 30 minutes". The countdown starts and the others come back one by one.
- **Who eats what**: one list for the restaurant. The group sees only numbers, never who has an allergy.
- **Rooms**: nobody is put in a room. Everyone inside has to say yes.
- **Prices in your money**: tap EN at the top and choose US dollar.
- **Sunrise and sunset**: on each place page, and on each day of a trip.

## New: before and after the trip

- **Watch the trip again**: in the practice trip open the list "Demo" and tap "Watch the trip again", then Play. The road draws itself and the photos come up. This is a good last picture for your talk.
- **Seats**: "Give the front seat to Kavya" in the same list.
- **Entrance tickets**: open the page of Sigiriya. A Sri Lankan and a visitor from abroad pay very different prices.
- **Budget**: `/budget` now counts the entrance tickets. Switch between "Sri Lankan" and "From another country".
- **Find a date together** and **Ready?** need a real private trip, so they are not in the practice trip.

If a judge asks where the ticket prices come from: each price shows the month and the office that sells it. Most were read in travel guides, because the office's own page could not be opened. Check them before a real launch.

## New: Yaluwo World

1. Open `/world` and point at countries on the map. Ask a judge: "Which country do you dream about?" and type it in the search.
2. Open one famous place, show the photos, then scroll to **You can feel this in Sri Lanka too**. This is the idea of the whole part: the world brings people to Sri Lanka.
3. Press the heart on two or three places, open **My world list**, and press **Plan this trip**. The dream list becomes a real trip in Sri Lanka.
4. If a judge asks "Can I book a driver in Japan?", the answer is no, and it is on purpose: a Sri Lankan driver has no licence, permit or insurance there. The group can still plan that trip together and fly there (see the next part), and people can vote for their country. Drivers, guides and hosts need a Sri Lankan mobile number to sign up.

The photos come live from Wikipedia, so this part needs internet.

The trip page is shorter now: **Today, Plan, Group, Money, Photos**. In the practice trip the list "Demo" opens the right tab by itself.

## New: a trip to another country, with flights

Do this once before the talk, so the lists of the country are already loaded.

1. Press **Two-minute tour** on the home page. It walks through the whole idea by itself. This is a good opening if you have little time.
2. Open `/world/jp`. Choose a region on the map and show the places. Every country works like this.
3. Press **Make a group trip to Japan**. Choose places, a date, publish. Your account needs a checked ID, and the date must be 14 days away or more.
4. On the trip open **Plan**, then **Flights**. Choose the airports and press **Google Flights**: real flights and prices open. Come back and add the flight.
5. Show **Do the times fit?** A plane that lands at 08:00 means out of the airport at 09:30. One button moves the start of the trip. This is a real problem for groups that fly in from different cities.
6. For visitors who come here: `/first-day`, then `/airport-van`.
7. To end with a smile: `/world/guess`. Eight photos, four countries, and a link to beat a friend.

**If a judge asks "Can I buy the ticket here?"** The whole way is built and works as a test: search, choose, names, ticket. For real tickets Yaluwo needs a contract with a ticket seller and live payments. Until then people buy at the airline and mark it.

**If a judge asks "Is this real?"** The trip, the group, the flights, the time checks and the airport vans are real and saved. Flight prices are not: they come from the search website, and the group writes the price in by hand.

## New: buy a test ticket, late flights, and more (about 4 minutes)

1. In the Japan trip open **Plan**, then **Try it: buy a ticket inside Yaluwo**. Search, choose both flights, write the names, pay with test money. Say clearly: "This is a test airline."
2. Press **See it in your trip**. Then press **It lands at another time** and write a later time. Show **Start the trip at ...**. Open the same trip on a second phone: the message is there.
3. Show **Hotels**: add one, and like it from the second phone.
4. Show **Ready to fly?** and tick two things. The organiser sees who is not ready.
5. Open **Money**: the cost for one person, in rupees and in yen.
6. The best moment: turn on airplane mode on the phone and open the trip again. The plan, the flights and the emergency number are still there. Open the trip once before, and wait ten seconds.

`/flights` also works without a trip, and in the demo mode of the home page.

## New: Japan without an account (about 3 minutes)

The safest way to show a trip abroad. It needs no account and no second person.

1. Open `/demo`, then the black **Demo** box, then **Fly to Japan with the group**. You are Asha, the organiser.
2. At the first flight press **It lands at another time**, write 12:10 and press **Tell everyone**. The page says who is late. Press **Start the trip at 13:45**.
3. Press **I have the ticket**. Look at **Ready to fly?** below: one thing less is missing.
4. Open **Money**. You see what the trip costs for one person in rupees and in yen. Press **Add**, write 8000 JPY for a dinner: everyone's part is in rupees.
5. In the black box press **Make a postcard**. Write a few words and save the picture.
6. Open any place and press **Listen**. Check the voice on your own phone or laptop before the day: not every device has a Sinhala or Tamil voice.

Say it clearly: in the demo the people, flights and prices are samples, and nothing is saved. With a real account the same pages save everything.

## New: five small things that judges remember (about 4 minutes)

1. **Emergency card:** open `/card`, fill it in with made-up data, save. Turn on airplane mode and open it again: it is still there, in three languages.
2. **Scan a bill:** in a trip open **Money**, **Add**, **Scan the bill**. Use a printed bill and good light. Try your bill at home first. The first time it loads about 7 MB, so do it once before you present.
3. **Download for Excel:** under the expenses. Open the file.
4. **Copy this trip:** open a story page on a second phone and press the button. The whole route is there.
5. **Fingerprint login:** first turn it on in **Login, security and data**. Then log out and press **Use fingerprint or face**. Your password still works if it fails.

Say it clearly: the card and the fingerprint never leave the phone.

## New: from nothing to a trip in 20 seconds

1. Open `/ready`, press **Hill country and the blue train**. The route, the nights and the price are there. Choose a date.
2. In the demo open the Japan trip, **Money**, **Save together**. Each person sees what is left for each week. Nobody sees how much the others have.
3. `/makers` has no hosts yet. If you show it, say so: "Village families can register here. The first ones are our next step."

## New on 2 January 2027 (second update)

- **The driver's side**: open `tharinduruwantha.dev/demo/driver`. Press "Got in" for two people, then "Open in Google Maps".
- **Trips that go every week**: in the demo list, "Trips that go every week".
- **A closed group for an office**: in the demo list. Show the secret link and say: nobody else can see these trips.
- **WhatsApp**: in the demo list, "Send the meeting point by WhatsApp". WhatsApp opens with the text ready.
- **Honest slide for real money**: `tharinduruwantha.dev/demo/team`, then "What is missing before real money".

## New: every language (about 2 minutes)

1. Press the language button at the top and choose **Deutsch**. The whole website changes. Say honestly: "A computer wrote the German, and people can make it better."
2. Press the button again, then **Add your language** (in the language you use now). Show the list and **Add a language**: type "French" or "Arabic".
3. Write one short text and save it. Say: "Another person checks it. Texts about safety and money need a person whom we trust."
4. Good sentence: **"Yaluwo speaks four languages today, and its users can add any other language."**
