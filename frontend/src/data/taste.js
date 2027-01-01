// Well-known dishes by area, and manners in holy places. hot: 0 mild, 1 spicy, 2 very spicy
export const EVERYWHERE = [
  ['Rice and curry', 'Rice with three to six small curries and sambol. Every cook makes it differently. Best at lunch.', 1],
  ['Hoppers', 'Crisp, bowl-shaped pancakes of rice flour and coconut milk. Ask for an egg in the middle. Mostly in the evening.', 0],
  ['String hoppers', 'Steamed nests of thin rice noodles with dhal and coconut sambol, for breakfast or dinner.', 1],
  ['Kottu', 'Chopped flat bread with vegetables, egg or meat, fried on a hot plate. You hear it before you see it.', 1],
  ['King coconut', 'The orange coconut from the roadside. Sweet water, cut open in front of you.', 0],
]
export const AREAS = [
  { id: 'west', name: 'Colombo and the west coast', districts: ['colombo', 'gampaha', 'kalutara'], dishes: [['Isso wade', 'Lentil cakes with whole prawns on top, sold on Galle Face Green at sunset.', 1], ['Lamprais', 'Rice, curries and meat baked in a banana leaf, a dish of the Dutch Burgher families.', 1], ['Negombo crab and prawns', 'Fresh from the lagoon, close to the fish market.', 1]] },
  { id: 'south', name: 'The south coast', districts: ['galle', 'matara', 'hambantota'], dishes: [['Ambul thiyal', 'Sour, dry fish curry, dark with goraka fruit. It was made to last without a fridge.', 2], ['Curd and treacle', 'Thick buffalo curd in a clay pot with kithul palm treacle. Hambantota is famous for it.', 0], ['Kalu dodol', 'Dark, sticky sweet of coconut milk, rice flour and jaggery.', 0]] },
  { id: 'hills', name: 'The hill country', districts: ['kandy', 'matale', 'nuwara-eliya', 'badulla'], dishes: [['Ceylon tea', 'Drink it at the factory where it was made. High-grown tea is light and bright.', 0], ['Coconut roti with lunu miris', 'Flat coconut bread with a fierce onion and chilli paste.', 2], ['Hill vegetables and strawberries', 'Leeks, carrots and strawberries grow around Nuwara Eliya.', 0]] },
  { id: 'centre', name: 'The ancient cities', districts: ['anuradhapura', 'polonnaruwa'], dishes: [['Lake fish curry', 'Fresh fish from the old reservoirs, with a thick, hot gravy.', 2], ['Kurakkan roti', 'Dark flat bread of finger millet, the old food of the dry zone.', 0], ['Lotus root curry', 'Crunchy slices from the lotus lakes, in coconut milk.', 1]] },
  { id: 'north', name: 'Jaffna and the north', districts: ['jaffna', 'kilinochchi', 'mullaitivu', 'mannar', 'vavuniya'], dishes: [['Jaffna crab curry', 'Dark with roasted spices and very hot. Eat it with your hands.', 2], ['Odiyal kool', 'Thick seafood soup with palmyra root flour, shared by the whole family.', 2], ['Thosai and vadai', 'Crisp pancakes and lentil cakes with chutney and sambar. Often without meat or fish.', 1]] },
  { id: 'east', name: 'The east coast', districts: ['trincomalee', 'batticaloa', 'ampara'], dishes: [['Pittu', 'Steamed rolls of rice flour and coconut, with coconut milk or curry.', 0], ['Lagoon crab and prawns', 'From the lagoons of Batticaloa, with Tamil and Muslim spices.', 2], ['Buffalo curd', 'Sold in clay pots along the road.', 0]] },
  { id: 'northwest', name: 'Kurunegala and Puttalam', districts: ['kurunegala', 'puttalam'], dishes: [['Pol sambol', 'Fresh coconut with chilli, onion and lime, in the land of the coconut estates.', 2], ['Kalpitiya seafood', 'Cuttlefish, prawns and fish straight from the boats.', 1]] },
  { id: 'southwest', name: 'Ratnapura, Kegalle and Monaragala', districts: ['ratnapura', 'kegalle', 'monaragala'], dishes: [['Kithul jaggery', 'Brown palm sugar with a smoky taste. Bite a piece with plain tea.', 0], ['Polos curry', 'Young jackfruit cooked for hours until it is soft and dark.', 1]] },
]
export const HOT = ['Mild', 'Spicy', 'Very spicy']
export const MANNERS = [
  ['Every holy place', ['Cover your shoulders and knees. A light sarong or scarf in your bag solves it.', 'Take off your shoes before you go in. Stone gets hot at noon, so bring socks.', 'Speak quietly, and put your phone on silent.', 'Ask before you take a photo of a person who is praying.']],
  ['Buddhist temples', ['Take off your hat as well as your shoes.', 'Never turn your back to a Buddha statue for a photo, and do not touch or climb statues.', 'When you sit, do not point your feet at the statue.', 'Do not touch a monk. Women hand things over by putting them down first.', 'Cover tattoos of the Buddha. Visitors have been refused entry because of them.']],
  ['Hindu temples', ['At some temples, such as Nallur in Jaffna, men take off their shirt before going in.', 'Do not go into the inner shrine unless a priest invites you.', 'Walk around the temple clockwise.']],
  ['Mosques', ['Cover your arms and legs. Women also cover their hair.', 'Visit outside prayer times, and ask at the door first.']],
]
// Places on the website where people pray
export const HOLY = ['anuradhapura', 'mihintale', 'buddhangala', 'gangaramaya', 'kelaniya', 'kalutara-bodhiya', 'nallur', 'kandasamy-kovil', 'temple-of-the-tooth', 'ridi-viharaya', 'koneswaram', 'gal-vihara', 'nelligala', 'adams', 'athugala']
