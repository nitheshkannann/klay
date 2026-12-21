import * as THREE from 'three'
import type { SceneState } from '../animation/sceneState'

const TOP = 40, BOTTOM = 0.9
const N_UP = 30, N_DOWN = 24
const RADIUS = 0.016          // 32 mm: a gym climbing rope
const RADIAL = 14, SUB = 4    // ring resolution; Catmull-Rom subdivisions per control segment
const LAY = 0.105             // length of one full twist of the strands (m)

/**
 * Realistic 3-strand twisted rope. The path is the same deterministic, scroll-driven shape as before (straight while
 * held, a damped pendulum after release); it is now drawn as a smooth tube with parallel-transported frames, so the
 * texture never swims, and a procedural hemp texture + normal map (helical strands, grooves, fibres). A stopper knot
 * finishes the free end.
 */
function ropeTextures() {
  const W = 256, H = 256
  const albedo = document.createElement('canvas'); albedo.width = W; albedo.height = H
  const height = new Float32Array(W * H)
  const a = albedo.getContext('2d')!
  const img = a.createImageData(W, H)
  const fract = (x: number) => x - Math.floor(x)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H
    const f = fract(u * 3 + v)                                // which part of a strand this texel sits on (3 strands per lay)
    const strand = Math.sin(Math.PI * f)                      // rounded strand profile, 0 in the grooves
    const fibre = 0.5 + 0.5 * Math.sin((u * 3 - v * 2.2) * Math.PI * 2 * 9 + Math.sin(v * 40) * 0.6)   // yarns twist the other way
    const h = Math.pow(strand, 0.7) * 0.85 + fibre * 0.15 * strand
    height[y * W + x] = h
    const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1
    const shade = 0.3 + 0.7 * Math.pow(strand, 0.5) * (0.8 + 0.2 * fibre) + n * 0.04
    const i = (y * W + x) * 4
    img.data[i] = Math.min(255, 160 * shade); img.data[i + 1] = Math.min(255, 124 * shade); img.data[i + 2] = Math.min(255, 80 * shade); img.data[i + 3] = 255   // natural manila
  }
  a.putImageData(img, 0, 0)
  // normal map from the height field (tangent space; OpenGL convention)
  const normal = document.createElement('canvas'); normal.width = W; normal.height = H
  const nctx = normal.getContext('2d')!, nimg = nctx.createImageData(W, H)
  const hAt = (x: number, y: number) => height[((y + H) % H) * W + ((x + W) % W)]
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 3.2, dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 3.2
    const len = Math.hypot(dx, dy, 1)
    const i = (y * W + x) * 4
    nimg.data[i] = (-dx / len * 0.5 + 0.5) * 255; nimg.data[i + 1] = (dy / len * 0.5 + 0.5) * 255; nimg.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; nimg.data[i + 3] = 255
  }
  nctx.putImageData(nimg, 0, 0)
  const map = new THREE.CanvasTexture(albedo); map.colorSpace = THREE.SRGBColorSpace
  const nmap = new THREE.CanvasTexture(normal)
  for (const t of [map, nmap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8 }
  return { map, nmap }
}

