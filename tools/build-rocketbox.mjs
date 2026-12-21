// Builds the film's realistic character from the Microsoft Rocketbox library (MIT licence).
//   Avatar  : Assets/Avatars/Adults/Male_Adult_18   Animations: Assets/Animations/all_animations_max_motextr_static/*
// Inputs  (in _incoming/rocketbox/, git-ignored):
//   out/avatar.glb, out/idle.glb, out/crouch.glb, out/neutral.glb  — converted with FBX2glTF (npm i fbx2gltf; FBX2glTF --binary --input X.fbx --output out/avatar)
//   Male_Adult_18/Textures/*.tga                                     — the avatar's texture maps
// Outputs : public/models/character/rb-male18.glb   (mesh + skeleton + compressed textures)
//           public/models/animations/rb-anims.glb    (mocap clips: idle, crouch, neutral)
// Run     : node tools/build-rocketbox.mjs
import { readFileSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { NodeIO } from '@gltf-transform/core'
import { EXTTextureWebP, ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { mergeDocuments, resample, prune, dedup, unpartition } from '@gltf-transform/functions'

const IN = '_incoming/rocketbox'
const TEX = `${IN}/Male_Adult_18/Textures/m023_`
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)

/** Minimal TGA decoder (uncompressed 24/32-bit true-colour, which is what Rocketbox ships). Returns raw RGB. */
function readTGA(file) {
  const b = readFileSync(file)
  const idLen = b[0], type = b[2], w = b.readUInt16LE(12), h = b.readUInt16LE(14), bpp = b[16], desc = b[17]
  if (type !== 2 || (bpp !== 24 && bpp !== 32)) throw new Error(`${file}: unsupported TGA (type ${type}, ${bpp} bpp)`)
  const px = bpp / 8, src = 18 + idLen, topDown = (desc & 0x20) !== 0
  const out = Buffer.alloc(w * h * 3)
  for (let y = 0; y < h; y++) {
    const sy = topDown ? y : h - 1 - y
    for (let x = 0; x < w; x++) {
      const s = src + (sy * w + x) * px, d = (y * w + x) * 3
      out[d] = b[s + 2]; out[d + 1] = b[s + 1]; out[d + 2] = b[s]           // BGR → RGB
    }
  }
  return { data: out, w, h }
}
const webp = async (raw, size, quality) => sharp(raw.data, { raw: { width: raw.w, height: raw.h, channels: 3 } })
  .resize(size, size, { kernel: 'lanczos3' }).webp({ quality, effort: 6 }).toBuffer()

/** Roughness from the specular map: shiny skin → smoother, matte cloth → rougher (packed as glTF ORM: G = roughness).
 *  `wet` regions (UV rectangles/ellipses in 0..1, origin top-left) override it: glassy eyes, a moist mouth. */
async function roughnessFromSpecular(raw, size, wet = []) {
  const small = await sharp(raw.data, { raw: { width: raw.w, height: raw.h, channels: 3 } }).resize(size, size).raw().toBuffer()
  const orm = Buffer.alloc(size * size * 3)
  for (let i = 0; i < size * size; i++) {
    const spec = (small[i * 3] + small[i * 3 + 1] + small[i * 3 + 2]) / (3 * 255)
    let rough = Math.min(0.95, Math.max(0.38, 0.97 - spec * 1.9)), ao = 1
    const u = (i % size) / size, v = Math.floor(i / size) / size
    for (const w of wet) {
      const k = w.ellipse ? 1 - Math.hypot((u - w.cx) / w.rx, (v - w.cy) / w.ry) : (u >= w.x0 && u <= w.x1 && v >= w.y0 && v <= w.y1 ? 1 : 0)
      if (k <= 0) continue
      const m = Math.min(1, k * (w.ellipse ? 6 : 1))                  // soft edge on the ellipse
      rough += (w.rough - rough) * m
      ao += (w.ao - ao) * m                                           // set in their sockets: less ambient light reaches them
    }
    orm[i * 3] = Math.round(ao * 255); orm[i * 3 + 1] = Math.round(rough * 255); orm[i * 3 + 2] = 0
  }
  return sharp(orm, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: 80 }).toBuffer()
}

