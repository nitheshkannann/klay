/**
 * Single source of truth for the cinematic. ONLY the GSAP scroll timeline writes
 * to `S`; the 3D scene reads it every frame. Real-time physics and signs of life are offsets on top (life.ts).
 */
export const DEFAULTS = {
  progress: 0, present: 0,
  // character (charY = pelvis height; clamped to the floor by the rig)
  charX: 0.22, charY: 16.2, charZ: 0.22, bodyYaw: -0.5,
  torsoPitch: 0.08, headPitch: 0.15,
  rRaise: 1, rElbow: 0.25,
  lShoulder: 0.25, lElbow: 1.5, lAbduct: 0.12,
  lHip: 0.35, lKnee: 0.6, rHip: 0.35, rKnee: 0.6,
  climbAmp: 0.5, climbPhase: 0,
  laptopYaw: Math.PI, lidOpen: 1.8,
  // rope
  ropeHold: 1, footLock: 1, swayPhase: 0,
  // camera
  camX: -0.8, camY: 12.5, camZ: 5.6, lookX: 0.15, lookY: 12.5, focus: 0,
  // environment / screen
  ringOpacity: 0, screenGlow: 0.35, screenReveal: 0,
}
export type SceneState = typeof DEFAULTS
export const S: SceneState = { ...DEFAULTS }
export const resetState = () => Object.assign(S, DEFAULTS)

/** Imperative bridges between the DOM, GSAP and the R3F loop. */
export const hooks = {
  invalidate: null as null | (() => void),
  contactLink: null as null | HTMLAnchorElement,
  scrollTrigger: null as null | { start: number; end: number },
}
