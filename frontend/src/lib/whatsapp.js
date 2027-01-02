// WhatsApp opens with the text ready; the person presses send. Without a number, WhatsApp asks to whom.
export const waLink = (text, phone = null) => `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}${text ? `?text=${encodeURIComponent(text)}` : ''}`
export const mapPoint = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
// The road of a day in Google Maps, from where the phone is now
export function roadUrl(stops) {
  const at = (s) => `${s.lat},${s.lng}`
  const between = stops.slice(0, -1).map(at).join('|')
  return `https://www.google.com/maps/dir/?api=1&destination=${at(stops.at(-1))}&travelmode=driving${between ? `&waypoints=${encodeURIComponent(between)}` : ''}`
}
