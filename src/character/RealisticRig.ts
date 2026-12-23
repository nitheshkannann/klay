import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { CharacterRig } from './CharacterRig'
import type { SceneState } from '../animation/sceneState'
import { solveTwoBone } from './CharacterIK'
import { LAND_X, LAND_Z } from '../animation/timeline'
import { LIFE } from '../animation/life'
import { makeRealistic } from './realism'

/**
 * Realistic character for the Why Us film: Microsoft Rocketbox "Male_Adult_18" (MIT licence) with motion-captured
 * Rocketbox clips, built by tools/build-rocketbox.mjs.
 *
 * Mocap gives the natural base posture (breathing, weight shift, a crouch for the landing); IK and procedural layers on
 * top make it do the film: the one-handed rope hang with a foot lock, the push-off, a ballistic flight with tucked legs,
 * a landing that plants the feet and absorbs through the knees, and a two-handed laptop turn at the end.
 *
 * Nothing about the skeleton's local axes is hard-coded: palm directions, finger curl axes, reach, pelvis and sole
 * heights are all MEASURED from the bind pose at load, so another Biped (Rocketbox) avatar drops in unchanged.
 */
const BASE = import.meta.env.BASE_URL
export const REALISTIC_CHARACTER_URL = `${BASE}models/character/rb-male18.glb`
export const REALISTIC_ANIMS_URL = `${BASE}models/animations/rb-anims.glb`

/** Body yaw from the push-off until landing: no torque in the air, so it doesn't turn. Must match the timeline. */
export const FLIGHT_YAW = -0.3
/** Pelvis height at the end of the descent (timeline holds charY here until the push-off). */
export const HANG_BOTTOM_Y = 2.4

// ── tuning, in character-root space (metres; +X = his left, +Y = up, +Z = forward) ─────────────────────────────────
const GRIP_DIR = new THREE.Vector3(-0.27, 1, 0.12).normalize()   // straight right arm up and slightly out: rope passes beside the body
const LOCK_DROP = 0.6                                              // foot lock below the pelvis while hanging
const ANKLE_GAP = 0.05
const HOLD = new THREE.Vector3(0.2, 1.16, 0.32)                     // left wrist while carrying the open laptop
const MANIP = new THREE.Vector3(0.04, 1.22, 0.36)                 // …brought to the middle of the body (lid clear of the chest) to turn it round
const PRESENT = new THREE.Vector3(0.1, 1.27, 0.44)                 // …raised toward the viewer
// free right hand through the jump: swings up with the push-off, drops out to the side for balance, reaches forward to land
const BAL_UP = new THREE.Vector3(-0.5, 1.38, 0.2), BAL_FALL = new THREE.Vector3(-0.42, 0.98, 0.22), BAL_LAND = new THREE.Vector3(-0.36, 1.06, 0.36)
// Turning the laptop round takes two quarter turns, like a person does it (one hand can't push a laptop 180° without
// crossing the lid): G1 = the edge on his right while the screen faces him → pushed a quarter turn (it ends in front);
// GF = the front-right corner, which has then come round to his right → pushed the second quarter; G2 = under the
// side edge on his right once turned, carrying it with both hands to present it (nothing in front of the screen). Each grip: laptop-local point, finger direction, palm-in direction.
const GRIPS = {
  G1: { p: new THREE.Vector3(0.168, 0.006, -0.03), f: new THREE.Vector3(0, -0.35, 1), n: new THREE.Vector3(-1, 0, 0) },
  GF: { p: new THREE.Vector3(-0.15, 0.006, 0.098), f: new THREE.Vector3(-0.8, -0.35, 0.6), n: new THREE.Vector3(0.6, 0, -0.8) },
  G2: { p: new THREE.Vector3(-0.134, -0.006, 0), f: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(0.18, 1, 0) },   // palm up under the edge, thumb over it
}
const TYPE_AT = new THREE.Vector3(0.075, 0.058, 0.1)                // laptop-local: right wrist while typing (local +X is his right while he reads)
const SCREEN_PT = new THREE.Vector3(0, 0.11, -0.12)                // laptop-local centre of the open screen (where he looks)
const PALM_EST = new THREE.Vector3(-0.01, 0.03, 0.055)             // left wrist → laptop mount (palm centre), root space

