import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { CharacterRig } from './CharacterRig'
import type { SceneState } from '../animation/sceneState'
import { CharacterAnimationController } from './CharacterAnimationController'
import { solveTwoBone, curlFinger } from './CharacterIK'
import { HandAttachment } from './CharacterAttachment'

const BASE = import.meta.env.BASE_URL
export const CHARACTER_URL = `${BASE}models/character/character.glb`
export const ANIMATIONS_URL = `${BASE}models/animations/animations.glb`

const PELVIS_REST = 0.949            // pelvis height in the bind pose
const SOLE = { foot: 0.116, ball: 0.045 } // bone height above the sole bottom in the bind pose

// Targets in character-root space (metres): where the laptop hand is held
const HOLD = new THREE.Vector3(0.26, 1.12, 0.26)
const PRESENT = new THREE.Vector3(0.16, 1.2, 0.42)
// Hand bone convention (verified on the bind pose): local +Y runs along the fingers, finger curl = rotation about local +X.
// Left hand palm normal = local +X, right hand palm normal = local -X.
const basis = (x: [number, number, number], y: [number, number, number], z: [number, number, number]) =>
  new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)))
// left: fingers forward, palm up (laptop rests on it) — expressed in character-root space
const Q_PALM_UP = basis([0, 1, 0], [0, 0, 1], [1, 0, 0])
// right: gripping a VERTICAL rope — knuckle line (local Z) runs up the rope, palm (-X) faces inward, fingers (Y) point forward and wrap around it
const Q_GRIP = basis([-1, 0, 0], [0, 0, 1], [0, 1, 0])
const FINGER_AXIS = new THREE.Vector3(1, 0, 0)

// ── Rope hang (character-root space: +X = character's left, +Z = forward)
// Dead hang from a straight right arm: the hand sits above and slightly OUTSIDE the right shoulder, so the vertical rope
// runs past the right side of the body instead of through it. The feet clamp the rope below (foot lock), which is what
// lets a climber hang one-handed and slide down in control.
const GRIP_DIR = new THREE.Vector3(-0.27, 1, 0.1).normalize()
/** Right-hand target after letting go (root space): out to the side and a little down, elbow soft, for balance in the air. */
const BALANCE = new THREE.Vector3(-0.5, 1.2, 0.38)
const smooth01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const LOCK_DROP = 0.58            // foot-lock height below the pelvis while hanging (knees bent, feet forward on the rope)
const ANKLE_GAP = 0.05            // ankles either side of the rope
/** Pelvis height at the end of the descent (timeline holds charY here until the push-off). */
export const HANG_BOTTOM_Y = 2.4
/** Body yaw from the push-off until landing: no torque in the air, so it doesn't turn. Must match the timeline. */
export const FLIGHT_YAW = -0.3

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion()

