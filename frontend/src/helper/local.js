import { DISTRICTS, PLACES } from '../lib/places'
import { lang, tr } from '../i18n/runtime.js'

// Questions typed in Sinhala or Tamil: place names and everyday words are swapped for English
// before src/helper/understand.js reads them. Word endings are left over and ignored.
// Joined with +, not in backticks: text in backticks is translated for the reader (scripts/i18n-babel.js)
const COUNT = {
  si: [['එක', 1], ['දෙක', 2], ['තුන', 3], ['හතර', 4], ['පහ', 5], ['හය', 6], ['හත', 7], ['අට', 8], ['නවය', 9], ['දහය', 10]],
  ta: [['ஒரு', 1], ['இரண்டு', 2], ['மூன்று', 3], ['நான்கு', 4], ['ஐந்து', 5], ['ஆறு', 6], ['ஏழு', 7], ['எட்டு', 8], ['ஒன்பது', 9], ['பத்து', 10]],
}
// People say "දවස් තුනක්" and "மூன்று நாட்கள்": the number as a word becomes a figure
function figures(text) {
  for (const [word, n] of [...(COUNT[lang] ?? [])].reverse()) {
    text = lang === 'si'
      ? text.replace(new RegExp('((?:දවස්|දින|යාළුවෝ|යාළුවන්|යාලුවෝ|යාලුවන්)\\s*)' + word + '[\\u0D80-\\u0DFF]*', 'g'), '$1' + n)
      : text.replace(new RegExp('(^|\\s)' + word + '(?=\\s+(?:நாள|நாட|பேர|நண்ப))', 'g'), '$1' + n)
  }
  return text
}
const daysOf = (_, a, b) => ' ' + (a ?? b) + ' days '
const WORDS = {
  si: [
    [/දවස්\s*(\d+)\S*|(\d+)\S*\s*(?:දවස්|දවසක්|දින)\S*/g, daysOf],
    [/දෙන්නෙ?ක?ු?ට/g, ' for 2 people '], [/තුන්\s*දෙනෙකු\S*/g, ' for 3 people '], [/හතර\s*දෙනෙකු\S*/g, ' for 4 people '], [/පස්\s*දෙනෙකු\S*/g, ' for 5 people '],
    [/(\d+)\s*දෙනෙකු\S*/g, ' for $1 people '],
    [/(?:යාළුව|යාලුව)\S*\s*(\d+)\S*|(\d+)\s*(?:යාළුව|යාලුව)\S*/g, (_, a, b) => ' with ' + (a ?? b) + ' friends '], [/(\d+)\s*දෙන\S*/g, ' for $1 people '],
    [/(\d+)\s*(?:දහස|දාහ)\S*/g, ' $1 thousand '], [/රුපියල්\S*|රු\.?(?=\s*\d)/g, ' Rs '], [/එක්කෙනෙකුට|එක් අයෙකුට|කෙනෙකුට/g, ' each '], [/කාන්තා\S*|ගැහැණු\S*|ගෑනු\S*/g, ' women only '], [/(?:ලබන|ඊළඟ) සති(?!ය?\s*අන්ත)\S*/g, ' next week '], [/(?:ලබන|ඊළඟ) මාස\S*/g, ' next month '],
    [/සතිඅන්ත\S*|සති අන්ත\S*/g, ' weekend '], [/මුදල් ආපසු\S*|ආපසු ගෙව\S*/g, ' refund '], [/කොච්චර දුර\S*|දුර\S*/g, ' how far '], [/කීය\S*|මිල\S*|වියදම\S*|ගාණ\S*/g, ' how much '],
    [/හොඳම කාල\S*|යන්න හොඳ\S*|කවදාද/g, ' best time '], [/කාලගුණ\S*|වැස්ස\S*|වහි\S*/g, ' weather '], [/විවෘත ගමන්\S*|එකතු වෙ\S*|එකතු වී\S*/g, ' open trips '],
    [/අනතුර\S*|හදිසි\S*|තුවාල\S*|ගිලන් රථ\S*/g, ' emergency '], [/පොලිසි\S*/g, ' police '], [/හැඳුනුම්පත\S*/g, ' id '], [/අනුමත\S*/g, ' approved '], [/මගේ|මට/g, ' my '],
    [/ගෙවීම්?\S*/g, ' payment '], [/අවලංගු\S*/g, ' cancel '], [/කේතය?\S*/g, ' code '], [/මුරපද\S*/g, ' password '], [/සැලසුම්?\S*|ගමනක්\S*|සංචාරයක්\S*/g, ' plan trip '], [/ගමන්/g, ' trips '],
    [/වෙරළ\S*|මුහුද\S*/g, ' beach '], [/කඳු\S*/g, ' hills '], [/අලි\S*|ඇතුන්\S*/g, ' elephants '], [/කොටි\S*/g, ' leopards '], [/වනජීවී\S*|සෆාරි\S*|සතුන්\S*/g, ' safari '], [/පන්සල්\S*|කෝවිල්\S*|විහාර\S*/g, ' temples '],
    [/ඉතිහාස\S*|නටබුන්\S*|පැරණි\S*/g, ' ancient '], [/දුම්රිය\S*|කෝච්චි\S*/g, ' train '], [/තේ(?=\s|$)/g, ' tea '], [/සර්ෆ\S*/g, ' surf '], [/දිය ඇලි\S*|දියඇලි\S*/g, ' waterfalls '], [/තල්මස\S*/g, ' whale '], [/කැස්බෑ\S*/g, ' turtles '],
    [/නිස්කලංක\S*|විවේක\S*|නිදහස්\S*/g, ' quiet '], [/ළමයි\S*|ළමුන්\S*|පවුල\S*/g, ' family '], [/කෑම\S*|ආහාර\S*/g, ' food '], [/අවට\S*|ළඟ\S*|අසල\S*/g, ' near '], [/නැගෙනහිර\S*/g, ' east '], [/දකුණ\S*/g, ' south '], [/උතුර\S*/g, ' north '],
    [/රියදුර\S*/g, ' driver '], [/ආයුබෝවන්|හලෝ/g, ' hello '], [/ස්තුති\S*/g, ' thanks '],
  ],
  ta: [
    [/(\d+)\s*நாட்?க?\S*|(\d+)\s*நாள்\S*/g, daysOf], [/(\d+)\s*பே\S*/g, ' for $1 people '], [/வார இறுதி\S*/g, ' weekend '],
    [/(\d+)\s*நண்ப\S*/g, ' with $1 friends '], [/(\d+)\s*ஆயிர\S*/g, ' $1 thousand '], [/ரூபா\S*|ரூ\.?(?=\s*\d)/g, ' Rs '], [/ஒருவருக்கு\S*|தலா/g, ' each '], [/பெண்கள்\S*|பெண்களுக்கு\S*/g, ' women only '], [/அடுத்த வாரம்\S*/g, ' next week '], [/அடுத்த மாத\S*/g, ' next month '],
    [/பணம் திரும்\S*|திரும்பப் பெ\S*/g, ' refund '], [/எவ்வளவு தூர\S*|தூர\S*/g, ' how far '], [/எவ்வளவு\S*|விலை\S*|செலவு\S*/g, ' how much '], [/சிறந்த கால\S*|எப்போது\S*/g, ' best time '],
    [/வானிலை\S*|மழை(?!க்)\S*/g, ' weather '], [/திறந்த பயண\S*|சேர\S*/g, ' open trips '], [/ஆபத்\S*|அவசர\S*|காய\S*|ஆம்புலன்ஸ்\S*|விபத்\S*/g, ' emergency '], [/பொலிஸ்\S*|காவல்\S*/g, ' police '],
    [/அடையாள\S*/g, ' id '], [/என்(?=\s)|எனது|எனக்கு/g, ' my '], [/பணம்\S*|கொடுப்பனவு\S*/g, ' payment '], [/ரத்து\S*/g, ' cancel '], [/குறியீ\S*/g, ' code '], [/கடவுச்சொ\S*/g, ' password '], [/திட்ட\S*|பயணம்\S*|சுற்றுலா\S*/g, ' plan trip '], [/பயணங்க\S*/g, ' trips '],
    [/கடற்கரை\S*|கடல்\S*/g, ' beach '], [/மலை\S*/g, ' hills '], [/யானை\S*/g, ' elephants '], [/சிறுத்தை\S*/g, ' leopards '], [/சஃபாரி\S*|விலங்கு\S*/g, ' safari '], [/கோயில்\S*|கோவில்\S*|விகாரை\S*/g, ' temples '], [/வரலா\S*|பண்டைய\S*/g, ' ancient '],
    [/ரயில்\S*|புகையிரத\S*/g, ' train '], [/தேயிலை\S*/g, ' tea '], [/சர்ஃப\S*/g, ' surf '], [/நீர்வீழ்ச்சி\S*|அருவி\S*/g, ' waterfalls '], [/திமிங்கில\S*/g, ' whale '], [/ஆமை\S*/g, ' turtles '], [/அமைதி\S*|ஓய்வ\S*/g, ' quiet '],
    [/குழந்தை\S*|குடும்ப\S*/g, ' family '], [/உணவ\S*|சாப்ப\S*/g, ' food '], [/அருக\S*|சுற்றி\S*/g, ' near '], [/கிழக்\S*/g, ' east '], [/தெற்\S*/g, ' south '], [/வடக்\S*/g, ' north '], [/ஓட்டுந\S*/g, ' driver '], [/வணக்கம்/g, ' hello '], [/நன்றி/g, ' thanks '],
  ],
}
let names = null

