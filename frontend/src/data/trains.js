// The hill railway. Times: Sri Lanka Railways timetable from 20 June 2026, compared in several published guides.
// Line status compared on the date below. When the railway changes something, change it here and the date with it.
export const CHECKED = '2027-01-01'
export const STATIONS = { nanuoya: { name: 'Nanu Oya', lat: 6.9425, lng: 80.77 }, ella: { name: 'Ella', lat: 6.8756, lng: 81.0464 }, badulla: { name: 'Badulla', lat: 6.9803, lng: 81.0595 }, kandy: { name: 'Kandy', lat: 7.2899, lng: 80.6323 } }
export const LINE = [
  ['Colombo to Kandy', false, 'No direct train'],
  ['Kandy to Nanu Oya', false, 'Closed for repairs since Cyclone Ditwah. No opening date yet'],
  ['Nanu Oya to Ella and Badulla', true, 'Open since 20 June 2026. This is the most famous part'],
]
// days: 0 = Sunday … 3 = Wednesday
const ALL = [0, 1, 2, 3, 4, 5, 6]
const NOT_WED = [0, 1, 2, 4, 5, 6]
export const TRAINS = [
  { no: '1005', to: 'badulla', days: ALL, reserved: false, times: [['Nanu Oya', '09:00'], ['Haputale', '10:28'], ['Ella', '11:27'], ['Badulla', '12:16']] },
  { no: '1043', name: 'Ella Odyssey', to: 'badulla', days: [3], reserved: true, times: [['Nanu Oya', '13:00'], ['Haputale', '14:29'], ['Ella', '15:21'], ['Badulla', '16:12']] },
  { no: '1015', to: 'badulla', days: NOT_WED, reserved: false, times: [['Nanu Oya', '14:30'], ['Haputale', '15:58'], ['Ella', '16:57'], ['Badulla', '17:46']] },
  { no: '1044', name: 'Ella Odyssey', to: 'nanuoya', days: [3], reserved: true, times: [['Badulla', '07:45'], ['Ella', '08:43'], ['Nanu Oya', '11:29']] },
  { no: '1016', to: 'nanuoya', days: NOT_WED, reserved: false, times: [['Badulla', '09:00'], ['Ella', '09:52'], ['Nanu Oya', '12:16']] },
  { no: '1006', to: 'nanuoya', days: ALL, reserved: false, times: [['Badulla', '15:00'], ['Ella', '15:52'], ['Nanu Oya', '18:16']] },
]
