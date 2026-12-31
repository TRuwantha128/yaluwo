import { planRoute } from '../helper/planner'

// Different routes for the same days and likes. The price of each is asked from the server afterwards.
export function routeIdeas({ days, interests, start, month }) {
  const wants = [{ interests }, { interests: [...interests, 'Culture'] }, { interests, coast: 'south' }, { interests: ['Hills', 'Train ride'] }, { interests: ['Beach'], coast: 'south' }, { interests: ['Beach', 'Culture'], coast: 'east' }, { interests: ['Culture', 'Wildlife'] }]
  const seen = new Set()
  const out = []
  for (const w of wants) {
    const plan = planRoute({ days, start, month, ...w })
    const key = plan.stops.map((s) => s.place.id).sort().join()
    if (plan.stops.length < 2 || seen.has(key)) continue
    seen.add(key)
    out.push(plan)
  }
  return out.slice(0, 5)
}

// What one person spends: their part of the vehicle, and what the group expects for rooms and food
export const perPerson = ({ transport, days, daily }) => Math.round(transport + daily * days)
