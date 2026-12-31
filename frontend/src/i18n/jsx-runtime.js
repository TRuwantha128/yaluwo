import { Fragment, jsx as j, jsxs as js } from 'react/jsx-runtime'
import { lang, tr } from './runtime.js'

// React's own functions, with text looked up in the chosen language on the way
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt']
export function local(type, props) {
  // translate="no": names of languages stay in their own letters
  if (lang === 'en' || !props || props.translate === 'no') return props
  let next = props
  const set = (k, v) => {
    if (v === props[k]) return
    if (next === props) next = { ...props }
    next[k] = v
  }
  const c = props.children
  if (typeof c === 'string') {
    set('children', tr(c))
    // <option>Kandy</option>: the value must stay the English one
    if (type === 'option' && props.value === undefined) set('value', c)
  } else if (Array.isArray(c) && c.some((x) => typeof x === 'string')) {
    const list = c.map(tr)
    if (list.some((x, i) => x !== c[i])) set('children', list)
  }
  if (typeof type === 'string') for (const a of ATTRS) if (typeof props[a] === 'string') set(a, tr(props[a]))
  return next
}
export { Fragment }
export const jsx = (type, props, key) => j(type, local(type, props), key)
export const jsxs = (type, props, key) => js(type, local(type, props), key)
