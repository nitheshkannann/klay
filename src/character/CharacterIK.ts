import * as THREE from 'three'

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3()
const PV = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), G = new THREE.Vector3()
const q = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), I = new THREE.Quaternion()

/** Rotate `bone` by the world-space rotation taking direction `from` to `to` (blended by `w`). */
function rotateBoneWorld(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, w: number) {
  q.setFromUnitVectors(from.clone().normalize(), to.clone().normalize())
  if (w < 1) q.slerpQuaternions(I, q, w)
  bone.getWorldQuaternion(wq).premultiply(q)
  bone.parent!.getWorldQuaternion(pq).invert()
  bone.quaternion.copy(pq.multiply(wq))
  bone.updateMatrixWorld(true)
}

/**
 * Analytic two-bone IK (shoulder→elbow→wrist) in world space.
 * `pole` is a world point the elbow should bend toward. `weight` blends from the animated pose (0) to full IK (1).
 */
export function solveTwoBone(upper: THREE.Object3D, lower: THREE.Object3D, end: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3, weight: number) {
  if (weight < 0.002) return
  upper.updateWorldMatrix(true, true)
  upper.getWorldPosition(A); lower.getWorldPosition(B); end.getWorldPosition(C)
  const l1 = A.distanceTo(B), l2 = B.distanceTo(C)
  T.copy(target).sub(A)
  const d = THREE.MathUtils.clamp(T.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999)
  U.copy(T).normalize()
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0))
  PV.copy(pole).sub(A); PV.addScaledVector(U, -PV.dot(U))
  if (PV.lengthSq() < 1e-6) PV.set(0, 0, -1).addScaledVector(U, -U.z)
  PV.normalize()
  E.copy(A).addScaledVector(U, x).addScaledVector(PV, h)               // desired elbow
  rotateBoneWorld(upper, F.copy(B).sub(A), G.copy(E).sub(A), weight)
  lower.getWorldPosition(B); end.getWorldPosition(C)
  const reach = F.copy(A).addScaledVector(U, d)
  rotateBoneWorld(lower, G.copy(C).sub(B), reach.sub(B), weight)
}

/** Curl a finger chain (local axis rotation), `amount` in radians per phalanx. */
export function curlFinger(bones: (THREE.Object3D | undefined)[], amount: number, axis: THREE.Vector3) {
  const qq = new THREE.Quaternion().setFromAxisAngle(axis, amount)
  for (const b of bones) b?.quaternion.multiply(qq)
}
