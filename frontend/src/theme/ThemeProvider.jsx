import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { setLite, wantsLite } from '../lib/lite'

// What the visitor chooses about the look: a colour set, light or dark, text size,
// stronger contrast, less movement and less data. src/index.css turns each choice into the whole site's look.
const KEY = 'yaluwo.display'
const OLD = 'yaluwo.mode'

// [id, name, light brand, dark brand, second colour]: the same values as in index.css, for the maps and swatches
export const COLOURS = [
  ['lagoon', 'Lagoon and marigold', '#006580', '#5cc9e4', '#ffa51f'],
  ['tea', 'Tea hills and saffron', '#1d6a3c', '#7fd39c', '#ffb938'],
  ['orchid', 'Orchid and mango', '#85308b', '#e29be6', '#ff9f4a'],
  ['indigo', 'Indigo and sky', '#3f3bb3', '#adb0ff', '#45bdf5'],
  ['sunset', 'Sunset and sand', '#b0342a', '#ff9c8f', '#ffc06b'],
  ['ink', 'Ink and lagoon', '#24343b', '#c3d3d9', '#26b7ea'],
]
export const SIZES = [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']]
const DEFAULTS = { mode: 'light', colour: 'lagoon', size: 'normal', contrast: false, calm: false, lite: wantsLite() }
const ThemeContext = createContext(null)

function initial() {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    if (!localStorage.getItem(KEY) && localStorage.getItem(OLD) === 'dark') saved.mode = 'dark'
    if (!COLOURS.some(([id]) => id === saved.colour)) saved.colour = 'lagoon'
    return saved
  } catch {
    return DEFAULTS
  }
}

export function ThemeProvider({ children }) {
  const [display, setDisplay] = useState(initial)
  setLite(display.lite) // before the pages below choose their photos
  useEffect(() => {
    const root = document.documentElement
    root.dataset.mode = display.mode
    root.dataset.colour = display.colour
    root.dataset.size = display.size
    root.toggleAttribute('data-contrast', display.contrast)
    root.toggleAttribute('data-calm', display.calm)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', display.mode === 'dark' ? '#0c171c' : '#ffffff')
    try {
      localStorage.setItem(KEY, JSON.stringify(display))
    } catch {
      /* the choice still works for this visit */
    }
  }, [display])
  const value = useMemo(() => {
    const [, , light, dark, accent] = COLOURS.find(([id]) => id === display.colour)
    const change = (next) => setDisplay((d) => ({ ...d, ...next }))
    return {
      display, change, reset: () => setDisplay(DEFAULTS), changed: JSON.stringify(display) !== JSON.stringify(DEFAULTS),
      mode: display.mode, toggle: () => change({ mode: display.mode === 'dark' ? 'light' : 'dark' }),
      // for the maps, which cannot read the page's colours
      theme: { mode: display.mode, brand: display.mode === 'dark' ? dark : light, line: light, accent },
    }
  }, [display])
  return (
    <ThemeContext.Provider value={value}>
      <MotionConfig reducedMotion={display.calm ? 'always' : 'user'}>{children}</MotionConfig>
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
