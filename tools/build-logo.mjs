// Traces the logo artwork (the yawning cat print) into clean vector layers.
// Input:  _incoming/logo-cat.jpg
// Output: public/brand/klay-logo.svg  full-colour badge: red tile, cream fur, ink lines (navbar, footer, film, laptop lid, intro, favicons)
//         src/assets/catLogo.ts       the same layers + mouth shape, for the launch reveal (components/Intro.tsx)
//         public/brand/klay-mark.svg  ink lines only, fill = currentColor (one-colour uses, e.g. the brief PDF)
import sharp from 'sharp'
import potrace from 'potrace'
import { writeFileSync } from 'node:fs'

const RED = '#ec0b25', CREAM = '#f7f3e3', INK = '#0b0b0c'
const K = 2                                            // trace at 2x for smooth edges
const CROP = { left: 32, top: 236, size: 780 }         // square around the head
const PRINT_LEFT = 73                                  // the print starts here; left of it the tile is plain red

const S = CROP.size * K
const { data } = await sharp('_incoming/logo-cat.jpg').extract({ left: CROP.left, top: CROP.top, width: CROP.size, height: CROP.size })
  .resize(S, S, { kernel: 'lanczos3' }).blur(1.6).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const ink = new Uint8Array(S * S), fur = new Uint8Array(S * S)
for (let i = 0; i < S * S; i++) {
  const r = data[i * 3], g = data[i * 3 + 1], x = i % S
  if (x < (PRINT_LEFT - CROP.left) * K) continue
  ink[i] = r < 118 && g < 118 ? 1 : 0
  fur[i] = !ink[i] && g > 110 ? 1 : 0
}
// drop the hairline halo the print has between ink and red: open the fur mask, then tuck it under the ink lines
const morph = (m, rad, grow) => {
  const pass = (src, step) => { const out = new Uint8Array(S * S)
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = grow ? 0 : 1
      for (let d = -rad; d <= rad; d++) { const xx = step ? x : Math.min(S - 1, Math.max(0, x + d)), yy = step ? Math.min(S - 1, Math.max(0, y + d)) : y; const s = src[yy * S + xx]; if (grow ? s : !s) { v = grow ? 1 : 0; break } }
      out[y * S + x] = v }
    return out }
  return pass(pass(m, 0), 1)
}
const furClean = morph(morph(fur, 4, false), 8, true)
const trace = async (mask, turd) => {
  const png = await sharp(Buffer.from(mask.map((v) => (v ? 0 : 255))), { raw: { width: S, height: S, channels: 1 } }).png().toBuffer()
  const svg = await new Promise((res, rej) => potrace.trace(png, { threshold: 128, turdSize: turd, optTolerance: 0.8, alphaMax: 1.1 }, (e, s) => (e ? rej(e) : res(s))))
  return svg.match(/ d="([^"]+)"/)[1].replace(/\d+\.\d+/g, (n) => String(Math.round(+n))).replace(/\s+/g, ' ')
}
const inkD = await trace(ink, 500), furD = await trace(furClean, 1200)

