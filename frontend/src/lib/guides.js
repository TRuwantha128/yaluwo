export const GUIDE_SKILLS = ['History', 'Temples', 'Wildlife', 'Birdwatching', 'Hiking', 'Tea country', 'Food', 'Photography', 'Families', 'Train trips']
export const GUIDE_LANGUAGES = ['English', 'Sinhala', 'Tamil', 'German', 'French', 'Russian', 'Chinese', 'Japanese', 'Hindi', 'Arabic', 'Italian', 'Spanish']
// The four licences of the Sri Lanka Tourism Development Authority
export const LICENCES = [
  ['NATIONAL', 'National guide', 'Leads groups anywhere in Sri Lanka.'],
  ['CHAUFFEUR', 'Chauffeur guide', 'Drives and guides, anywhere in Sri Lanka.'],
  ['AREA', 'Area guide', 'Leads groups in one part of the country.'],
  ['SITE', 'Site guide', 'Shows one place, such as Sigiriya or the Temple of the Tooth.'],
]
export const isGuide = (user) => Boolean(user?.roles?.includes('GUIDE'))
