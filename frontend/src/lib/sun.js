// Sunrise and sunset worked out on the phone (the usual NOAA sums, right to about two minutes at sea level).
// Minutes after midnight, Sri Lanka time.
const rad = Math.PI / 180
export function sunTimes(date, lat, lng) {
  const [y, m, d] = String(date).slice(0, 10).split('-').map(Number)
  const n = (Date.UTC(y, m - 1, d, 6) - Date.UTC(y, 0, 1)) / 864e5
  const g = ((2 * Math.PI) / 365) * n
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const half = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad
  const noon = 720 - 4 * lng - eq + 330
  return { rise: Math.round(noon - 4 * half), set: Math.round(noon + 4 * half) }
}
export const todayLK = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
