// Entrance tickets for one adult. lk: Sri Lankan, in rupees. fx: everyone else, {usd} or {rs}. null: no price we trust.
// `seen` is the month we looked. `own: true`: the price for visitors from abroad was read on the page of
// the office that sells it. All other prices are from travel guides, and the website says so. `key`: one ticket for more than one place.
// Parks: the fee of 2022 that is still used, with 18% tax. Jeep and service charge are extra.
const CCF = { seller: 'Central Cultural Fund', url: 'https://ccf.gov.lk', seen: '2026-10' }
const DWC = { seller: 'Department of Wildlife Conservation', url: 'https://www.dwc.gov.lk', seen: '2026-12', park: true }
const park = (lk, usd) => ({ ...DWC, lk: lk && Math.round(lk * 1.18), fx: { usd: Math.round(usd * 118) / 100 } })
const POLONNARUWA = { ...CCF, key: 'polonnaruwa', lk: null, fx: { usd: 30 } }
const ANURADHAPURA = { ...CCF, key: 'anuradhapura', lk: null, fx: { usd: 30 } }
export const TICKETS = {
  sigiriya: { ...CCF, lk: 120, fx: { usd: 35 } },
  polonnaruwa: POLONNARUWA,
  'gal-vihara': POLONNARUWA,
  anuradhapura: ANURADHAPURA,
  abhayagiri: ANURADHAPURA,
  'temple-of-the-tooth': { seller: 'Sri Dalada Maligawa', url: 'https://sridaladamaligawa.lk/faq/', seen: '2027-01', own: true, lk: 0, fx: { rs: 3000 } },
  peradeniya: { seller: 'Department of National Botanic Gardens', url: 'https://en.botanicgardens.gov.lk/service/royal-botanic-gardens-peradeniya/', seen: '2027-01', own: true, lk: 200, fx: { rs: 3540 } },
  pinnawala: { seller: 'Department of National Zoological Gardens', url: 'https://nationalzoo.gov.lk', seen: '2026-10', lk: 295, fx: { usd: 17.7 } },
  'lotus-tower': { seller: 'Colombo Lotus Tower', url: 'https://tickets.colombolotustower.lk', seen: '2026-10', lk: 500, fx: { usd: 20 } },
  yala: park(150, 25),
  horton: park(150, 25),
  udawalawe: park(150, 25),
  wilpattu: park(150, 25),
  minneriya: park(150, 25),
  bundala: park(null, 12),
  kumana: park(null, 12),
}
