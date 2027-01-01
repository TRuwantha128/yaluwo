// What travellers need most. si and ta are also shown as the meaning when the website is in that language.
// The sounds are made by scripts/sounds.py into src/data/sounds-*.json: run it again after a change here.
export const PHRASES = [
  ['First words', [
    ['hello', 'Hello', 'ආයුබෝවන්', 'āyubōvan', 'வணக்கம்', 'vanakkam'],
    ['thanks', 'Thank you', 'ස්තූතියි', 'sthūthiyi', 'நன்றி', 'nandri'],
    ['yes', 'Yes', 'ඔව්', 'ov', 'ஆம்', 'ām'],
    ['no', 'No', 'නැහැ', 'næhæ', 'இல்லை', 'illai'],
    ['nothanks', 'No, thank you', 'එපා, ස්තූතියි', 'epā, sthūthiyi', 'வேண்டாம், நன்றி', 'vēndām, nandri'],
    ['sorry', 'Excuse me, sorry', 'සමාවෙන්න', 'samāvenna', 'மன்னிக்கவும்', 'mannikkavum'],
    ['howareyou', 'How are you?', 'කොහොමද?', 'kohomada?', 'எப்படி இருக்கிறீர்கள்?', 'eppadi irukkirīrgal?'],
    ['dontunderstand', 'I do not understand', 'මට තේරෙන්නේ නැහැ', 'maṭa thērennē næhæ', 'எனக்குப் புரியவில்லை', 'enakkup puriyavillai'],
  ]],
  ['Eating and shopping', [
    ['howmuch', 'How much is it?', 'කීයද?', 'kīyada?', 'எவ்வளவு?', 'evvalavu?'],
    ['lessspicy', 'Less spicy, please', 'සැර අඩුවෙන් දෙන්න', 'særa aduven denna', 'காரம் குறைவாகத் தாருங்கள்', 'kāram kuraivāgath thārungal'],
    ['water', 'A bottle of water, please', 'වතුර බෝතලයක් දෙන්න', 'vathura bōthalayak denna', 'ஒரு தண்ணீர் போத்தல் தாருங்கள்', 'oru thannīr pōththal thārungal'],
    ['nomeat', 'I do not eat meat or fish', 'මම මස් මාළු කන්නේ නැහැ', 'mama mas mālu kannē næhæ', 'நான் இறைச்சி, மீன் சாப்பிடுவதில்லை', 'nān iraichchi, mīn sāppiduvathillai'],
    ['peanuts', 'I am allergic to peanuts', 'මට රටකජු අසාත්මිකයි', 'maṭa raṭakaju asāthmikayi', 'எனக்கு நிலக்கடலை ஒவ்வாமை உள்ளது', 'enakku nilakkadalai ovvāmai ullathu'],
    ['tasty', 'It is delicious', 'හරිම රසයි', 'harima rasayi', 'மிகவும் சுவையாக இருக்கிறது', 'migavum suvaiyāga irukkirathu'],
    ['bill', 'The bill, please', 'බිල දෙන්න', 'bila denna', 'பில் தாருங்கள்', 'bil thārungal'],
  ]],
  ['On the road', [
    ['toilet', 'Where is the toilet?', 'වැසිකිළිය කොහෙද?', 'væsikiliya koheda?', 'கழிப்பறை எங்கே?', 'kazhipparai engē?'],
    ['stophere', 'Stop here, please', 'මෙතන නවත්වන්න', 'methana navathvanna', 'இங்கே நிறுத்துங்கள்', 'ingē niruththungal'],
    ['left', 'Left', 'වමට', 'vamaṭa', 'இடது பக்கம்', 'idathu pakkam'],
    ['right', 'Right', 'දකුණට', 'dakunaṭa', 'வலது பக்கம்', 'valathu pakkam'],
    ['straight', 'Go straight', 'කෙළින්ම යන්න', 'kelinma yanna', 'நேராகச் செல்லுங்கள்', 'nērāgach chellungal'],
    ['slower', 'Slower, please', 'හෙමින් යන්න', 'hemin yanna', 'மெதுவாகச் செல்லுங்கள்', 'methuvāgach chellungal'],
    ['howfar', 'How far is it?', 'කොච්චර දුරද?', 'kochchara durada?', 'எவ்வளவு தூரம்?', 'evvalavu thūram?'],
    ['traintime', 'What time is the train?', 'දුම්රිය කීයටද?', 'dumriya kīyaṭada?', 'ரயில் எத்தனை மணிக்கு?', 'rayil eththanai manikku?'],
    ['photo', 'May I take a photo?', 'ෆොටෝ එකක් ගන්න පුළුවන්ද?', 'foṭō ekak ganna puluvanda?', 'புகைப்படம் எடுக்கலாமா?', 'pugaippadam edukkalāmā?'],
  ]],
  ['When you need help', [
    ['help', 'Help me', 'මට උදව් කරන්න', 'maṭa udav karanna', 'எனக்கு உதவி செய்யுங்கள்', 'enakku udhavi seyyungal'],
    ['police', 'Call the police', 'පොලිසියට කතා කරන්න', 'polisiyaṭa kathā karanna', 'பொலிசை அழையுங்கள்', 'polisai azhaiyungal'],
    ['ambulance', 'Call an ambulance', 'ගිලන් රථයක් ගෙන්වන්න', 'gilan rathayak genvanna', 'ஆம்புலன்ஸை அழையுங்கள்', 'āmbulansai azhaiyungal'],
    ['ill', 'I feel ill', 'මට අසනීපයි', 'maṭa asanīpayi', 'எனக்கு உடம்பு சரியில்லை', 'enakku udambu sariyillai'],
    ['doctor', 'I need a doctor', 'මට වෛද්‍යවරයෙක් ඕනෑ', 'maṭa vaidyavarayek ōnæ', 'எனக்கு மருத்துவர் தேவை', 'enakku maruththuvar thēvai'],
    ['lost', 'I am lost', 'මම අතරමං වෙලා', 'mama atharamang velā', 'நான் வழி தவறிவிட்டேன்', 'nān vazhi thavarivittēn'],
  ]],
]
