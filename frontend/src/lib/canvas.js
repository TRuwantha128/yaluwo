// Small helpers for the pictures that are made on the phone
export const loadImage = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src })
export function wrapText(g, text, width, max) {
  const lines = ['']
  for (const w of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${w}` : w
    if (g.measureText(next).width <= width || !lines.at(-1)) lines[lines.length - 1] = next
    else lines.push(w)
  }
  if (lines.length > max) { lines.length = max; lines[max - 1] = `${lines[max - 1].replace(/[\s,]+\S*$/, '')}…` }
  return lines
}
export function saveFile(file) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
