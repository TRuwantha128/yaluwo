import { expect, test } from 'vitest'
import { readBill, toNumber } from '../src/lib/bill'
import { expenseFile } from '../src/lib/expenseFile'

test('numbers as people print them', () => {
  expect(['1,250.00', '1.250,00', '1 250', '12500', '80.5', '1,25,000.00'].map(toNumber)).toEqual([1250, 1250, 1250, 12500, 80.5, 125000])
})
test('the total, not the cash, the change, the phone or the date', () => {
  const r = readBill('HOTEL SEA BREEZE\nTel 0771234567  02/01/2027 13:45\nKottu 2 x 950.00 1,900.00\nTea 3 x 120.00 360.00\nSub Total 2,260.00\nService 10% 226.00\nGRAND TOTAL 2,486.00\nCash 3,000.00\nChange 514.00')
  expect([r.total, r.sure]).toEqual([2486, true])
  expect(readBill('Net Total Rs. 12,450.0O\nCard 12,450.00').total).toBe(12450)
  expect(readBill('Rice 900.00\nTOTAL\n1,850.00\nCASH 2000').total).toBe(1850)
  expect(readBill('Total items 4\nTotal: 640').total).toBe(640)
})
test('no word total: the largest price, not sure; no price: nothing', () => {
  const r = readBill('Bun 80.00\nEgg hopper 150.00\n230.00\nThank you 2027')
  expect([r.total, r.sure, r.others]).toEqual([230, false, [150, 80]])
  expect(readBill('thank you').total).toBe(null)
  expect(readBill('').total).toBe(null)
})
test('the file for Excel', () => {
  const book = { people: [{ id: '1', name: 'Asha' }, { id: '2', name: 'Nimal' }], total: 6900, settle: [{ from: '2', to: '1', amount: 3450 }], expenses: [{ at: '2027-01-02T05:00:00Z', kind: 'EXPENSE', category: 'FOOD', title: '=SUM(A1), "ramen"', amount: 6900, paid: 3450, currency: 'JPY', paidBy: '1', sharedWith: ['1', '2'] }] }
  const t = expenseFile({ book, title: 'Japan', kinds: { FOOD: 'Food' } })
  expect(t.startsWith('\uFEFFJapan\r\n')).toBe(true)
  expect(t).toContain(`2027-01-02,"'=SUM(A1), ""ramen""",Food,Asha,"Asha, Nimal",6900,3450,JPY`)
  expect(t).toContain('Nimal,Asha,,,,3450')
})