export function toEnglish(text) {
  if (!WORDS[lang] || !/[\u0B80-\u0BFF\u0D80-\u0DFF]/.test(text)) return text
  // Longest names first, and the last letter dropped too: "මිරිස්ස" is also inside "මිරිස්සේ"
  names ??= [...PLACES, ...DISTRICTS.map((d) => ({ name: d.name }))].map((p) => [tr(p.name), p.name]).filter(([a, b]) => a !== b).map(([a, b]) => [lang === 'ta' ? a.replace(/(?:ு|ம்)$/, '') : a, b]).sort((a, b) => b[0].length - a[0].length)
  let t = text.normalize('NFC')
  for (const [own, en] of names) {
    if (!t.includes(own)) continue
    // "කොළඹ සිට" and "கொழும்பிலிருந்து" mean "from Colombo"
    t = t.replace(new RegExp(`${own.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s*සිට|[\\u0B80-\\u0BFF]*\\s?(?:லிருந்து|இலிருந்து|முதல்))?[\\u0B80-\\u0BFF]*`, 'g'), (_, from) => (from ? ' from ' : ' ') + en + ' ')
  }
  t = figures(t)
  for (const [re, to] of WORDS[lang]) t = t.replace(re, to)
  MONTHS_LOCAL.forEach((m) => { t = t.replaceAll(tr(m), ' in ' + m + ' ') })
  return t.replace(/[\u0B80-\u0BFF\u0D80-\u0DFF\u200C\u200D]+/g, ' ').replace(/\s+/g, ' ').trim()
}
const MONTHS_LOCAL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
