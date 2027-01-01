// What a trip offers people who need more time or space
export const TRIP_ACCESS = [
  ['WHEELCHAIR', 'Space for a folded wheelchair'],
  ['FEW_STAIRS', 'Few stairs and short walks'],
  ['SLOW', 'Slow pace with many breaks'],
  ['OLDER', 'Good for older travellers'],
]
// What a driver says about the vehicle
export const VAN_ACCESS = [
  ['WHEELCHAIR', 'A folded wheelchair fits'],
  ['LOW_STEP', 'Low step to get in'],
  ['HELP', 'The driver helps people in and out'],
]
export const accessName = (list, key) => list.find(([k]) => k === key)?.[1] ?? key