// ── facial expressions: offsets (mm) of the face bones in the bind pose's space (+X his left, +Y up, +Z forward) ──
type Expr = Record<string, [number, number, number]>
const EXPR: Record<'smile' | 'brows' | 'focus' | 'effort' | 'blink', Expr> = {
  smile: {   // corners up + back, cheeks lift and push the lower lids up (a real, "Duchenne" smile)
    LMouthCorner: [5.5, 5.5, -3.5], RMouthCorner: [-5.5, 5.5, -3.5], LCheek: [1.8, 3.6, 1.2], RCheek: [-1.8, 3.6, 1.2],
    LCaninus: [1, 1.5, 0], RCaninus: [-1, 1.5, 0], MUpperLip: [0, 0.8, 0], LEyeBlinkBottom: [0, 1.8, 0.3], REyeBlinkBottom: [0, 1.8, 0.3],
  },
  brows: {   // raised: interest, anticipation, "whoa"
    LInnerEyebrow: [0, 5, 0.5], RInnerEyebrow: [0, 5, 0.5], MMiddleEyebrow: [0, 3.5, 0.3], LOuterEyebrow: [0, 3.5, 0], ROuterEyebrow: [0, 3.5, 0],
    LEyeBlinkTop: [0, 1.5, 0.2], REyeBlinkTop: [0, 1.5, 0.2],
  },
  focus: {   // reading the screen: brows drawn in and down, a slight squint, lips relaxed and closed
    LInnerEyebrow: [-2, -2.6, 1], RInnerEyebrow: [2, -2.6, 1], MMiddleEyebrow: [0, -2.2, 0.6], LOuterEyebrow: [0, -0.8, 0], ROuterEyebrow: [0, -0.8, 0],
    LEyeBlinkTop: [0, -1.8, 0], REyeBlinkTop: [0, -1.8, 0], LEyeBlinkBottom: [0, 1.4, 0], REyeBlinkBottom: [0, 1.4, 0],
  },
  effort: {  // bracing on impact: squint, brows down, lips pressed
    LInnerEyebrow: [-2, -3.5, 1], RInnerEyebrow: [2, -3.5, 1], MMiddleEyebrow: [0, -3, 0.8], LOuterEyebrow: [0, -1.5, 0], ROuterEyebrow: [0, -1.5, 0],
    LEyeBlinkTop: [0, -5, 0.3], REyeBlinkTop: [0, -5, 0.3], LEyeBlinkBottom: [0, 2.5, 0], REyeBlinkBottom: [0, 2.5, 0],
    MUpperLip: [0, -1, 0], MBottomLip: [0, 1.5, 0], LMouthCorner: [-1.5, -1, 0], RMouthCorner: [1.5, -1, 0],
  },
  blink: { LEyeBlinkTop: [0, -12, 0.8], REyeBlinkTop: [0, -12, 0.8], LEyeBlinkBottom: [0, 1, 0], REyeBlinkBottom: [0, 1, 0] },
}
/** Scroll positions (%) where he blinks — deterministic, so scrubbing back and forth always looks the same. */
const BLINKS = [5, 13, 21, 29.5, 37, 44.5, 51, 58.5, 64, 67.6, 79.2, 82.6, 85.4, 93, 97.5]

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3()
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qd = new THREE.Quaternion()
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4()
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)

// ── bone helpers (world-space edits that keep the hierarchy consistent) ──────────────────────────────────────────
function setWorldQuat(bone: THREE.Object3D, q: THREE.Quaternion) {
  bone.parent!.getWorldQuaternion(qd).invert()
  bone.quaternion.copy(qd.multiply(q))
  bone.updateWorldMatrix(false, true)
}
function rotateWorld(bone: THREE.Object3D, axis: THREE.Vector3, angle: number) {
  if (Math.abs(angle) < 1e-5) return
  bone.getWorldQuaternion(qc)
  qa.setFromAxisAngle(axis, angle)
  setWorldQuat(bone, qa.multiply(qc))
}
/** A hand's frame measured in its own local space: f = toward the fingers, p = out of the palm. */
interface HandFrame { f: THREE.Vector3; p: THREE.Vector3 }
function frameQuat(fW: THREE.Vector3, pW: THREE.Vector3, fr: HandFrame, out: THREE.Quaternion) {
  const x1 = v1.copy(fW).normalize(), y1 = v2.copy(pW).addScaledVector(x1, -pW.dot(x1)).normalize(), z1 = v3.crossVectors(x1, y1)
  m1.makeBasis(x1, y1, z1)
  const x0 = fr.f, y0 = v4.copy(fr.p).addScaledVector(x0, -fr.p.dot(x0)).normalize(), z0 = new THREE.Vector3().crossVectors(x0, y0)
  m2.makeBasis(x0, y0, z0).transpose()
  return out.setFromRotationMatrix(m1.multiply(m2))
}
interface Finger { bones: THREE.Object3D[]; bind: THREE.Quaternion[]; axis: THREE.Vector3[] }

