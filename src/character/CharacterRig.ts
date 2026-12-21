import type * as THREE from 'three'
import type { SceneState } from '../animation/sceneState'

/**
 * The contract between the animation system and ANY character.
 * The placeholder mannequin implements it today; a GLB adapter
 * (see src/character/README.md) implements the same interface later —
 * the timeline, rope, camera and laptop code never change.
 */
export interface CharacterRig {
  /** Add this to the scene. */
  root: THREE.Object3D
  /** Mount point for the laptop: level, aligned to the character's facing, at the holding hand. */
  laptopMount: THREE.Object3D
  /** Pose the character from scene state (call once per frame, before reading anchors). */
  update(state: SceneState): void
  /** World position of the rope-holding hand (valid after update()). */
  getRopeHandWorld(target: THREE.Vector3): THREE.Vector3
  /** Where the viewer (camera) is, so the character can look at you. Optional. */
  setViewer?(p: THREE.Vector3): void
  /** World XZ of the (vertical) rope line, if the rig hangs from a fixed rope. */
  ropeXZ?: THREE.Vector2
  dispose(): void
}
