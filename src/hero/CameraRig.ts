import * as THREE from 'three'
import { S } from '../animation/sceneState'
import { SCREEN } from '../character/Laptop'
import type { LaptopRig } from '../character/Laptop'

const P = new THREE.Vector3(), N = new THREE.Vector3(), F = new THREE.Vector3()
const basePos = new THREE.Vector3(), baseTgt = new THREE.Vector3(), tgt = new THREE.Vector3()

/** Scroll-driven camera: tracking shots, then a push-in onto the laptop screen. */
export function updateCamera(cam: THREE.PerspectiveCamera, laptop: LaptopRig, aspect: number, lookYOffset: number) {
  const portrait = aspect < 1 ? 1.12 + (1 - aspect) * 0.65 : 1 + Math.max(0, 1.6 - aspect) * 0.2   // narrow screens are width-limited: pull back to keep head-to-toe in frame
  basePos.set(S.camX, S.camY, S.camZ * portrait)
  baseTgt.set(S.lookX, S.lookY + lookYOffset, 0)
  if (S.focus > 1e-4) {
    laptop.screen.getWorldPosition(P)
    laptop.screen.getWorldDirection(N)
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const dH = SCREEN.h / 0.6 / (2 * tanH)               // screen ≈ 60% of viewport height
    const dW = SCREEN.w / 0.9 / aspect / (2 * tanH)      // …but never wider than 90% of width (mobile)
    F.copy(P).addScaledVector(N, Math.max(dH, dW))
    cam.position.lerpVectors(basePos, F, S.focus)
    tgt.lerpVectors(baseTgt, P, S.focus)
  } else {
    cam.position.copy(basePos)
    tgt.copy(baseTgt)
  }
  cam.lookAt(tgt)
  cam.updateMatrixWorld()
}
