import { bad } from '../lib/errors.js'

// A small JPEG made new from the upload: no place, no phone model, nothing else hidden in the file
export async function smallPhoto(file, side = 1000) {
  if (!file?.buffer?.length) return null
  const { default: sharp } = await import('sharp')
  return sharp(file.buffer, { limitInputPixels: 60_000_000 }).rotate().resize(side, side, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 72, mozjpeg: true }).toBuffer()
    .catch(() => { throw bad('This photo could not be read. Use a JPG, PNG or WebP photo.') })
}
