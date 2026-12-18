import * as THREE from 'three'
import type { SceneState } from '../animation/sceneState'

const TOP = 40, BOTTOM = 1.2
const N_UP = 30, N_DOWN = 20
const _y = new THREE.Vector3(0, 1, 0)

/** Rope as one InstancedMesh (no per-frame allocations). Passes through the hand while held, swings free afterwards. */
export function createRope() {
  const mat = new THREE.MeshStandardMaterial({ color: '#b9b9bd', roughness: 0.9 })
  const geo = new THREE.CylinderGeometry(0.022, 0.022, 1, 8, 1, true)
  const mesh = new THREE.InstancedMesh(geo, mat, N_UP + N_DOWN)
  mesh.frustumCulled = false
  mesh.castShadow = true

  const pts = Array.from({ length: N_UP + N_DOWN + 1 }, () => new THREE.Vector3())
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), mid = new THREE.Vector3(), dir = new THREE.Vector3()
  let gripY = 6

  const t = (y: number) => (TOP - y) / (TOP - BOTTOM)
  const baseX = (s: SceneState, y: number) => s.swayAmp * Math.sin(s.swayPhase + t(y) * 2.2) * Math.pow(t(y), 1.5)
  const baseZ = (s: SceneState, y: number) => -0.05 + 0.6 * s.swayAmp * Math.cos(s.swayPhase * 0.9 + t(y) * 2.2) * Math.pow(t(y), 1.5)

  return {
    mesh,
    update(s: SceneState, hand: THREE.Vector3) {
      if (s.ropeHold > 0.5) gripY = hand.y
      const dx = hand.x - baseX(s, gripY), dz = hand.z - baseZ(s, gripY)
      const h = s.ropeHold
      let k = 0
      const put = (y: number, w: number) => {
        pts[k++].set(baseX(s, y) + dx * w * h, y, baseZ(s, y) + dz * w * h)
      }
      for (let i = 0; i <= N_UP; i++) { const y = TOP + (gripY - TOP) * (i / N_UP); put(y, i / N_UP) }
      for (let j = 1; j <= N_DOWN; j++) { const y = gripY + (BOTTOM - gripY) * (j / N_DOWN); put(y, 1 - j / N_DOWN) }
      for (let i = 0; i < N_UP + N_DOWN; i++) {
        const a = pts[i], b = pts[i + 1]
        dir.subVectors(b, a)
        const len = dir.length()
        mid.addVectors(a, b).multiplyScalar(0.5)
        q.setFromUnitVectors(_y, dir.divideScalar(len || 1))
        sc.set(1, len, 1)
        mesh.setMatrixAt(i, m4.compose(mid, q, sc))
      }
      mesh.instanceMatrix.needsUpdate = true
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose() },
  }
}
