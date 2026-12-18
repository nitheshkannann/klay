/**
 * Builds public/models/character/character.glb from the CC0 Quaternius "Universal Base Characters" (Standard).
 * The free pack has NO clothing, so hoodie / trousers / sneakers are generated here as skinned shells
 * derived from the body mesh (same skin weights → they deform identically with the skeleton).
 */
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, textureCompress, mergeDocuments, unpartition } from '@gltf-transform/functions'
import sharp from 'sharp'

const BASE = '_incoming/raw/ubc/Universal Base Characters[Standard]/'
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS)
const doc = await io.read(BASE + 'Base Characters/Godot - UE/Superhero_Male_FullBody.gltf')
const root = doc.getRoot(), buf = root.listBuffers()[0]
const skin = root.listSkins()[0], joints = skin.listJoints()
const jname = joints.map((j) => j.getName())
const bodyNode = root.listNodes().find((n) => n.getName() === 'SuperHero_Male')
const body = bodyNode.getMesh().listPrimitives()[0]
const P0 = body.getAttribute('POSITION').getArray(), N0 = body.getAttribute('NORMAL').getArray()
const UV0 = body.getAttribute('TEXCOORD_0').getArray()
const J0 = body.getAttribute('JOINTS_0').getArray(), W0 = body.getAttribute('WEIGHTS_0').getArray()
const IDX = body.getIndices().getArray()
const nV = P0.length / 3

// dominant joint per vertex
const dom = new Array(nV)
for (let v = 0; v < nV; v++) { let b = 0, bw = -1; for (let k = 0; k < 4; k++) if (W0[v*4+k] > bw) { bw = W0[v*4+k]; b = J0[v*4+k] } dom[v] = jname[b] }

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** region test → offset (m) or null. */
const REG = {
  hoodie(v) {
    const d = dom[v], x = Math.abs(P0[v*3]), y = P0[v*3+1]
    const arm = /^(clavicle|upperarm|lowerarm)/.test(d)
    if (arm) { if (x > 0.675) return null; if (Math.hypot(P0[v*3], P0[v*3+2] + 0.03) < 0.1 && y > 1.4) return null
      const cuff = smooth(0.62, 0.675, x)                       // ribbed cuff hugs the wrist
      return 0.036 * (1 - cuff) + 0.012 * cuff }
    if (/^spine_0/.test(d) || (d === 'pelvis' && y > 0.78) || (/^thigh/.test(d) && y > 0.8)) {
      if (Math.hypot(P0[v*3], P0[v*3+2] + 0.03) < 0.1 && y > 1.4) return null
      if (y > 1.56 || y < 0.78) return null
      const hem = smooth(0.78, 0.92, y)                         // loose body, gathered at the hem
      const px = Math.abs(P0[v*3]), pz = P0[v*3+2]
      const pocket = 0.016 * smooth(0.0, 0.05, pz) * (1 - smooth(0.15, 0.2, px)) * smooth(0.83, 0.88, y) * (1 - smooth(1.04, 1.09, y))
      return 0.022 + 0.034 * Math.min(1, (1.42 - y) / 0.35 + 0.35) * (0.55 + 0.45 * hem) + pocket }
    return null
  },
  trousers(v) {
    const d = dom[v], y = P0[v*3+1]
    if (!/^(root|pelvis|spine_01|thigh|calf|foot|ball)/.test(d)) return null
    if (y > 0.98 || y < 0.1) return null
    const cuff = smooth(0.1, 0.2, y)
    return 0.016 + 0.01 * cuff + 0.006 * (1 - smooth(0.1, 0.18, y)) * 1.5
  },
  shoe(v) {
    const d = dom[v], y = P0[v*3+1]
    if (!/^(calf|foot|ball)/.test(d)) return null
    if (y >= 0.105) return null
    return 0.018
  },
}

