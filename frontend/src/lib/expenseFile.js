// The shared expenses as a file that Excel, Google Sheets and Numbers can open
// A cell that starts with = + - or @ could be run as a formula: it gets a quote mark in front
const cell = (v) => {
  if (typeof v === 'number') return String(v)
  const s = String(v ?? '')
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
export function expenseFile({ book, title, kinds, tr = (x) => x }) {
  const name = (id) => book.people.find((p) => p.id === id)?.name ?? ''
  const rows = [
    [title], [],
    ['Date', 'What for', 'Kind', 'Who paid', 'Shared by', 'Rupees', 'Paid amount', 'Money'].map(tr),
    ...[...book.expenses].reverse().map((x) => [String(x.at).slice(0, 10), x.kind === 'PAYBACK' ? tr('Paid back') : x.title, x.kind === 'PAYBACK' ? '' : tr(kinds[x.category] ?? ''), name(x.paidBy), x.sharedWith.map(name).join(', '), x.amount, x.paid ?? x.amount, x.currency ?? 'LKR']),
    [], [tr('The group spent'), '', '', '', '', book.total], [],
    [tr('Who gives whom')],
    ...(book.settle.length ? book.settle.map((s) => [name(s.from), name(s.to), '', '', '', s.amount]) : [[tr('Everyone is even')]]),
  ]
  // The mark at the start tells Excel that Sinhala and Tamil letters follow
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`
}
