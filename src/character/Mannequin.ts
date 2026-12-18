import * as THREE from 'three'
import type { CharacterRig } from './CharacterRig'
import type { SceneState } from '../animation/sceneState'

/** Segment lengths (m). Pelvis is the root origin. */
const L = { thigh: 0.43, shin: 0.43, ankle: 0.075, upper: 0.3, fore: 0.28 }

function cap(r: number, len: number, mat: THREE.Material, y: number) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(len - 2 * r, 0.001), 6, 12), mat)
  m.position.y = y
  m.castShadow = true
  return m
}
const joint = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

/** Placeholder articulated mannequin. NOT final art — see README.md. */
export function buildMannequin(): CharacterRig {
  const hoodie = new THREE.MeshStandardMaterial({ color: '#1a1a1d', roughness: 0.85 })
  const trouser = new THREE.MeshStandardMaterial({ color: '#2f2f34', roughness: 0.8 })
  const skin = new THREE.MeshStandardMaterial({ color: '#a8806a', roughness: 0.6 })
  const hair = new THREE.MeshStandardMaterial({ color: '#101011', roughness: 0.7 })
  const shoe = new THREE.MeshStandardMaterial({ color: '#dcdce0', roughness: 0.5 })

  const root = new THREE.Group()
  const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.08, 6, 12), hoodie)
  hips.rotation.z = Math.PI / 2
  hips.castShadow = true
  root.add(hips)

  const spine = joint(root, 0, 0.06, 0)
  const torso = cap(0.18, 0.66, hoodie, 0.28)
  torso.scale.set(1.1, 1, 0.72)
  spine.add(torso)

  const head = joint(spine, 0, 0.64, 0)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 16), skin)
  skull.position.set(0, 0.1, 0.01)
  const cap_ = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair)
  cap_.position.set(0, 0.105, 0)
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 14), hoodie)
  hood.position.set(0, 0.04, -0.05)
  hood.scale.set(1.05, 0.9, 0.9)
  ;[skull, cap_, hood].forEach((m) => { m.castShadow = true; head.add(m) })

  function arm(side: 1 | -1) {
    const shoulder = joint(spine, side * 0.235, 0.52, 0)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), hoodie)
    shoulder.add(ball)
    shoulder.add(cap(0.064, L.upper, hoodie, -L.upper / 2))
    const elbow = joint(shoulder, 0, -L.upper, 0)
    elbow.add(cap(0.056, L.fore, hoodie, -L.fore / 2))
    const hand = joint(elbow, 0, -L.fore, 0)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), skin)
    palm.position.y = -0.02
    hand.add(palm)
    return { shoulder, elbow, hand }
  }
  function leg(side: 1 | -1) {
    const hip = joint(root, side * 0.1, -0.02, 0)
    hip.add(cap(0.078, L.thigh, trouser, -L.thigh / 2))
    const knee = joint(hip, 0, -L.thigh, 0)
    knee.add(cap(0.062, L.shin, trouser, -L.shin / 2))
    const foot = joint(knee, 0, -L.shin, 0)
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.14, 6, 10), shoe)
    s.rotation.x = Math.PI / 2
    s.scale.z = 0.8
    s.position.set(0, -0.033, 0.05)
    s.castShadow = true
    foot.add(s)
    return { hip, knee, foot }
  }
  const R = arm(-1) // character's right = viewer's left
  const Lf = arm(1)
  const RL = leg(-1)
  const LL = leg(1)

  const laptopMount = joint(Lf.hand, 0, 0, 0)
  const _v = new THREE.Vector3()

  const reach = (hip: number, knee: number) =>
    L.thigh * Math.cos(hip) + L.shin * Math.cos(hip - knee) + L.ankle

  return {
    root,
    laptopMount,
    update(s: SceneState) {
      const ph = s.climbPhase, ca = s.climbAmp
      const lHip = s.lHip + ca * 0.35 * Math.sin(ph)
      const rHip = s.rHip + ca * 0.35 * Math.sin(ph + Math.PI)
      const lKnee = s.lKnee + ca * 0.35 * (0.5 + 0.5 * Math.sin(ph + Math.PI / 2))
      const rKnee = s.rKnee + ca * 0.35 * (0.5 + 0.5 * Math.sin(ph + Math.PI * 1.5))
      LL.hip.rotation.x = -lHip; LL.knee.rotation.x = lKnee; LL.foot.rotation.x = lHip - lKnee
      RL.hip.rotation.x = -rHip; RL.knee.rotation.x = rKnee; RL.foot.rotation.x = rHip - rKnee

      // Pelvis can never go below what the legs allow → physical ground contact,
      // and whichever foot is lower touches first.
      const floorPelvis = Math.max(reach(lHip, lKnee), reach(rHip, rKnee))
      const y = Math.max(s.charY, floorPelvis)
      root.position.set(s.charX, y, s.charZ)
      root.rotation.y = s.bodyYaw
      root.rotation.z = 0.035 * Math.sin(s.swayPhase * 1.3) * s.ropeHold

      spine.rotation.x = s.torsoPitch
      head.rotation.x = s.headPitch

      // Right arm on the rope: raise 0→1 sweeps outward to overhead.
      R.shoulder.rotation.z = THREE.MathUtils.lerp(-0.12, -(Math.PI - 0.15), s.rRaise)
      R.elbow.rotation.x = -s.rElbow
      // Left arm carries the laptop.
      Lf.shoulder.rotation.set(-s.lShoulder, 0, s.lAbduct)
      Lf.elbow.rotation.x = -s.lElbow
      // Keep the laptop level regardless of arm / torso pose.
      laptopMount.rotation.x = s.lShoulder + s.lElbow - s.torsoPitch
      root.updateMatrixWorld(true)
    },
    getRopeHandWorld(t) {
      return R.hand.getWorldPosition(t.copy(_v))
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
      })
      ;[hoodie, trouser, skin, hair, shoe].forEach((m) => m.dispose())
    },
  }
}
