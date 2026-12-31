// Who owes whom. Everything is counted in whole cents, so nothing is lost by rounding.
const cents = (x) => Math.round(Number(x) * 100)

// An amount in equal parts: the odd cents go to the first people, one each
export function split(amount, people) {
  const total = cents(amount)
  const each = Math.floor(total / people.length)
  const odd = total - each * people.length
  return people.map((id, i) => [String(id), each + (i < odd ? 1 : 0)])
}

export function balances(rows) {
  const b = {}
  for (const r of rows) {
    const payer = String(r.paidBy)
    b[payer] = (b[payer] ?? 0) + cents(r.amount)
    for (const [id, part] of split(r.amount, [...r.sharedWith].map(String).sort((x, y) => Number(x) - Number(y)))) b[id] = (b[id] ?? 0) - part
  }
  return b
}

// The fewest simple payments: the person who owes most pays the person who is owed most
export function settle(b) {
  const owe = Object.entries(b).filter(([, v]) => v < 0).map(([id, v]) => [id, -v])
  const get = Object.entries(b).filter(([, v]) => v > 0)
  const out = []
  while (owe.length && get.length) {
    owe.sort((x, y) => y[1] - x[1])
    get.sort((x, y) => y[1] - x[1])
    const pay = Math.min(owe[0][1], get[0][1])
    out.push({ from: owe[0][0], to: get[0][0], amount: pay / 100 })
    owe[0][1] -= pay
    get[0][1] -= pay
    if (!owe[0][1]) owe.shift()
    if (!get[0][1]) get.shift()
  }
  return out
}