export function createRope() {
  const { map, nmap } = ropeTextures()
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: nmap, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.9, metalness: 0 })

  // ── tube geometry, positions/normals rewritten each frame ──
  const CTRL = N_UP + N_DOWN + 1
  const RINGS = (CTRL - 1) * SUB + 1
  const pos = new Float32Array(RINGS * (RADIAL + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(RINGS * (RADIAL + 1) * 2)
  const idx: number[] = []
  for (let r = 0; r < RINGS - 1; r++) for (let k = 0; k < RADIAL; k++) {
    const a = r * (RADIAL + 1) + k, b = a + RADIAL + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage))
  geo.setIndex(idx)
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 40)
  const tube = new THREE.Mesh(geo, mat)
  tube.frustumCulled = false; tube.castShadow = true; tube.receiveShadow = true

  // stopper knot + a short frayed tail at the free end
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.019, 0.0105, 96, 10, 2, 3), mat)
  knot.castShadow = true
  const tail = new THREE.Mesh(new THREE.ConeGeometry(RADIUS * 0.95, 0.07, RADIAL, 1, true), mat)
  tail.rotation.x = Math.PI
  const mesh = new THREE.Group(); mesh.add(tube, knot, tail)

  // ── path (unchanged behaviour) ──
  const pts = Array.from({ length: CTRL }, () => new THREE.Vector3())
  let gripY = 6
  let cx = 0, cz = -0.05
  const t = (y: number) => (TOP - y) / (TOP - BOTTOM)
  const baseX = (s: SceneState, y: number) => cx + s.swayAmp * Math.sin(s.swayPhase + t(y) * 2.2) * Math.pow(t(y), 1.5)
  const baseZ = (s: SceneState, y: number) => cz + 0.6 * s.swayAmp * Math.cos(s.swayPhase * 0.9 + t(y) * 2.2) * Math.pow(t(y), 1.5)

  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), prevT = new THREE.Vector3()
  const ring: THREE.Vector3[] = Array.from({ length: RINGS }, () => new THREE.Vector3())
  const tang: THREE.Vector3[] = Array.from({ length: RINGS }, () => new THREE.Vector3())
  const cr = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, u: number, out: THREE.Vector3) => {
    const u2 = u * u, u3 = u2 * u
    return out.set(
      0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
      0.5 * (2 * p1.y + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
      0.5 * (2 * p1.z + (-p0.z + p2.z) * u + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3))
  }

  return {
    mesh,
    /** `line` = world XZ of the rope's rest line (it hangs straight down from its anchor); the hand is placed on it. */
    update(s: SceneState, hand: THREE.Vector3, line?: THREE.Vector2) {
      if (line) { cx = line.x; cz = line.y }
      if (s.ropeHold > 0.5) gripY = hand.y
      const dx = hand.x - baseX(s, gripY), dz = hand.z - baseZ(s, gripY)
      const h = s.ropeHold
      let k = 0
      const put = (y: number, w: number) => { pts[k++].set(baseX(s, y) + dx * w * h, y, baseZ(s, y) + dz * w * h) }
      for (let i = 0; i <= N_UP; i++) { const y = TOP + (gripY - TOP) * (i / N_UP); put(y, i / N_UP) }
      for (let j = 1; j <= N_DOWN; j++) { const y = gripY + (BOTTOM - gripY) * (j / N_DOWN); put(y, line ? 1 : 1 - j / N_DOWN) }

      // smooth centre line
      let r = 0
      for (let i = 0; i < CTRL - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(CTRL - 1, i + 2)]
        for (let sI = 0; sI < SUB; sI++) cr(p0, p1, p2, p3, sI / SUB, ring[r++])
      }
      ring[r].copy(pts[CTRL - 1])
      for (let i = 0; i < RINGS; i++) tang[i].subVectors(ring[Math.min(RINGS - 1, i + 1)], ring[Math.max(0, i - 1)]).normalize()

      // parallel-transported frames → rings of vertices
      N.set(1, 0, 0).addScaledVector(tang[0], -tang[0].x).normalize()
      let arc = 0
      for (let i = 0; i < RINGS; i++) {
        T.copy(tang[i])
        if (i > 0) {
          arc += ring[i].distanceTo(ring[i - 1])
          const ax = B.crossVectors(prevT, T), sinA = ax.length()
          if (sinA > 1e-6) N.applyAxisAngle(ax.divideScalar(sinA), Math.asin(Math.min(1, sinA)))
          N.addScaledVector(T, -N.dot(T)).normalize()
        }
        prevT.copy(T)
        B.crossVectors(T, N)
        const vRep = arc / LAY
        for (let j = 0; j <= RADIAL; j++) {
          const a = (j / RADIAL) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a)
          P.copy(N).multiplyScalar(c).addScaledVector(B, sn)
          const o = (i * (RADIAL + 1) + j)
          nor[o * 3] = P.x; nor[o * 3 + 1] = P.y; nor[o * 3 + 2] = P.z
          pos[o * 3] = ring[i].x + P.x * RADIUS; pos[o * 3 + 1] = ring[i].y + P.y * RADIUS; pos[o * 3 + 2] = ring[i].z + P.z * RADIUS
          uv[o * 2] = j / RADIAL; uv[o * 2 + 1] = vRep
        }
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.attributes.uv.needsUpdate = true

      // knot + tail at the free end, aligned with the last segment
      const end = ring[RINGS - 1], dir = tang[RINGS - 1]
      knot.position.copy(end).addScaledVector(dir, -0.02)
      knot.quaternion.setFromUnitVectors(P.set(0, 0, 1), dir)
      tail.position.copy(end).addScaledVector(dir, 0.045)
      tail.quaternion.setFromUnitVectors(P.set(0, -1, 0), dir)
    },
    dispose() { geo.dispose(); mat.dispose(); map.dispose(); nmap.dispose(); knot.geometry.dispose(); tail.geometry.dispose() },
  }
}
