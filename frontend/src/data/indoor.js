// Places that are good in the rain. Positions are close enough to sort by distance, not for driving:
// the website links to Google Maps by name. Opening days change, so people are asked to check first.
export const INDOOR = [
  { name: 'Colombo National Museum', lat: 6.9100, lng: 79.8612, what: 'museum' },
  { name: 'Lotus Tower', lat: 6.9270, lng: 79.8584, what: 'view', placeId: 'lotus-tower' },
  { name: 'Gangaramaya Temple', lat: 6.9166, lng: 79.8567, what: 'temple', placeId: 'gangaramaya' },
  { name: 'Kelaniya Raja Maha Vihara', lat: 6.9532, lng: 79.9185, what: 'temple', placeId: 'kelaniya' },
  { name: 'Richmond Castle', lat: 6.5897, lng: 80.0060, what: 'house', placeId: 'richmond-castle' },
  { name: 'Ariyapala Mask Museum, Ambalangoda', lat: 6.2420, lng: 80.0530, what: 'museum' },
  { name: 'Maritime Archaeology Museum, Galle Fort', lat: 6.0282, lng: 80.2182, what: 'museum' },
  { name: 'Martin Wickramasinghe Folk Museum, Koggala', lat: 5.9986, lng: 80.3265, what: 'museum' },
  { name: 'Temple of the Tooth', lat: 7.2936, lng: 80.6413, what: 'temple', placeId: 'temple-of-the-tooth' },
  { name: 'Ceylon Tea Museum, Hantana', lat: 7.2680, lng: 80.6330, what: 'tea' },
  { name: 'International Buddhist Museum, Kandy', lat: 7.2940, lng: 80.6420, what: 'museum' },
  { name: 'Pedro Tea Estate factory, Nuwara Eliya', lat: 6.9650, lng: 80.7960, what: 'tea' },
  { name: 'Damro Labookellie Tea Lounge', lat: 7.0250, lng: 80.7230, what: 'tea' },
  { name: 'Halpewatte Tea Factory, Ella', lat: 6.9030, lng: 81.0440, what: 'tea' },
  { name: 'Dambulla Cave Temple', lat: 7.8567, lng: 80.6490, what: 'temple' },
  { name: 'Sigiriya Museum', lat: 7.9570, lng: 80.7540, what: 'museum' },
  { name: 'Archaeological Museum, Polonnaruwa', lat: 7.9400, lng: 81.0010, what: 'museum' },
  { name: 'Abhayagiri Museum', lat: 8.3700, lng: 80.3950, what: 'museum', placeId: 'abhayagiri' },
  { name: 'Jaffna Public Library', lat: 9.6620, lng: 80.0117, what: 'house' },
  { name: 'Jaffna Archaeological Museum', lat: 9.6680, lng: 80.0180, what: 'museum' },
  { name: 'Archaeological Museum, Vavuniya', lat: 8.7540, lng: 80.4980, what: 'museum', placeId: 'vavuniya-museum' },
  { name: 'Naval Museum, Trincomalee', lat: 8.5610, lng: 81.2410, what: 'museum' },
]
export const INDOOR_KIND = { museum: 'Museum', temple: 'Temple', tea: 'Tea factory', house: 'Historic building', view: 'Indoor view' }
