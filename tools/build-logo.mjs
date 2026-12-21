// Traces the logo bitmap (shopping-cart line drawing) into a single-colour SVG (fill = currentColor), so it is crisp
// at any size and themeable. Input: _incoming/logo-cart.jpg → Output: public/brand/klay-mark.svg (+ favicon variants)
import sharp from 'sharp'
import potrace from 'potrace'
import { writeFileSync } from 'node:fs'

const src = '_incoming/logo-cart.jpg'
// upscale first so the tracer gets smooth edges, then a clean black/white threshold
const png = await sharp(src).flatten({ background: '#fff' }).greyscale().resize({ width: 640, kernel: 'lanczos3' }).threshold(150).png().toBuffer()
const svg = await new Promise((res, rej) => potrace.trace(png, { threshold: 128, turdSize: 8, optTolerance: 0.6, color: 'currentColor', background: 'transparent' }, (e, s) => (e ? rej(e) : res(s))))
// tighten the viewBox to the drawing
const { info } = await sharp(png).negate().trim().toBuffer({ resolveWithObject: true })
const x = -info.trimOffsetLeft, y = -info.trimOffsetTop, w = info.width, h = info.height, pad = Math.round(Math.max(w, h) * 0.02)
let out = svg.replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - pad} ${y - pad} ${w + 2 * pad} ${h + 2 * pad}" fill="currentColor">`)
out = out.replace(/<rect[^>]*\/>/, '').replace(/ fill="currentColor"(?= stroke| d=)/g, '')
out = out.replace(/(\d+\.\d)\d+/g, '$1')   // 0.1 px precision is plenty
  .replace(/\n\s*/g, ' ')
writeFileSync('public/brand/klay-mark.svg', out)
// favicon: dark mark on the light brand background, padded square
const fav = out.replace('fill="currentColor"', 'fill="#111"')
const vb = out.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
const side = Math.max(vb[2], vb[3]) * 1.18
const favSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><rect width="${side}" height="${side}" rx="${side * 0.22}" fill="#f5f1e8"/><g transform="translate(${(side - vb[2]) / 2 - vb[0]} ${(side - vb[3]) / 2 - vb[1]})">${fav.replace(/<svg[^>]*>|<\/svg>/g, '')}</g></svg>`
writeFileSync('public/brand/favicon.svg', favSvg)
await sharp(Buffer.from(favSvg)).resize(180, 180).png().toFile('public/brand/apple-touch-icon.png')
await sharp(Buffer.from(favSvg)).resize(32, 32).png().toFile('public/brand/favicon-32.png')
console.log('mark', out.length, 'bytes, viewBox', vb.join(' '))