function buildShell(name, offFn) {
  const off = new Float32Array(nV).fill(-1)
  for (let v = 0; v < nV; v++) { const o = offFn(v); if (o != null) off[v] = o }
  const remap = new Int32Array(nV).fill(-1); const keep = []
  const tris = []
  for (let i = 0; i < IDX.length; i += 3) {
    const a = IDX[i], b = IDX[i+1], c = IDX[i+2]
    if (off[a] < 0 || off[b] < 0 || off[c] < 0) continue
    tris.push(a, b, c)
    for (const v of [a, b, c]) if (remap[v] < 0) { remap[v] = keep.length; keep.push(v) }
  }
  const n = keep.length
  const P = new Float32Array(n * 3), O = new Float32Array(n), Nn = new Float32Array(n * 3)
  keep.forEach((v, i) => { O[i] = off[v]; for (let k = 0; k < 3; k++) { P[i*3+k] = P0[v*3+k] + N0[v*3+k] * off[v]; Nn[i*3+k] = N0[v*3+k] } })
  const T = tris.map((v) => remap[v])
  // adjacency + boundary pinning
  const nb = Array.from({ length: n }, () => new Set()); const ec = new Map()
  for (let i = 0; i < T.length; i += 3) for (let e = 0; e < 3; e++) {
    const a = T[i+e], b = T[i+(e+1)%3]; nb[a].add(b); nb[b].add(a)
    const k = a < b ? a * n + b : b * n + a; ec.set(k, (ec.get(k) || 0) + 1)
  }
  const pinned = new Uint8Array(n)
  for (const [k, c] of ec) if (c === 1) { pinned[Math.floor(k / n)] = 1; pinned[k % n] = 1 }
  // Laplacian smoothing → loose fabric instead of muscle-hugging skin; never sink below min offset
  let cur = P
  const iters = name === 'shoe' ? 60 : name === 'trousers' ? 8 : 14
  for (let it = 0; it < iters; it++) {
    const nx = new Float32Array(cur)
    for (let i = 0; i < n; i++) { if (pinned[i] || !nb[i].size) continue
      for (let k = 0; k < 3; k++) { let s = 0; nb[i].forEach((j) => (s += cur[j*3+k])); nx[i*3+k] = cur[i*3+k] + 0.5 * (s / nb[i].size - cur[i*3+k]) } }
    cur = nx
    for (let i = 0; i < n; i++) { const v = keep[i]; let d = 0
      for (let k = 0; k < 3; k++) d += (cur[i*3+k] - P0[v*3+k]) * N0[v*3+k]
      const min = O[i] * 0.85; if (d < min) for (let k = 0; k < 3; k++) cur[i*3+k] += N0[v*3+k] * (min - d) }
  }
  // fabric folds: ripples along sleeves/legs + low-freq drape noise
  for (let i = 0; i < n; i++) { const v = keep[i]; if (pinned[i]) continue
    const x = P0[v*3], y = P0[v*3+1], z = P0[v*3+2]; let a = 0
    if (name === 'hoodie') { const arm = /^(upperarm|lowerarm)/.test(dom[v]); a = arm ? 0.011 * Math.sin(Math.abs(x) * 70 + Math.sin(y * 40) * 2.5) * smooth(0.28, 0.4, Math.abs(x)) * (1 - smooth(0.6, 0.675, Math.abs(x)))
        : 0.011 * Math.sin(y * 34 + x * 18 + Math.sin(z * 26) * 1.5) * smooth(0.84, 1.0, y) }
    else if (name === 'trousers') a = 0.008 * Math.sin(y * 48 + Math.sin(x * 25 + z * 18) * 2) * smooth(0.1, 0.3, y) * (1 - smooth(0.85, 0.98, y))
    for (let k = 0; k < 3; k++) cur[i*3+k] += N0[v*3+k] * a }
  for (let i = 0; i < n; i++) { if (!pinned[i]) continue; const v = keep[i], y0 = P0[v*3+1], ax = Math.abs(P0[v*3])
    if (name === 'hoodie') { if (y0 < 1.0 && ax < 0.45) cur[i*3+1] = 0.78; else if (ax > 0.55) cur[i*3] = Math.sign(P0[v*3]) * 0.675 }
    else if (name === 'trousers') { if (y0 < 0.5) cur[i*3+1] = 0.105 }
    else if (name === 'shoe') { if (y0 > 0.05) cur[i*3+1] = 0.105 } }
  // sneaker sole: extrude the bottom downwards
  const sole = []
  if (name === 'shoe') for (let i = 0; i < n; i++) { const y = P0[keep[i]*3+1]; if (y < 0.04) cur[i*3+1] -= 0.03 * (1 - y / 0.04) }
  // normals
  const NN = new Float32Array(n * 3)
  for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i+1], T[i+2]]
    const ux = cur[b*3]-cur[a*3], uy = cur[b*3+1]-cur[a*3+1], uz = cur[b*3+2]-cur[a*3+2]
    const vx = cur[c*3]-cur[a*3], vy = cur[c*3+1]-cur[a*3+1], vz = cur[c*3+2]-cur[a*3+2]
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx
    for (const q of [a, b, c]) { NN[q*3] += nx; NN[q*3+1] += ny; NN[q*3+2] += nz } }
  for (let i = 0; i < n; i++) { const l = Math.hypot(NN[i*3], NN[i*3+1], NN[i*3+2]) || 1; for (let k = 0; k < 3; k++) NN[i*3+k] /= l }
  const UV = new Float32Array(n * 2), JJ = new Uint16Array(n * 4), WW = new Float32Array(n * 4)
  keep.forEach((v, i) => { UV[i*2] = UV0[v*2]; UV[i*2+1] = UV0[v*2+1]; for (let k = 0; k < 4; k++) { JJ[i*4+k] = J0[v*4+k]; WW[i*4+k] = W0[v*4+k] } })
  console.log(name, 'verts', n, 'tris', T.length / 3)
  return { P: cur, N: NN, UV, J: JJ, W: WW, T: new Uint32Array(T), keep }
}

