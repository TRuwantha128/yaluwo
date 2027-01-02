// Good routes to start from. Each stop: [place, nights]. The traveller can change everything.
// `months`: the usual good months for that side of the island; weather can always be different.
export const READY = [
  { id: 'hills', title: 'Hill country and the blue train', text: 'Tea fields, cool evenings and the Nine Arch Bridge.', cover: 'nine-arch', months: 'January to April', stops: [['colombo', 0], ['kandy', 1], ['nuwara', 1], ['ella', 2]] },
  { id: 'kandy-weekend', title: 'A weekend in Kandy', text: 'The temple, the lake and the royal gardens.', cover: 'temple-of-the-tooth', months: 'January to April', stops: [['colombo', 0], ['peradeniya', 0], ['kandy', 1]] },
  { id: 'south', title: 'South coast beaches', text: 'Galle Fort on foot, then the sea every day.', cover: 'coconut-tree-hill', months: 'December to March', stops: [['colombo', 0], ['galle', 1], ['mirissa', 2], ['hiriketiya', 1]] },
  { id: 'old-cities', title: 'Ancient cities', text: 'Sigiriya at sunrise, and kings who built lakes.', cover: 'sigiriya', months: 'January to April, and July to September', stops: [['colombo', 0], ['anuradhapura', 1], ['sigiriya', 2], ['polonnaruwa', 0]] },
  { id: 'elephants', title: 'Elephants and wild places', text: 'A night by the sea, then a safari in Yala.', cover: 'yala', months: 'February to July', stops: [['colombo', 0], ['mirissa', 1], ['yala', 2]] },
  { id: 'north', title: 'The north: Jaffna', text: 'Nallur temple, the fort and crab curry.', cover: 'nallur', months: 'January to September', stops: [['colombo', 0], ['anuradhapura', 1], ['nallur', 2], ['jaffna-fort', 0]] },
  { id: 'east', title: 'East coast in summer', text: 'Clear water, Pigeon Island and a temple above the sea.', cover: 'pigeon-island', months: 'May to September', stops: [['colombo', 0], ['koneswaram', 1], ['pigeon-island', 1], ['pasikudah', 2]] },
  { id: 'surf', title: 'Surf week in Arugam Bay', text: 'Waves for beginners and for the brave.', cover: 'arugam', months: 'May to September', stops: [['colombo', 0], ['ella', 1], ['arugam', 4]] },
  { id: 'walks', title: 'Walks in the hills', text: 'Horton Plains, tea hills and Ella Rock.', cover: 'horton', months: 'January to April', stops: [['colombo', 0], ['horton', 1], ['haputale', 1], ['ella-rock', 2]] },
  { id: 'rainforest', title: 'Rainforest and the south', text: 'Green all around in Sinharaja, then two easy beach days.', cover: 'sinharaja', months: 'December to March', stops: [['colombo', 0], ['sinharaja', 1], ['unawatuna', 2]] },
]
export const daysOf = (r) => r.stops.reduce((n, [, x]) => n + x, 1)
export const readyTrip = (id) => READY.find((r) => r.id === id) ?? null
