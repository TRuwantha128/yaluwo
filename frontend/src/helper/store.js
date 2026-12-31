import { useSyncExternalStore } from 'react'

// The helper can be opened from anywhere, with a question already asked
let state = { open: false, ask: null }
const subs = new Set()
const set = (next) => {
  state = { ...state, ...next }
  subs.forEach((f) => f())
}
export const helper = {
  open: (ask = null) => set({ open: true, ask: ask ? { text: ask, id: Date.now() } : null }),
  close: () => set({ open: false }),
  taken: () => set({ ask: null }),
}
export const useHelper = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state, () => state)