// procedural fabric textures (normal + roughness), tiled
async function fabricNormal(freq, strength) {
  const S = 256, d = Buffer.alloc(S * S * 3)
  const h = (x, y) => Math.sin(x * freq) * Math.sin(y * freq) * 0.5 + Math.sin(x * freq * 0.5 + y * 0.3) * 0.15 + (((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 0.06)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = (x / S) * Math.PI * 2, Y = (y / S) * Math.PI * 2, e = 0.01
    const dx = (h(X + e, Y) - h(X - e, Y)) / (2 * e), dy = (h(X, Y + e) - h(X, Y - e)) / (2 * e)
    let nx = -dx * strength, ny = -dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l
    const o = (y * S + x) * 3; d[o] = (nx * 0.5 + 0.5) * 255; d[o+1] = (ny * 0.5 + 0.5) * 255; d[o+2] = (nz * 0.5 + 0.5) * 255 }
  return sharp(d, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer()
}
const mkTex = (name, bytes) => doc.createTexture(name).setImage(bytes).setMimeType('image/png')
const lin = (h) => [1,3,5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)).concat(1)
const mat = (name, hex, rough, nTex, ns) => {
  const m = doc.createMaterial(name).setBaseColorFactor(lin(hex)).setRoughnessFactor(rough).setMetallicFactor(0)
  if (nTex) { m.setNormalTexture(nTex); m.setNormalScale(ns) } return m }
const mHoodie = mat('Hoodie', '#202025', 0.9)
const mPants = mat('Trousers', '#3b3b42', 0.86)
const mShoe = mat('SneakerUpper', '#dcdce0', 0.55)
const mSole = mat('SneakerSole', '#b8b8bd', 0.7)
const mHood = mat('HoodFabric', '#202025', 0.9)

const parent = bodyNode.getParentNode()
function addPrim(meshName, S, material, uvScale, triFilter) {
  const m = doc.createMesh(meshName)
  const T = triFilter ? S.T.filter((_, i) => triFilter(i)) : S.T
  const UV = new Float32Array(S.UV.length); for (let i = 0; i < UV.length; i++) UV[i] = S.UV[i] * uvScale
  const acc = (t, a, n, ty) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf)
  const p = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', S.P)).setAttribute('NORMAL', acc('VEC3', S.N)).setAttribute('TEXCOORD_0', acc('VEC2', UV))
    .setAttribute('JOINTS_0', acc('VEC4', S.J)).setAttribute('WEIGHTS_0', acc('VEC4', S.W))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(T).setBuffer(buf)).setMaterial(material)
  m.addPrimitive(p)
  const node = doc.createNode(meshName).setMesh(m).setSkin(skin); parent.addChild(node); return node
}
const hoodie = buildShell('hoodie', REG.hoodie.bind(REG)), pants = buildShell('trousers', REG.trousers.bind(REG)), shoe = buildShell('shoe', REG.shoe.bind(REG))
addPrim('Hoodie', hoodie, mHoodie, 5)
addPrim('Trousers', pants, mPants, 6)
// sole vs upper by triangle height
const triY = (S, i) => (P0[S.keep[S.T[i*3]]*3+1] + P0[S.keep[S.T[i*3+1]]*3+1] + P0[S.keep[S.T[i*3+2]]*3+1]) / 3
addPrim('SneakerUpper', shoe, mShoe, 1, (i) => triY(shoe, Math.floor(i / 3)) >= 0.032 || false)
addPrim('SneakerSole', shoe, mSole, 1, (i) => triY(shoe, Math.floor(i / 3)) < 0.032)