export async function loadRealisticCharacter(): Promise<CharacterRig> {
  const loader = new GLTFLoader()
  const [chr, anim] = await Promise.all([loader.loadAsync(REALISTIC_CHARACTER_URL), loader.loadAsync(REALISTIC_ANIMS_URL)])
  const model = chr.scene
  const root = new THREE.Group()
  root.add(model)
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isMesh) return
    m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true
    for (const mat of ([] as THREE.Material[]).concat(m.material)) { (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.85; makeRealistic(mat as THREE.MeshStandardMaterial, /head/.test(mat.name) ? 'head' : 'body') }
  })
  const bone = (n: string) => { const b = model.getObjectByName(n); if (!b) throw new Error(`bone ${n} missing`); return b }
  const side = (s: 'L' | 'R') => ({
    clav: bone(`Bip01_${s}_Clavicle`), up: bone(`Bip01_${s}_UpperArm`), fore: bone(`Bip01_${s}_Forearm`), hand: bone(`Bip01_${s}_Hand`),
    thigh: bone(`Bip01_${s}_Thigh`), calf: bone(`Bip01_${s}_Calf`), foot: bone(`Bip01_${s}_Foot`), toe: bone(`Bip01_${s}_Toe0`),
    fingers: [1, 2, 3, 4].map((f) => [bone(`Bip01_${s}_Finger${f}`), bone(`Bip01_${s}_Finger${f}1`), bone(`Bip01_${s}_Finger${f}2`)]),
    thumb: [bone(`Bip01_${s}_Finger0`), bone(`Bip01_${s}_Finger01`), bone(`Bip01_${s}_Finger02`)],
  })
  const L = side('L'), R = side('R')
  const spine = [bone('Bip01_Spine'), bone('Bip01_Spine1'), bone('Bip01_Spine2')]
  const neck = bone('Bip01_Neck'), head = bone('Bip01_Head'), pelvis = bone('Bip01_Pelvis')
  const eyes = [bone('Bip01_LEye'), bone('Bip01_REye')]

  // ── measurements in the bind pose (root at the origin, unrotated) ─────────────────────────────────────────────
  model.updateMatrixWorld(true)
  const wp = (o: THREE.Object3D, t = new THREE.Vector3()) => o.getWorldPosition(t)
  const PELVIS_REST = wp(pelvis).y
  const SOLE = { foot: wp(L.foot).y, toe: wp(L.toe).y }                 // bone heights above the floor when standing
  const footRest = { L: wp(L.foot), R: wp(R.foot) }                      // stance (root space)
  const footRel = { L: L.foot.getWorldQuaternion(new THREE.Quaternion()), R: R.foot.getWorldQuaternion(new THREE.Quaternion()) }
  const reach = (s: typeof L) => wp(s.up).distanceTo(wp(s.fore)) + wp(s.fore).distanceTo(wp(s.hand))
  const reachR = reach(R)
  const chestBind = wp(spine[2])

  function measureHand(s: typeof L, isRight: boolean): HandFrame {
    const h = wp(s.hand), f = wp(s.fingers[1][0]).sub(h).normalize()
    const across = wp(s.fingers[0][0]).sub(wp(s.fingers[3][0])).normalize()                     // index → pinky side
    const p = (isRight ? new THREE.Vector3().crossVectors(across, f) : new THREE.Vector3().crossVectors(f, across)).normalize()
    const inv = s.hand.getWorldQuaternion(new THREE.Quaternion()).invert()
    return { f: f.applyQuaternion(inv).normalize(), p: p.applyQuaternion(inv).normalize() }
  }
  const frameL = measureHand(L, false), frameR = measureHand(R, true)
  /** Curl axes: each finger bends toward the palm side, i.e. about (finger direction × palm normal), in each bone's frame. */
  function measureFingers(s: typeof L, isRight: boolean): { fingers: Finger[]; thumb: Finger } {
    const palmW = (isRight ? frameR : frameL).p.clone().applyQuaternion(s.hand.getWorldQuaternion(new THREE.Quaternion()))
    const mk = (bones: THREE.Object3D[]): Finger => {
      const dir = wp(bones[1]).sub(wp(bones[0])).normalize()
      const axisW = new THREE.Vector3().crossVectors(dir, palmW).normalize()
      return {
        bones, bind: bones.map((b) => b.quaternion.clone()),
        axis: bones.map((b) => axisW.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize()),
      }
    }
    return { fingers: s.fingers.map(mk), thumb: mk(s.thumb) }
  }
  const fingL = measureFingers(L, false), fingR = measureFingers(R, true)
  const curl = (h: { fingers: Finger[]; thumb: Finger }, per: number[], thumb: number, spread = 0) => {
    h.fingers.forEach((f, i) => f.bones.forEach((b, j) => {
      b.quaternion.copy(f.bind[j]).multiply(qa.setFromAxisAngle(f.axis[j], per[i] * (j === 0 ? 0.9 : 1)))
      if (j === 0 && spread) b.quaternion.multiply(qb.setFromAxisAngle(f.axis[j].clone().cross(X).normalize(), spread * (i - 1.5) * 0.12))
    }))
    h.thumb.bones.forEach((b, j) => b.quaternion.copy(h.thumb.bind[j]).multiply(qa.setFromAxisAngle(h.thumb.axis[j], thumb * (j === 0 ? 0.4 : 1))))
  }
  const eyeFwd = eyes.map((e) => Z.clone().applyQuaternion(e.getWorldQuaternion(new THREE.Quaternion()).invert()))
  const faceFwd = Z.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert())   // head-local "face forward"
  // every expression becomes per-bone offsets in the bone's PARENT space: they ride along with the head/jaw automatically
  const exprLocal = Object.fromEntries(Object.entries(EXPR).map(([k, e]) => [k, Object.entries(e).map(([n, d]) => {
    const b = bone(`Bip01_${n}`)
    const inv = b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()
    return { b, d: new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(0.001).applyQuaternion(inv) }
  })])) as Record<keyof typeof EXPR, { b: THREE.Object3D; d: THREE.Vector3 }[]>
  const headUp = Y.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert())     // head-local "up"
  // eyelids follow the gaze: 1 mm "down" for each lid, in its parent's space (L/R top, L/R bottom)
  const lidMM = (n: string) => { const b = bone(`Bip01_${n}`); return { b, d: new THREE.Vector3(0, -0.001, 0).applyQuaternion(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()) } }
  const lids = [{ top: lidMM('LEyeBlinkTop'), bot: lidMM('LEyeBlinkBottom') }, { top: lidMM('REyeBlinkTop'), bot: lidMM('REyeBlinkBottom') }]
  const jaw = bone('Bip01_MJaw')
  const jawAxis = X.clone().applyQuaternion(jaw.getWorldQuaternion(new THREE.Quaternion()).invert())    // opens about his left axis

  // ── mocap base pose ─────────────────────────────────────────────────────────────────────────────────────────────
  const mixer = new THREE.AnimationMixer(model)
  const clip = (n: string) => { const c = anim.animations.find((a) => a.name === n); if (!c) throw new Error(`clip ${n} missing`); return c }
  // upper-body-only crouch for the landing (the legs are planted by IK and the pelvis height comes from the timeline)
  const crouchUpper = clip('crouch').clone()
  crouchUpper.tracks = crouchUpper.tracks.filter((t) => !/^(Bip01\.|Bip01_Pelvis|Bip01_[LR]_(Thigh|Calf|Foot|Toe0)|Bip01_Footsteps)/.test(t.name))
  const act = (c: THREE.AnimationClip) => { const a = mixer.clipAction(c); a.play(); a.paused = true; a.setEffectiveWeight(0); return a }
  const A = { neutral: act(clip('neutral')), idle: act(clip('idle')), crouch: act(crouchUpper) }
  const D = { neutral: A.neutral.getClip().duration, idle: A.idle.getClip().duration, crouch: A.crouch.getClip().duration }
  // Every frame starts from the bind pose: the clips don't key every bone (e.g. 59 of 80 rotations), and the IK /
  // procedural layers rotate bones relative to their current pose, so un-keyed bones would otherwise accumulate.
  const allBones: THREE.Object3D[] = []
  model.traverse((o) => { if ((o as THREE.Bone).isBone) allBones.push(o) })
  const bindPose = allBones.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }))
  const resetPose = () => allBones.forEach((b, i) => { b.position.copy(bindPose[i].p); b.quaternion.copy(bindPose[i].q); b.scale.copy(bindPose[i].s) })
  const applyBase = (p: number) => {
    resetPose()
    const wCrouch = smooth(76.1, 77.0, p) * (1 - smooth(78.6, 80.8, p)) * 0.42
    const live = LIFE.on, wIdle = smooth(79.5, 82, p) * (1 - wCrouch) * (live ? 0.35 : 1)      // live: mostly the long clip, which shifts and settles
    const wNeutral = Math.max(0, 1 - wIdle - wCrouch)
    A.neutral.time = (3.2 + (live ? LIFE.t : 0)) % D.neutral; A.neutral.setEffectiveWeight(wNeutral)
    A.idle.time = live ? LIFE.t % D.idle : (((p - 70) * 0.55) % D.idle + D.idle) % D.idle; A.idle.setEffectiveWeight(wIdle)
    A.crouch.time = 2.2; A.crouch.setEffectiveWeight(wCrouch)
    mixer.update(0)
  }

  // ── grip measurements in the hang pose ──────────────────────────────────────────────────────────────────────────
  applyBase(30); model.updateMatrixWorld(true)
  const GRIP = wp(R.up).addScaledVector(GRIP_DIR, reachR * 0.985)
  const gripF = new THREE.Vector3(0, 0, 1), gripP = new THREE.Vector3(1, 0, 0.15).normalize()   // fingers forward, palm in toward the rope
  const GRIP_CURL = [1.02, 1.0, 0.82, 0.5]
  const hollowOf = (t: THREE.Vector3) => {
    t.set(0, 0, 0); let n = 0
    for (const f of R.fingers) for (const b of f) { t.add(wp(b, v1)); n++ }
    t.add(wp(R.fingers[1][0], v1)).add(wp(R.hand, v2)); n += 2
    return t.multiplyScalar(1 / n)
  }
  setWorldQuat(R.hand, frameQuat(gripF, gripP, frameR, qb))
  curl(fingR, GRIP_CURL, -0.9)
  model.updateMatrixWorld(true)
  const HOLLOW = hollowOf(new THREE.Vector3()).sub(wp(R.hand))
  const ROPE_PT = GRIP.clone().add(HOLLOW)
  mixer.stopAllAction(); Object.values(A).forEach((a) => { a.play(); a.paused = true })

  /** The rope is a fixed vertical line placed so the opening frame matches the authored start position. */
  const ROPE = new THREE.Vector2()
  const rotY = (x: number, z: number, yaw: number, out: THREE.Vector2) => out.set(x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw))
  const tmp2 = new THREE.Vector2(), CHAR0 = new THREE.Vector2(0.22, 0.22)
  rotY(ROPE_PT.x, ROPE_PT.z, -0.5, tmp2); ROPE.set(CHAR0.x + tmp2.x, CHAR0.y + tmp2.y)
  const anchored = (yaw: number, out: THREE.Vector2) => { rotY(ROPE_PT.x, ROPE_PT.z, yaw, out); return out.set(ROPE.x - out.x, ROPE.y - out.y) }
  const anc = new THREE.Vector2(), anc2 = new THREE.Vector2()

  const mount = new THREE.Group(); root.add(mount)
  let laptopNode: THREE.Object3D | null = null
  const chestDelta = new THREE.Vector3(), holdLocal = new THREE.Vector3(), tgt = new THREE.Vector3(), pole = new THREE.Vector3()
  const left = new THREE.Vector3(), rootX = new THREE.Vector3(), rootZ = new THREE.Vector3(), lockL = new THREE.Vector3(), lockR = new THREE.Vector3()

  /** Hand to a world orientation, with half of the wrist twist carried by the forearm (no pinched "candy-wrapper" wrist). */
  function orientHand(s: typeof L, fr: HandFrame, fW: THREE.Vector3, pW: THREE.Vector3, w: number) {
    if (w < 0.002) return
    orientHandQ(s, frameQuat(fW, pW, fr, new THREE.Quaternion()), w)
  }
  function orientHandQ(s: typeof L, want: THREE.Quaternion, w: number) {
    if (w < 0.002) return
    s.hand.getWorldQuaternion(qc)
    const target = qc.clone().slerp(want, w)
    const axis = wp(s.hand, v1).sub(wp(s.fore, v2)).normalize()
    const delta = target.clone().multiply(qc.clone().invert())
    const ang = 2 * Math.atan2(v3.set(delta.x, delta.y, delta.z).dot(axis), delta.w)
    rotateWorld(s.fore, axis, ang * 0.5)
    setWorldQuat(s.hand, target)
  }
  /** A natural grip: the palm faces `palmW` and the fingers continue the line of the forearm, so the wrist stays near
   *  neutral instead of bending/rolling to a fixed angle (real hands let the arm do the turning). */
  const fa = new THREE.Vector3(), headQInv = new THREE.Quaternion()
  function alongForearm(s: typeof L, fr: HandFrame, palmW: THREE.Vector3, out: THREE.Quaternion, fingerTilt = 0, level = 0) {
    fa.copy(wp(s.hand, v1)).sub(wp(s.fore, v2)).normalize()
    fa.y *= 1 - level                                                     // level: fingers stay near horizontal (a hand on an edge)
    fa.addScaledVector(palmW, -fa.dot(palmW))
    if (fa.lengthSq() < 1e-4) fa.set(0, 0, 1).applyQuaternion(root.quaternion)
    fa.normalize().addScaledVector(palmW, fingerTilt).normalize()             // + toward the palm side = fingers start to wrap
    return frameQuat(fa, palmW, fr, out)
  }
  /** Turn the neck (45 %) then the head (the rest) so the face points at `target`, at most ~65°. */
  const eyeMid = new THREE.Vector3(), want = new THREE.Vector3(), fwd = new THREE.Vector3(), axis = new THREE.Vector3()
  function lookAt(target: THREE.Vector3, w: number) {
    for (const [b, share] of [[neck, 0.45], [head, 1]] as const) {
      head.getWorldQuaternion(qb)
      fwd.copy(faceFwd).applyQuaternion(qb)
      eyeMid.copy(wp(eyes[0], v1)).add(wp(eyes[1], v2)).multiplyScalar(0.5)
      want.copy(target).sub(eyeMid).normalize()
      const ang = Math.acos(Math.max(-1, Math.min(1, fwd.dot(want))))
      if (ang < 1e-4) continue
      axis.crossVectors(fwd, want).normalize()
      rotateWorld(b, axis, Math.min(ang, 1.15) * share * w)
    }
  }
  function applyFace(wt: Record<keyof typeof EXPR, number>, jawOpen: number) {
    for (const k of Object.keys(exprLocal) as (keyof typeof EXPR)[]) {
      const w = wt[k]; if (w < 0.001) continue
      for (const { b, d } of exprLocal[k]) b.position.addScaledVector(d, w)
    }
    if (jawOpen > 0.001) jaw.quaternion.multiply(qa.setFromAxisAngle(jawAxis, jawOpen))
  }
  const viewer = new THREE.Vector3(0, 1.6, 6)
  const lookT = new THREE.Vector3(), lookA = new THREE.Vector3(), sway = new THREE.Vector2()
  const g1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion()
  const legIK = (s: typeof L, target: THREE.Vector3, w: number, kneeOut: number) => {
    wp(s.thigh, v1)
    pole.set(kneeOut, -0.1, 1).applyQuaternion(root.quaternion).add(v1)
    solveTwoBone(s.thigh, s.calf, s.foot, target, pole, w)
  }

  return {
    root,
    laptopMount: mount,
    ropeXZ: ROPE,
    setViewer(p: THREE.Vector3) { viewer.copy(p) },
    update(s: SceneState) {
      const p = s.progress * 100
      applyBase(p)
      laptopNode ??= mount.children[0] ?? null

      // ── root: hanging from the rope → ballistic flight → planted landing ──
      // While he hangs, the man + rope form a long pendulum: a slow sway, and a slow twist around the rope.
      const lock = s.footLock, hold = s.ropeHold
      if (LIFE.on) sway.copy(LIFE.handRope).multiplyScalar(lock); else sway.set(0.03 * Math.sin(p * 0.23 + 0.6), 0.022 * Math.sin(p * 0.19 + 1.7)).multiplyScalar(hold)
      const yaw = s.bodyYaw + 0.07 * Math.sin(p * 0.41) * hold
      anchored(yaw, anc).add(sway)
      anchored(FLIGHT_YAW, anc2).add(tmp2.set(s.charX - CHAR0.x, s.charZ - CHAR0.y))
      anc.lerp(anc2, 1 - lock)
      const plant = smooth(75.9, 76.35, p)                               // feet on the floor
      const give = LIFE.bob * Math.max(hold, plant)
      root.position.set(anc.x + LIFE.body.x + LIFE.shift.x * plant, s.charY - PELVIS_REST + give, anc.y + LIFE.body.y + LIFE.shift.y * plant)
      root.rotation.set(0, yaw, 0)
      root.updateMatrixWorld(true)
      rootX.set(1, 0, 0).applyQuaternion(root.quaternion)             // his left: pitch axis
      rootZ.set(0, 0, 1).applyQuaternion(root.quaternion)

      // ── face: feeling changes with the story ──
      const hang = 1 - smooth(66.5, 69, p)
      const ready = smooth(66.4, 68.2, p) * (1 - smooth(69.6, 70.6, p))        // decides to jump
      const flight = smooth(69.8, 71, p) * (1 - smooth(75.6, 76.4, p))         // the thrill of the jump
      const impact = smooth(76.15, 76.5, p) * (1 - smooth(77.6, 79.2, p))      // bracing on landing
      const relief = smooth(78.6, 80.6, p) * (1 - smooth(85.4, 87, p))
      const show = smooth(88.6, 91, p)                                         // presenting to you
      let blink = 0
      if (LIFE.on) blink = LIFE.blink; else for (const c of BLINKS) blink = Math.max(blink, 1 - Math.abs(p - c) / 0.32)
      applyFace({
        focus: 0.9 * hang,
        smile: 0.22 * hang + 0.95 * flight + 0.6 * relief + 1 * show,
        brows: 0.8 * ready + 0.9 * flight + 0.35 * show,
        effort: impact,
        blink: Math.max(0, blink) * (1 - flight),
      }, 0.05 * ready + 0.15 * flight + 0.035 * show)

      // ── spine: lean on landing ──
      // breathing lifts the chest and shoulders; the spine leans against the swing and over the standing leg
      const lean = -LIFE.body.x * 0.9 + LIFE.shift.x * 0.9
      spine.forEach((b, i) => { rotateWorld(b, rootX, s.torsoPitch / 3 - LIFE.breath * 0.006 * i + LIFE.body.y * 0.35 - give * 0.5); rotateWorld(b, rootZ, lean / 3) })
      rotateWorld(L.clav, rootZ, LIFE.breath * 0.013); rotateWorld(R.clav, rootZ, -LIFE.breath * 0.013)
      model.updateMatrixWorld(true)
      root.worldToLocal(wp(spine[2], chestDelta)).sub(chestBind)
      holdLocal.copy(HOLD).lerp(MANIP, smooth(85.2, 86.6, p)).lerp(PRESENT, smooth(89.4, 93.6, p)).add(chestDelta)

      // ── head: the laptop screen while sliding down, the landing spot in the air, the laptop again, then you.
      // Done BEFORE the arms: in a Biped the shoulders hang off the neck, so turning the neck afterwards would drag the
      // hands off the laptop. The screen position is predicted from where the left hand is about to hold it.
      const lookLand = smooth(66.8, 69, p) * (1 - smooth(76.35, 77.1, p)), lookViewer = smooth(89.2, 90.8, p)
      lookT.copy(SCREEN_PT).add(laptopNode ? laptopNode.position : v1.set(0, 0, 0.03)).applyAxisAngle(Y, s.laptopYaw).add(holdLocal).add(PALM_EST)
      root.localToWorld(lookT).lerp(lookA.set(LAND_X, 0.75, LAND_Z + 1.3), lookLand).lerp(viewer, lookViewer)
      model.updateMatrixWorld(true)
      lookAt(lookT, 1)
      const nod = smooth(76.2, 76.7, p) * (1 - smooth(76.9, 78.2, p))        // the head carries on down as the knees absorb
      rotateWorld(neck, rootX, 0.1 * nod); rotateWorld(head, rootX, 0.16 * nod)
      model.updateMatrixWorld(true)

      // ── left arm: carries the laptop, palm up; the hold follows the chest so it stays with the body ──
      root.localToWorld(tgt.copy(holdLocal))
      const elbows = smooth(84, 86, p)                                       // carrying it out in front: elbows drop, forearms come up from below
      pole.set(0.6 - 0.35 * elbows, -0.6 - 0.6 * elbows, -0.3 + 0.15 * elbows).applyQuaternion(root.quaternion).add(wp(L.up, v1))
      solveTwoBone(L.up, L.fore, L.hand, tgt, pole, 1)
      model.updateMatrixWorld(true)
      orientHandQ(L, alongForearm(L, frameL, v3.copy(Y), new THREE.Quaternion()), 1)   // palm up, fingers along the forearm (a waiter's hold)
      curl(fingL, [-0.14, -0.12, -0.1, -0.08], -0.6)      // flat under the base (any curl would push the tips up through it)
      model.updateMatrixWorld(true)
      // laptop sits on the palm: centre of the palm, a skin's thickness above it
      wp(L.hand, v1).lerp(wp(L.fingers[1][0], v2), 0.62).addScaledVector(Y, 0.026)
      root.worldToLocal(mount.position.copy(v1))
      mount.rotation.set(LIFE.tray.x, 0, LIFE.tray.y)                       // it rests on a palm, not on a table
      mount.updateMatrixWorld(true)
      if (laptopNode) laptopNode.updateMatrixWorld(true)

      // ── right arm ──
      const fly = 1 - smooth(76.6, 79, p)
      if (hold > 0.002 || fly > 0.002) {                                  // rope grip → balance arm through the jump
        lookA.copy(BAL_UP).lerp(BAL_FALL, smooth(71.6, 74, p)).lerp(BAL_LAND, smooth(75, 76.3, p))
        root.localToWorld(tgt.copy(GRIP).lerp(lookA, 1 - hold))
        tgt.x -= LIFE.body.x * hold; tgt.z -= LIFE.body.y * hold; tgt.y -= give * hold      // the body swings and gives; the grip stays put on the rope
        pole.set(-0.7, hold > 0.5 ? 0.1 : -0.5, -0.3).applyQuaternion(root.quaternion).add(wp(R.up, v1))
        solveTwoBone(R.up, R.fore, R.hand, tgt, pole, Math.max(hold, fly))
        if (hold > 0.002) {
          rotateWorld(R.clav, v3.set(0, 0, 1).applyQuaternion(root.quaternion), -0.32 * hold)   // shoulder lifts with the arm overhead
          solveTwoBone(R.up, R.fore, R.hand, tgt, pole, hold)
          orientHand(R, frameR, v1.copy(gripF).applyQuaternion(root.quaternion), v2.copy(gripP).applyQuaternion(root.quaternion), hold)
          curl(fingR, GRIP_CURL.map((c) => c * hold), -0.9 * hold)
        }
      }
      // Reading, once he stands: his right hand rests over the keyboard and taps now and then.
      const type = smooth(80.4, 82.2, p) * (1 - smooth(86, 86.3, p))     // …then goes straight on to take the edge
      if (type > 0.002 && laptopNode) {
        laptopNode.getWorldQuaternion(q2)
        const tt = LIFE.on ? LIFE.t : p * 1.3, busy = smooth(-0.1, 0.5, Math.sin(tt * 0.9) + 0.4 * Math.sin(tt * 2.3))      // bursts, with pauses to read
        const tap = (k: number) => busy * Math.pow(Math.max(0, Math.sin(tt * 15 + k * 2.1 + Math.sin(tt * 3 + k) * 2)), 3)
        laptopNode.localToWorld(tgt.set(TYPE_AT.x + 0.012 * Math.sin(tt * 1.7) * busy, TYPE_AT.y + 0.004 * tap(1), TYPE_AT.z))
        tgt.y += 0.1 * Math.sin(Math.PI * smooth(80.4, 82.2, p)) * (p < 82.2 ? 1 : 0)      // comes over the edge, not through it
        pole.set(-0.8, -0.7, -0.35).applyQuaternion(root.quaternion).add(wp(R.up, v1))
        solveTwoBone(R.up, R.fore, R.hand, tgt, pole, type)
        model.updateMatrixWorld(true)
        const fW = new THREE.Vector3(-0.25, -0.12, -1).applyQuaternion(q2), pW = new THREE.Vector3(0, -1, 0.1).applyQuaternion(q2)
        orientHandQ(R, frameQuat(fW, pW, frameR, q1), type)
        curl(fingR, [0.34 + 0.16 * tap(0), 0.36 + 0.14 * tap(1), 0.38 + 0.12 * tap(2), 0.4].map((c) => c * type), 0.12 * type)
        model.updateMatrixWorld(true)
      }

      // Turning the laptop round (see GRIPS): take the right edge, push a quarter turn, re-grip the corner that has come
      // round, push the second quarter, slide to the side edge and present. The left palm stays under it the whole time.
      const take = smooth(84.8, 86.0, p), r1 = smooth(87.6, 88.3, p), r2 = smooth(89.6, 90.4, p)
      if (take > 0.002 && laptopNode) {
        laptopNode.getWorldQuaternion(qa)
        const A = r1 < 1 ? GRIPS.G1 : GRIPS.GF, B = r1 < 1 ? GRIPS.GF : GRIPS.G2, t = r1 < 1 ? r1 : r2
        g1.copy(A.p).lerp(B.p, t)
        laptopNode.localToWorld(tgt.copy(g1))
        const arc = Math.sin(Math.PI * t)                                   // lift the hand over the edge between grips
        tgt.addScaledVector(Y, (r1 < 1 ? 0.045 : -0.05) * arc)
        const inA = v3.copy(A.n).normalize().applyQuaternion(qa), inB = v4.copy(B.n).normalize().applyQuaternion(qa)
        const palmIn = new THREE.Vector3().copy(inA).lerp(inB, t).normalize()
        tgt.addScaledVector(palmIn, -0.035)                                  // the wrist sits just outside the edge it holds
        pole.set(-0.8 + 0.62 * r2, -0.6 - 0.6 * r2, -0.2 + 0.1 * r2).applyQuaternion(root.quaternion).add(wp(R.up, v1))
        solveTwoBone(R.up, R.fore, R.hand, tgt, pole, take)
        model.updateMatrixWorld(true)
        orientHandQ(R, alongForearm(R, frameR, palmIn, q1, 0.25 * (1 - r2), 0.75 * (1 - r2)), take)    // wrist neutral: the arm turns with the laptop, the hand doesn't roll
        const open = 1 - 0.85 * arc
        curl(fingR, [0.55, 0.6, 0.65, 0.7].map((c) => (c + (0.02 - c) * r2) * take * open), (0.2 - 0.55 * r2) * take * open)
      }

      // ── legs: foot lock on the rope → tuck in the air → planted on the floor ──
      if (lock > 0.002) {
        const ly = (hold > 0.5 ? s.charY : HANG_BOTTOM_Y) - LOCK_DROP
        left.set(1, 0, 0).applyAxisAngle(Y, hold > 0.5 ? yaw : FLIGHT_YAW)
        if (LIFE.on) sway.copy(LIFE.footRope).multiplyScalar(lock)
        lockR.set(ROPE.x + sway.x, ly + 0.07, ROPE.y + sway.y).addScaledVector(left, -ANKLE_GAP)
        lockL.set(ROPE.x + sway.x, ly, ROPE.y + sway.y).addScaledVector(left, ANKLE_GAP)
        legIK(L, lockL, lock, 0.15); legIK(R, lockR, lock, -0.15)
        for (const sd of [L, R]) rotateWorld(sd.foot, rootX, 0.55 * lock)   // toes pointed, clamping the rope
      }
      const air = (1 - lock) * (1 - plant)
      if (air > 0.002) {                                                 // flight: hips/knees from the timeline
        for (const [sd, hip, knee] of [[L, s.lHip, s.lKnee], [R, s.rHip, s.rKnee]] as const) {
          rotateWorld(sd.thigh, rootX, -hip * air)
          rotateWorld(sd.calf, rootX, knee * air)
          rotateWorld(sd.foot, rootX, 0.35 * air)
        }
      }
      if (plant > 0.001) {                                               // planted on the landing spot (a fixed place: any scroll speed)
        const fyaw = s.bodyYaw * 0.35 + FLIGHT_YAW * 0.65
        for (const [sd, rest, rel, out] of [[L, footRest.L, footRel.L, 0.12], [R, footRest.R, footRel.R, -0.12]] as const) {
          rotY(rest.x, rest.z + 0.03, fyaw, tmp2)
          tgt.set(LAND_X + tmp2.x, SOLE.foot, LAND_Z + tmp2.y)
          legIK(sd, tgt, plant, out)
          qa.setFromAxisAngle(Y, fyaw).multiply(rel)
          sd.foot.getWorldQuaternion(qb); setWorldQuat(sd.foot, qb.slerp(qa, plant))
        }
      }
      model.updateMatrixWorld(true)
      if (plant < 1) {                                                   // in the air the soles never dip below the floor
        const low = Math.min(wp(L.foot).y - SOLE.foot, wp(R.foot).y - SOLE.foot, wp(L.toe).y - SOLE.toe, wp(R.toe).y - SOLE.toe)
        if (low < 0) { root.position.y -= low * (1 - plant); root.updateMatrixWorld(true) }
      }

      // ── eyes: exactly on what he looks at (the head turned earlier, before the arms) ──
      // While he reads (descending, and again after landing) the eyes move like reading: quick jumps (saccades) across a
      // line of the screen, a return sweep, the next line down. At you, they make small natural darts. In real time, or from the scroll position in the rig viewer.
      const reading = (1 - smooth(65.5, 67, p)) + smooth(77.4, 78.4, p) * (1 - smooth(84.6, 85.4, p))
      const tl = LIFE.on ? LIFE.t / 1.7 : p / 1.1, line = Math.floor(tl), u = tl - line
      const fix = Math.min(4, Math.floor(u / 0.19)), inFix = (u - fix * 0.19) / 0.19
      const xPrev = -0.07 + Math.max(0, fix - 1) * 0.035, xNow = -0.07 + fix * 0.035   // line start: already there after the return sweep
      const sx = u > 0.95 ? 0.07 + (u - 0.95) / 0.05 * -0.14 : xPrev + (xNow - xPrev) * smooth(0, 0.22, inFix)
      const sy = 0.05 - (line % 6) * 0.018
      if (laptopNode) laptopNode.localToWorld(lookT.copy(SCREEN_PT).add(v1.set(sx * reading, sy * 0.974 * reading, -sy * 0.228 * reading)))
      else lookT.copy(root.position).add(v1.set(0, 1.2, 0.4))
      lookT.lerp(lookA.set(LAND_X, 0.75, LAND_Z + 1.3), lookLand)
      const dart = Math.floor(LIFE.on ? LIFE.t / 0.85 : p / 0.75)                                       // small darts while he looks at you
      lookA.copy(viewer).add(v1.set(Math.sin(dart * 12.9898) * 0.035, Math.sin(dart * 78.233) * 0.025, 0))
      lookT.lerp(lookA, lookViewer)
      model.updateMatrixWorld(true)
      head.getWorldQuaternion(headQInv).invert()
      eyes.forEach((e, i) => {
        e.getWorldQuaternion(qc)
        const f = v1.copy(eyeFwd[i]).applyQuaternion(qc)
        const w2 = v2.copy(lookT).sub(wp(e, v4)).normalize()
        qa.setFromUnitVectors(f, w2)
        const ang = 2 * Math.acos(Math.min(1, Math.abs(qa.w)))
        if (ang > 0.45) qa.slerp(qb.identity(), 1 - 0.45 / ang)          // eyes rotate ±25° at most
        setWorldQuat(e, qa.multiply(qc))
        // eyelids follow the vertical gaze: looking down, the upper lid comes down with it (and a little the lower)
        const pitch = Math.asin(Math.max(-1, Math.min(1, w2.applyQuaternion(headQInv).dot(headUp))))
        const down = Math.max(0, -pitch), up = Math.max(0, pitch)
        lids[i].top.b.position.addScaledVector(lids[i].top.d, Math.min(5.5, down * 11) - Math.min(0.6, up * 2))
        lids[i].bot.b.position.addScaledVector(lids[i].bot.d, Math.min(1.8, down * 3.5))
      })
      root.updateMatrixWorld(true)
    },
    getRopeHandWorld(t) { model.updateMatrixWorld(true); return hollowOf(t) },
    dispose() {
      mixer.stopAllAction(); mixer.uncacheRoot(model)
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        for (const x of ([] as THREE.Material[]).concat(m.material ?? [])) { for (const k of Object.values(x)) if ((k as THREE.Texture)?.isTexture) (k as THREE.Texture).dispose(); x.dispose() }
      })
    },
  }
}
