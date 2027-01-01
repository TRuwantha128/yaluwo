// A simple drawing of the inside: one seat next to the driver, then rows. null is the aisle.
export function seatRows(seats) {
  const rows = []
  const wide = seats > 16 ? 4 : 3
  for (let s = 2; s <= seats; s += wide) {
    const row = Array.from({ length: Math.min(wide, seats - s + 1) }, (_, i) => s + i)
    rows.push(wide === 4 && row.length > 2 ? [...row.slice(0, 2), null, ...row.slice(2)] : row)
  }
  return rows
}
