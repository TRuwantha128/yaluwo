// The data saver: smaller photos, and maps only when someone asks for one.
// ThemeProvider keeps the choice; this file lets plain data (the photo list) read it.
let on = false
export const setLite = (v) => { on = Boolean(v) }
export const isLite = () => on
// The browser's own "data saver" switch is the first answer for a new visitor
export const wantsLite = () => Boolean(globalThis.navigator?.connection?.saveData)
