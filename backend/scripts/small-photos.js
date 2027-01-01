// Small copies of the place photos for people who use less data: <n>.webp -> <n>-xs.webp
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = new URL('../../frontend/public/media/destinations/', import.meta.url).pathname
let n = 0
let bytes = 0
for (const f of fs.readdirSync(root, { recursive: true })) {
  if (!/(^|\/)\d+\.webp$/.test(f)) continue
  const out = path.join(root, f.replace('.webp', '-xs.webp'))
  if (!fs.existsSync(out)) await sharp(path.join(root, f)).resize(480, 480, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 42 }).toFile(out)
  n++
  bytes += fs.statSync(out).size
}
console.log(`${n} photos, ${Math.round(bytes / n / 1024)} KB each`)