/** Realistic rigged character (CC0 Quaternius base + procedurally fitted clothing) behind the CharacterRig contract. */
export async function loadGLBCharacter(): Promise<CharacterRig> {
  const loader = new GLTFLoader()
  const [chr, anim] = await Promise.all([loader.loadAsync(CHARACTER_URL), loader.loadAsync(ANIMATIONS_URL)])
  const model = chr.scene
  const root = new THREE.Group()
  root.add(model)
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (m.isSkinnedMesh) { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false }
    else if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = true; o.frustumCulled = false }
  })
  const bone = (n: string) => { const b = model.getObjectByName(n); if (!b) throw new Error(`bone ${n} missing`); return b }
  const B = {
    uR: bone('upperarm_r'), lR: bone('lowerarm_r'), hR: bone('hand_r'),
    uL: bone('upperarm_l'), lL: bone('lowerarm_l'), hL: bone('hand_l'),
    midL: bone('middle_01_l'), midR: bone('middle_01_r'),
    footL: bone('foot_l'), footR: bone('foot_r'), ballL: bone('ball_l'), ballR: bone('ball_r'),
    thL: bone('thigh_l'), caL: bone('calf_l'), thR: bone('thigh_r'), caR: bone('calf_r'),
    chest: bone('spine_03'),
  }
  const fingers = (side: 'l' | 'r') => ['index', 'middle', 'ring', 'pinky'].map((f) => [1, 2, 3].map((i) => model.getObjectByName(`${f}_0${i}_${side}`)))
  const fingersR = fingers('r')
  const fingersL = fingers('l')
  const thumbL = [1, 2, 3].map((i) => model.getObjectByName(`thumb_0${i}_l`))
  const thumbR = [1, 2, 3].map((i) => model.getObjectByName(`thumb_0${i}_r`))
  // Finger poses are set ABSOLUTELY from the bind pose every frame. Curling on top of the clip pose compounded with
  // whatever the clip did (the open palm under the laptop closed into a fist in the idle clip).
  const handBones = [...fingersR.flat(), ...fingersL.flat(), ...thumbL, ...thumbR].filter(Boolean) as THREE.Object3D[]
  const bind = new Map(handBones.map((b) => [b, b.quaternion.clone()]))
  const resetHands = () => { for (const [b, q] of bind) b.quaternion.copy(q) }

  const ctrl = new CharacterAnimationController(model, anim.animations)
  const mount = new THREE.Group()
  const holdLocal = new THREE.Vector3()
  const attach = new HandAttachment(root, B.hL, B.midL, mount)

  // arm reach for the overhead grip, and the chest in the bind pose (the laptop hold follows the chest from there)
  model.updateMatrixWorld(true)
  const reachR = B.uR.getWorldPosition(v1).distanceTo(B.lR.getWorldPosition(v2)) + B.lR.getWorldPosition(v2).distanceTo(B.hR.getWorldPosition(v3))
  const chestBind = root.worldToLocal(B.chest.getWorldPosition(new THREE.Vector3()))
  const chestDelta = new THREE.Vector3()

  // Grip point in root space for the (fixed) hang pose: right shoulder + straight arm along GRIP_DIR.
  ctrl.apply(30, { progress: 0.3 } as SceneState)
  model.updateMatrixWorld(true)
  const GRIP = root.worldToLocal(B.uR.getWorldPosition(new THREE.Vector3())).addScaledVector(GRIP_DIR, reachR * 0.985)
  // The rope runs through the HOLLOW of the fist, not through the wrist bone the IK drives. With the grip orientation
  // locked to the root and a fixed finger curl, wrist→hollow is a constant root-space vector: measure it once here.
  const GRIP_CURL = 0.98
  const FINGER_K = [1, 1, 0.86, 0.5]   // index, middle, ring, pinky: shorter fingers need less curl to wrap the same rope
  const curlGrip = (w: number) => { fingersR.forEach((f, i) => curlFinger(f, GRIP_CURL * FINGER_K[i] * w, FINGER_AXIS)); curlFinger(thumbR, 0.55 * w, FINGER_AXIS) }
  const hollowOf = (t: THREE.Vector3) => {
    t.set(0, 0, 0); let n = 0
    const add = (o: THREE.Object3D | null | undefined) => { if (o) { o.getWorldPosition(v1); t.add(v1); n++ } }
    add(B.hR); add(B.midR)
    for (const f of fingersR) for (const j of f) add(j)
    for (const j of thumbR.slice(1)) add(j)
    return t.multiplyScalar(1 / n)
  }
  {
    root.getWorldQuaternion(qa); qb.copy(qa).multiply(Q_GRIP)
    B.hR.parent!.getWorldQuaternion(qa).invert(); B.hR.quaternion.copy(qa.multiply(qb))
    resetHands(); curlGrip(1)
    model.updateMatrixWorld(true)
  }
  const HOLLOW = root.worldToLocal(hollowOf(new THREE.Vector3())).sub(root.worldToLocal(B.hR.getWorldPosition(new THREE.Vector3())))
  resetHands()
  /** Root-space point on the rope (centre of the fist) while hanging. */
  const ROPE_PT = GRIP.clone().add(HOLLOW)
  /** The rope is a fixed vertical line in the world, placed so the opening frame matches the authored start position. */
  const ROPE = new THREE.Vector2()
  const rotY = (x: number, z: number, yaw: number, out: THREE.Vector2) => out.set(x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw))
  const tmp2 = new THREE.Vector2(), CHAR0 = new THREE.Vector2(0.22, 0.22)
  rotY(ROPE_PT.x, ROPE_PT.z, -0.5, tmp2); ROPE.set(CHAR0.x + tmp2.x, CHAR0.y + tmp2.y)
  /** Root XZ that puts the grip on the rope for a given yaw (the body turns AROUND the rope, it doesn't slide past it). */
  const anchored = (yaw: number, out: THREE.Vector2) => { rotY(ROPE_PT.x, ROPE_PT.z, yaw, out); return out.set(ROPE.x - out.x, ROPE.y - out.y) }
  const anc = new THREE.Vector2(), anc2 = new THREE.Vector2()
  const lockL = new THREE.Vector3(), lockR = new THREE.Vector3(), left = new THREE.Vector3()

  const lowestSole = () => {
    let low = Infinity
    for (const [b, d] of [[B.footL, SOLE.foot], [B.footR, SOLE.foot], [B.ballL, SOLE.ball], [B.ballR, SOLE.ball]] as const)
      low = Math.min(low, b.getWorldPosition(v1).y - d)
    return low
  }

  return {
    root,
    laptopMount: mount,
    update(s: SceneState) {
      const p = s.progress * 100
      ctrl.apply(p, s)
      resetHands()

      // Horizontal placement. Hanging: the body hangs from the rope (feet locked on it, `footLock` = 1).
      // After the push-off it flies on the timeline's straight-line path (constant horizontal speed) from where it left the rope.
      const lock = s.footLock
      anchored(s.bodyYaw, anc)
      anchored(FLIGHT_YAW, anc2).add(tmp2.set(s.charX - CHAR0.x, s.charZ - CHAR0.y))
      anc.lerp(anc2, 1 - lock)
      root.position.set(anc.x, s.charY - PELVIS_REST, anc.y)
      root.rotation.y = s.bodyYaw
      root.updateMatrixWorld(true)
      const low = lowestSole()                         // feet never sink below / float above the floor when landing
      if (low < 0) { root.position.y -= low; root.updateMatrixWorld(true) }

      // right arm: straight-arm dead hang on the rope (IK). On release it doesn't snap to the clip: the hand swings
      // down and out to the side (balance) through the flight, and hands over to the landing animation on touchdown.
      const armW = 1 - smooth01(76.5, 80, p)
      if (armW > 0.002) {
        const target = root.localToWorld(v2.copy(GRIP).lerp(BALANCE, 1 - s.ropeHold))
        B.uR.getWorldPosition(v1)
        const pole = v3.set(-0.6, s.ropeHold > 0.5 ? 0 : -0.4, -0.2).applyQuaternion(root.quaternion).add(v1)
        solveTwoBone(B.uR, B.lR, B.hR, target, pole, armW)
      }
      if (s.ropeHold > 0.002) {
        root.getWorldQuaternion(qa); qb.copy(qa).multiply(Q_GRIP)
        B.hR.parent!.getWorldQuaternion(qa).invert()
        B.hR.quaternion.slerp(qa.multiply(qb), s.ropeHold)
        curlGrip(s.ropeHold)   // fingers wrap the rope, thumb closes over them
      }

      // legs: foot lock on the rope. While hanging the lock rides with the body; once the hand lets go the feet stay
      // planted on the rope while the body rises and moves off, so the legs straighten = the push-off.
      if (lock > 0.002) {
        const ly = (s.ropeHold > 0.5 ? s.charY : HANG_BOTTOM_Y) - LOCK_DROP
        left.set(1, 0, 0).applyAxisAngle(v1.set(0, 1, 0), s.ropeHold > 0.5 ? s.bodyYaw : FLIGHT_YAW)
        lockR.set(ROPE.x, ly + 0.07, ROPE.y).addScaledVector(left, -ANKLE_GAP)   // right foot on top of the wrap
        lockL.set(ROPE.x, ly, ROPE.y).addScaledVector(left, ANKLE_GAP)           // left foot under it, crossed over
        for (const [th, ca, ft, tg, side] of [[B.thL, B.caL, B.footL, lockL, 1], [B.thR, B.caR, B.footR, lockR, -1]] as const) {
          th.getWorldPosition(v1)
          const pole = v3.set(0.15 * side, -0.2, 1).applyQuaternion(root.quaternion).add(v1)   // knees forward
          solveTwoBone(th, ca, ft, tg, pole, lock)
        }
      }

      // left arm: always holding the laptop; raises it toward the camera on `present`.
      // The hold follows the CHEST (not the root), so the laptop stays with the body when it crouches on landing.
      root.worldToLocal(B.chest.getWorldPosition(chestDelta)).sub(chestBind)
      holdLocal.copy(HOLD).lerp(PRESENT, s.present).add(chestDelta)
      const tgt = root.localToWorld(v2.copy(holdLocal))
      B.uL.getWorldPosition(v1)
      const pole = v3.set(0.4, -0.5, -0.2).applyQuaternion(root.quaternion).add(v1)
      solveTwoBone(B.uL, B.lL, B.hL, tgt, pole, 1)
      // palm up, fingers forward, so the base of the laptop rests on it
      root.getWorldQuaternion(qa)
      qb.copy(qa).multiply(Q_PALM_UP)
      B.hL.parent!.getWorldQuaternion(qa).invert()
      B.hL.quaternion.copy(qa.multiply(qb))
      for (const f of fingersL) curlFinger(f, 0.12, FINGER_AXIS)
      curlFinger(thumbL, -1.3, FINGER_AXIS)
      root.updateMatrixWorld(true)
      attach.update(holdLocal)
    },
    ropeXZ: ROPE,
    getRopeHandWorld(t) { return hollowOf(t) },
    dispose() {
      ctrl.dispose(model)
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        for (const x of ([] as THREE.Material[]).concat(mat ?? [])) { for (const k of Object.values(x)) if ((k as THREE.Texture)?.isTexture) (k as THREE.Texture).dispose(); x.dispose() }
      })
    },
  }
}