// ── the mouth, for the launch reveal (the camera dives into it and the site opens from inside) ──
// Enclosed shapes inside the mouth (tongue, teeth) are filled in, then the thin fur/face lines are opened away.
const label = new Int32Array(S * S), comps = [null]
for (let i = 0; i < S * S; i++) {
  if (ink[i] || label[i]) continue
  const id = comps.length, stack = [i], c = { n: 0, x: 0, y: 0, red: 0 }; label[i] = id
  while (stack.length) { const p = stack.pop(), x = p % S, y = (p / S) | 0; c.n++; c.x += x; c.y += y; if (!fur[p]) c.red++
    if (x > 0 && !ink[p - 1] && !label[p - 1]) { label[p - 1] = id; stack.push(p - 1) }
    if (x < S - 1 && !ink[p + 1] && !label[p + 1]) { label[p + 1] = id; stack.push(p + 1) }
    if (y > 0 && !ink[p - S] && !label[p - S]) { label[p - S] = id; stack.push(p - S) }
    if (y < S - 1 && !ink[p + S] && !label[p + S]) { label[p + S] = id; stack.push(p + S) } }
  comps.push(c)
}
const inMouth = comps.map((c) => c && c.n > 300 && c.n < 70000 && c.x / c.n > 440 && c.x / c.n < 900 && c.y / c.n > 600 && c.y / c.n < 1370)
const isTongue = comps.map((c, i) => inMouth[i] && c.red / c.n > 0.5)
const tongue = Uint8Array.from(label, (l) => (l && isTongue[l] ? 1 : 0)), teeth = Uint8Array.from(label, (l) => (l && inMouth[l] && !isTongue[l] ? 1 : 0))
const filled = Uint8Array.from(ink, (v, i) => (v || tongue[i] || teeth[i] ? 1 : 0))
const core = morph(filled, 21, false), SEED = 828 * S + 722
if (!core[SEED]) throw new Error('mouth seed is not inside the mouth')
const body = new Uint8Array(S * S), st = [SEED]; body[SEED] = 1
while (st.length) { const p = st.pop(); for (const q of [p - 1, p + 1, p - S, p + S]) if (core[q] && !body[q]) { body[q] = 1; st.push(q) } }
const mouth = morph(body, 21, true).map((v, i) => (v && filled[i] ? 1 : 0))
// the clearest point inside it (furthest from lips, tongue and teeth): where the camera goes through
const D = new Float32Array(S * S).map((_, i) => (mouth[i] && !tongue[i] && !teeth[i] ? 1e6 : 0))
for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const p = y * S + x; D[p] = Math.min(D[p], D[p - 1] + 1, D[p - S] + 1, D[p - S - 1] + 1.414, D[p - S + 1] + 1.414) }
for (let y = S - 2; y > 0; y--) for (let x = S - 2; x > 0; x--) { const p = y * S + x; D[p] = Math.min(D[p], D[p + 1] + 1, D[p + S] + 1, D[p + S + 1] + 1.414, D[p + S - 1] + 1.414) }
let best = 0; for (let i = 0; i < S * S; i++) if (D[i] > D[best]) best = i
const data2 = { SIZE: S, INK_D: inkD, FUR_D: furD, MOUTH_D: await trace(mouth, 1000), TONGUE_D: await trace(tongue, 200), TEETH_D: await trace(teeth, 100), THROAT: [best % S, (best / S) | 0], CLEAR: Math.floor(D[best]) }
writeFileSync('src/assets/catLogo.ts', '// Generated by tools/build-logo.mjs. The logo as layers for the launch reveal; loaded only when it plays.\n'
  + Object.entries(data2).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)}`).join('\n') + '\n')
console.log('throat', data2.THROAT, 'clear radius', data2.CLEAR, 'mouth parts', inMouth.filter(Boolean).length)

// `line`: an ink keyline, so the tile keeps its edge on the site's cream background
const badge = (r, line = S * 0.03) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"><defs><clipPath id="t"><rect width="${S}" height="${S}" rx="${r}"/></clipPath></defs><g clip-path="url(#t)"><rect width="${S}" height="${S}" fill="${RED}"/><path fill="${CREAM}" fill-rule="evenodd" d="${furD}"/><path fill="${INK}" fill-rule="evenodd" d="${inkD}"/></g><rect x="${line / 2}" y="${line / 2}" width="${S - line}" height="${S - line}" rx="${Math.max(0, r - line / 2)}" fill="none" stroke="${INK}" stroke-width="${line}"/></svg>`
const logo = badge(S * 0.15)
writeFileSync('public/brand/klay-logo.svg', logo)
writeFileSync('public/brand/klay-mark.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" fill="currentColor"><path fill-rule="evenodd" d="${inkD}"/></svg>`)
writeFileSync('public/brand/favicon.svg', logo)
await sharp(Buffer.from(badge(0, 0))).resize(180, 180).png().toFile('public/brand/apple-touch-icon.png')   // iOS rounds it itself
await sharp(Buffer.from(logo)).resize(32, 32).png().toFile('public/brand/favicon-32.png')
console.log('logo', logo.length, 'bytes')
