// Public holidays of Sri Lanka in 2027. Source: Gazette Extraordinary 2493/05 and the Central Bank's list of bank
// holidays for 2027. The government can still change a date, so the pages say where to check.
// [date, name, kind]: poya | holiday
export const YEAR = 2027
export const HOLIDAYS = [
  ['2027-01-15', 'Thai Pongal', 'holiday'], ['2027-01-22', 'Duruthu Poya', 'poya'], ['2027-02-04', 'Independence Day', 'holiday'], ['2027-02-20', 'Navam Poya', 'poya'],
  ['2027-03-06', 'Maha Shivarathri', 'holiday'], ['2027-03-10', 'Id-Ul-Fitr', 'holiday'], ['2027-03-22', 'Medin Poya', 'poya'], ['2027-03-26', 'Good Friday', 'holiday'],
  ['2027-04-13', 'Day before the New Year', 'holiday'], ['2027-04-14', 'Sinhala and Tamil New Year', 'holiday'], ['2027-04-20', 'Bak Poya', 'poya'], ['2027-05-01', 'May Day', 'holiday'],
  ['2027-05-17', 'Id-Ul-Alha', 'holiday'], ['2027-05-19', 'Vesak Poya', 'poya'], ['2027-05-20', 'Day after Vesak', 'holiday'], ['2027-06-18', 'Poson Poya', 'poya'],
  ['2027-07-18', 'Esala Poya', 'poya'], ['2027-08-15', 'Milad-Un-Nabi', 'holiday'], ['2027-08-16', 'Nikini Poya', 'poya'], ['2027-09-15', 'Binara Poya', 'poya'],
  ['2027-10-15', 'Vap Poya', 'poya'], ['2027-10-28', 'Deepavali', 'holiday'], ['2027-11-13', 'Il Poya', 'poya'], ['2027-12-13', 'Unduvap Poya', 'poya'], ['2027-12-25', 'Christmas Day', 'holiday'],
]
// Big events that fill roads and rooms. from/to: the days we expect; sure: false means the dates are announced later.
export const EVENTS = [
  { id: 'pilgrim', name: 'Adam\'s Peak season', from: '2027-01-01', to: '2027-05-19', sure: true, places: ['adams'], text: 'Many people climb at night. Weekends and Poya nights are very full.' },
  { id: 'newyear', name: 'Sinhala and Tamil New Year', from: '2027-04-10', to: '2027-04-18', sure: true, places: null, text: 'Many shops and restaurants close for some days, and buses and trains out of Colombo are full.' },
  { id: 'vesak', name: 'Vesak lanterns', from: '2027-05-18', to: '2027-05-21', sure: true, places: null, text: 'Lanterns and free food stalls in every town. Streets are slow in the evening.' },
  { id: 'poson', name: 'Poson at Mihintale', from: '2027-06-16', to: '2027-06-20', sure: true, places: ['mihintale', 'anuradhapura'], text: 'Very large crowds walk to Mihintale and Anuradhapura. Book rooms early.' },
  { id: 'kandy', name: 'Kandy Esala Perahera', from: '2027-08-06', to: '2027-08-17', sure: false, places: ['kandy', 'temple-of-the-tooth', 'peradeniya'], text: 'Elephants, drummers and dancers every night. Rooms cost more, and roads in Kandy close in the evening.' },
  { id: 'nallur', name: 'Nallur festival', from: '2027-08-01', to: '2027-09-05', sure: false, places: ['nallur', 'jaffna-fort', 'jaffna'], text: 'The biggest temple festival of the north, 25 days long. Men take off their shirts inside the temple.' },
]