// hood (down) + collar: asymmetric torus behind the neck, skinned to neck/spine
{
  const U = 40, V = 14, P = [], Nn = [], UV = [], JJ = [], WW = [], T = []
  for (let u = 0; u <= U; u++) { const a = (u / U) * Math.PI * 2; const back = Math.max(0, -Math.cos(a) * 0.5 + 0.5) // 1 at back (z-)
    const R = 0.115, r = 0.024 + 0.045 * back * back
    const cx = Math.sin(a) * R * 1.05, cz = -0.04 + Math.cos(a) * R * 0.95, cy = 1.455 + 0.025 * back
    for (let v = 0; v <= V; v++) { const b = (v / V) * Math.PI * 2
      const nx = Math.sin(a) * Math.cos(b), ny = Math.sin(b), nz = Math.cos(a) * Math.cos(b)
      P.push(cx + nx * r, cy + ny * r * 1.1, cz + nz * r); Nn.push(nx, ny, nz); UV.push(u / U * 3, v / V)
      const wn = 0.5 + 0.35 * (ny > 0 ? 1 : 0.3); JJ.push(jname.indexOf('neck_01'), jname.indexOf('spine_03'), 0, 0); WW.push(wn, 1 - wn, 0, 0) } }
  for (let u = 0; u < U; u++) for (let v = 0; v < V; v++) { const a = u * (V + 1) + v, b = a + V + 1; T.push(a, b, a + 1, b, b + 1, a + 1) }
  const S = { P: new Float32Array(P), N: new Float32Array(Nn), UV: new Float32Array(UV), J: new Uint16Array(JJ), W: new Float32Array(WW), T: new Uint32Array(T) }
  addPrim('Hood', S, mHood, 1)
}

// hair (unskinned in the pack, authored in rest-pose space → parent to Head bone)
{
  const hdoc = await io.read(BASE + 'Hairstyles/Origin at 0/glTF (Godot)/Hair_SimpleParted.gltf')
  mergeDocuments(doc, hdoc)
  for (const m of root.listMaterials()) if (m.getName() === 'MI_Hair_1') m.setBaseColorFactor([0.045, 0.03, 0.022, 1]).setRoughnessFactor(0.55)
  const hairNode = root.listNodes().find((n) => n.getName() === 'Hair_SimpleParted')
  const head = joints.find((j) => j.getName() === 'Head')
  const wt = head.getWorldTranslation()
  hairNode.getParentNode()?.removeChild(hairNode); for (const s of root.listScenes()) s.removeChild(hairNode)
  hairNode.setTranslation([-wt[0], -wt[1], -wt[2]]); head.addChild(hairNode)
}

await doc.transform(
  unpartition(), dedup(), prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
)
await io.write('public/models/character/character.glb', doc)
console.log('written')
