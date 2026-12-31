// CO2 per km of a whole vehicle, in kg: rounded averages for petrol and diesel vehicles
const PER_KM = { TUK: 0.08, CAR: 0.17, SUV: 0.21, MINIVAN: 0.2, VAN: 0.24, MINICOACH: 0.4, MINIBUS: 0.4, BUS: 0.8 }
const kind = (code = '') => Object.keys(PER_KM).find((k) => String(code).toUpperCase().replace(/[^A-Z]/g, '').startsWith(k))

// One shared vehicle against the same people going two to a car. Null when sharing saves nothing.
export function carbonSaved({ km, people, vehicle }) {
  if (!km || people < 3) return null
  const shared = PER_KM[kind(vehicle) ?? (people <= 3 ? 'CAR' : people <= 9 ? 'VAN' : people <= 26 ? 'MINIBUS' : 'BUS')]
  const kg = km * (Math.ceil(people / 2) * PER_KM.CAR - shared)
  return kg >= 1 ? { kg: Math.round(kg), cars: Math.ceil(people / 2) } : null
}
