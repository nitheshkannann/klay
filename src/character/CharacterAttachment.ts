import * as THREE from 'three'

const P = new THREE.Vector3(), Q = new THREE.Quaternion()

/**
 * Holds an object in the palm of a hand bone. Position follows the hand every frame (palm centre + offset);
 * orientation is taken from the character root (level, facing forward) so the laptop never rolls with wrist twist.
 * The mount lives under the character root, so it cannot drift away from the body.
 */
export class HandAttachment {
  constructor(private root: THREE.Object3D, private hand: THREE.Object3D, private palmRef: THREE.Object3D, readonly mount: THREE.Object3D, private offset = new THREE.Vector3(0, 0.064, -0.05)) {
    root.add(mount)
  }
  private palmOff: THREE.Vector3 | null = null
  /**
   * @param target root-local position the IK drives the wrist to (a smooth, jitter-free value).
   * The wrist→palm vector is constant in root space because the hand orientation is locked to the root, so it is measured once
   * and reused: the laptop depends only on the IK target, never on the animated bones, and cannot shake with them.
   */
  update(target: THREE.Vector3) {
    if (!this.palmOff) {
      this.hand.getWorldPosition(P)
      const palm = this.palmRef.getWorldPosition(new THREE.Vector3())
      P.lerp(palm, 0.8)
      this.root.worldToLocal(P)
      const w = this.hand.getWorldPosition(new THREE.Vector3()); this.root.worldToLocal(w)
      this.palmOff = P.sub(w).clone()
    }
    this.mount.position.copy(target).add(this.palmOff).add(this.offset)
    this.mount.quaternion.copy(Q.identity())
  }
}
