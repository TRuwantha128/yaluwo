import { PLACES, distanceKm } from './places'

const COLD = ['nuwara', 'horton', 'lake-gregory', 'ambewela', 'adams', 'haputale', 'ella', 'knuckles', 'riverston', 'madulsima']
const LEECHES = ['sinharaja', 'knuckles', 'meemure', 'riverston']

// What to pack, from the places on the route
export function packingFor(stops) {
  const near = stops.map((s) => PLACES.map((p) => [distanceKm(s, p), p]).sort((a, b) => a[0] - b[0])[0]).filter(([km]) => km < 25).map(([, p]) => p)
  const has = (test) => near.some(test)
  const mine = [['id', 'NIC or passport'], ['medicine', 'Medicine you take'], ['bottle', 'Refillable water bottle'], ['rain', 'Light rain jacket']]
  if (has((p) => COLD.includes(p.id))) mine.push(['warm', 'Warm jacket: nights are cold in the hills'])
  if (has((p) => p.kind === 'culture')) mine.push(['temple', 'Clothes that cover shoulders and knees, for temples'], ['shoes', 'Shoes that come off easily'])
  if (has((p) => p.kind === 'beach')) mine.push(['swim', 'Swimwear and a towel'])
  if (has((p) => p.kind === 'wildlife')) mine.push(['dull', 'Clothes in quiet colours for the safari'])
  if (has((p) => p.tags.includes('Hiking'))) mine.push(['walk', 'Walking shoes with grip'])
  if (has((p) => LEECHES.includes(p.id))) mine.push(['leech', 'Leech socks'])
  const group = ['First aid kit', 'Power bank', 'Sunscreen', 'Mosquito repellent', 'Torch', 'Rubbish bags']
  if (has((p) => p.kind === 'wildlife')) group.push('Binoculars')
  if (has((p) => p.kind === 'beach')) group.push('Beach mat')
  return { mine, group }
}
