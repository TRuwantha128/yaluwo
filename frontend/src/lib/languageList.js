// Every language with a two-letter code. The names come from the browser, in the language itself and in English.
const CODES = 'aa ab af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cs cv cy da dv dz ee el eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz id ig ii ik is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn nr nv ny oc oj om or os pa pl ps pt qu rm rn ro ru rw sa sc sd se sg sk sl sm sn so sq sr ss st su sv sw te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu'.split(' ')
const RTL = ['ar', 'dv', 'fa', 'he', 'ks', 'ps', 'sd', 'ug', 'ur', 'yi']
const nameIn = (code, by) => { try { const n = new Intl.DisplayNames([by], { type: 'language', fallback: 'none' }).of(code); return n && n !== code ? n : null } catch { return null } }
export const allLanguages = () => CODES.map((code) => {
  const nameEn = nameIn(code, 'en')
  return nameEn && { code, nameEn, name: nameIn(code, code) ?? nameEn, rtl: RTL.includes(code) }
}).filter(Boolean).sort((a, b) => a.nameEn.localeCompare(b.nameEn))
// "Vedda" -> x-vedda, for a language without a code
export const ownCode = (nameEn) => `x-${nameEn.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '').slice(0, 8)}`