// ── avatar ──────────────────────────────────────────────────────────────────────────────────────────────
const doc = await io.read(`${IN}/out/avatar.glb`)
const root = doc.getRoot()
doc.createExtension(EXTTextureWebP).setRequired(true)
// FBX2glTF already converts the skeleton to Y-up: he stands upright, faces +Z, left side on +X (what the film expects).
for (const t of root.listTextures()) t.dispose()          // FBX2glTF placeholders (it could not resolve the TGA paths)
const tex = async (name, buf) => doc.createTexture(name).setImage(buf).setMimeType('image/webp')
for (const part of ['body', 'head']) {
  const mat = root.listMaterials().find((m) => m.getName().endsWith(part))
  if (!mat) throw new Error(`material ${part} missing`)
  const color = await tex(`${part}_color`, await webp(readTGA(`${TEX}${part}_color.tga`), 2048, 84))
  const normal = await tex(`${part}_normal`, await webp(readTGA(`${TEX}${part}_normal.tga`), 1024, 90))
  // Head texture: the eyeball (shared by both eyes) sits at the bottom of the lower-left block, the teeth/gums/tongue next to it.
  // Glassy eyes catch the light (catchlights = eyes that look alive); a moist mouth reads better when he smiles.
  const wet = part === 'head' ? [
    { ellipse: true, cx: 548 / 2048, cy: 1905 / 2048, rx: 150 / 2048, ry: 140 / 2048, rough: 0.45, ao: 0.62 },   // moist sclera
    { ellipse: true, cx: 540 / 2048, cy: 1905 / 2048, rx: 52 / 2048, ry: 52 / 2048, rough: 0.1, ao: 0.62 },     // cornea: a small sharp catchlight
    { x0: 0, x1: 345 / 2048, y0: 1500 / 2048, y1: 1, rough: 0.3, ao: 0.6 },
    { x0: 240 / 2048, x1: 445 / 2048, y0: 1630 / 2048, y1: 1, rough: 0.34, ao: 0.6 },
  ] : []
  const orm = await tex(`${part}_orm`, await roughnessFromSpecular(readTGA(`${TEX}${part}_specular.tga`), 1024, wet))
  mat.setBaseColorTexture(color).setBaseColorFactor([1, 1, 1, 1])
    .setNormalTexture(normal).setNormalScale(1)
    .setMetallicRoughnessTexture(orm).setMetallicFactor(0).setRoughnessFactor(1)
    .setOcclusionTexture(orm).setOcclusionStrength(1)                  // R channel: only the eyes and mouth are occluded
    .setAlphaMode('OPAQUE').setDoubleSided(false)
}
for (const a of root.listAnimations()) a.dispose()
await doc.transform(prune(), dedup())
mkdirSync('public/models/character', { recursive: true })
await io.write('public/models/character/rb-male18.glb', doc)

// ── animations (same Biped skeleton, so clips bind by bone name) ─────────────────────────────────────────
const base = await io.read(`${IN}/out/idle.glb`)
base.getRoot().listAnimations()[0].setName('idle')
for (const [file, name] of [['crouch', 'crouch'], ['neutral', 'neutral']]) {
  const other = await io.read(`${IN}/out/${file}.glb`)
  other.getRoot().listAnimations()[0].setName(name)
  mergeDocuments(base, other)
}
for (const m of base.getRoot().listMeshes()) m.dispose()
// Each merged file brought its own copy of the skeleton. Point every channel at the FIRST skeleton's bone of the same
// name (otherwise three.js renames the duplicates, e.g. "Bip01_Pelvis_1", and the clip binds to nothing), then drop the copies.
const [keep, ...extra] = base.getRoot().listScenes()
const byName = new Map()
keep.traverse((n) => { if (!byName.has(n.getName())) byName.set(n.getName(), n) })
for (const an of base.getRoot().listAnimations()) for (const ch of an.listChannels()) {
  const t = ch.getTargetNode(); const k = t && byName.get(t.getName())
  if (k && k !== t) ch.setTargetNode(k)
}
for (const sc of extra) { const nodes = []; sc.traverse((n) => nodes.push(n)); sc.dispose(); nodes.forEach((n) => n.dispose()) }
await base.transform(resample({ tolerance: 1e-4 }), prune({ keepLeaves: true }), dedup(), unpartition())
mkdirSync('public/models/animations', { recursive: true })
await io.write('public/models/animations/rb-anims.glb', base)
console.log('done')
