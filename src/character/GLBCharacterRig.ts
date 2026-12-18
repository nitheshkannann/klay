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
const GRIP_OFFSET = -0.026        // rope centre sits this far in front of the palm, inside the curled fingers
const FINGER_AXIS = new THREE.Vector3(1, 0, 0)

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
  }
  const fingers = (side: 'l' | 'r') => ['index', 'middle', 'ring', 'pinky'].map((f) => [1, 2, 3].map((i) => model.getObjectByName(`${f}_0${i}_${side}`)))
  const fingersR = fingers('r')
  const fingersL = fingers('l')
  const thumbL = [1, 2, 3].map((i) => model.getObjectByName(`thumb_0${i}_l`))

  const ctrl = new CharacterAnimationController(model, anim.animations)
  const mount = new THREE.Group()
  const holdLocal = new THREE.Vector3()
  const attach = new HandAttachment(root, B.hL, B.midL, mount)

  // arm reach for the overhead grip
  model.updateMatrixWorld(true)
  const reachR = B.uR.getWorldPosition(v1).distanceTo(B.lR.getWorldPosition(v2)) + B.lR.getWorldPosition(v2).distanceTo(B.hR.getWorldPosition(v3))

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
      root.position.set(s.charX, s.charY - PELVIS_REST, s.charZ)
      root.rotation.y = s.bodyYaw
      root.updateMatrixWorld(true)
      const low = lowestSole()                         // feet never sink below / float above the floor when landing
      if (low < 0) { root.position.y -= low; root.updateMatrixWorld(true) }

      // right arm: overhead rope grip (IK), fades out on release
      if (s.ropeHold > 0.002) {
        B.uR.getWorldPosition(v1)
        const target = v2.copy(v1).add(v3.set(0, reachR * 0.985, 0))
        const pole = v3.set(-0.35, -0.3, -0.35).applyQuaternion(root.quaternion).add(v1)
        solveTwoBone(B.uR, B.lR, B.hR, target, pole, s.ropeHold)
        root.getWorldQuaternion(qa); qb.copy(qa).multiply(Q_GRIP)
        B.hR.parent!.getWorldQuaternion(qa).invert()
        B.hR.quaternion.slerp(qa.multiply(qb), s.ropeHold)
        const curl = 1.1 * s.ropeHold
        for (const f of fingersR) curlFinger(f, curl, FINGER_AXIS)
      }
      // left arm: always holding the laptop; raises it toward the camera on `present`
      holdLocal.copy(HOLD).lerp(PRESENT, s.present)
      const tgt = root.localToWorld(v2.copy(holdLocal))
      B.uL.getWorldPosition(v1)
      const pole = v3.set(0.4, -0.5, -0.2).applyQuaternion(root.quaternion).add(v1)
      solveTwoBone(B.uL, B.lL, B.hL, tgt, pole, 1)
      // palm up, fingers forward, so the base of the laptop rests on it
      root.getWorldQuaternion(qa)
      qb.copy(qa).multiply(Q_PALM_UP)
      B.hL.parent!.getWorldQuaternion(qa).invert()
      B.hL.quaternion.copy(qa.multiply(qb))
      for (const f of fingersL) curlFinger(f, 0.1, FINGER_AXIS)
      curlFinger(thumbL, -1.3, FINGER_AXIS)
      root.updateMatrixWorld(true)
      attach.update(holdLocal)
    },
    getRopeHandWorld(t) {
      // the rope runs through the hollow of the fist: centroid of the palm and every finger joint of the right hand
      t.set(0, 0, 0); let n = 0
      const add = (o: THREE.Object3D | null | undefined) => { if (o) { o.getWorldPosition(v1); t.add(v1); n++ } }
      add(B.hR); add(B.hR); add(B.midR)
      for (const f of fingersR) for (const j of f) add(j)
      return t.multiplyScalar(1 / n).add(v2.set(0, 0, 0))
    },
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
