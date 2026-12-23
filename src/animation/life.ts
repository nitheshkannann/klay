import * as THREE from 'three'
import type { SceneState } from './sceneState'

/**
 * Real-time physics and signs of life, layered ON TOP of the scroll-driven film.
 *
 * The scroll timeline (S) decides where the story is. This decides how a living body with weight gets there, and what it
 * does while you are not scrolling: springs that lag, overshoot and settle, breathing, blinking, shifting weight.
 * Everything here is an offset around the authored pose and is zero until stepped, so the story itself (and the dev rig
 * viewer) stays exactly reproducible.
 */
export const LIFE = {
  on: false,
  t: 0,                                     // seconds of real time
  breath: 0,                                // -1 (out) … 1 (in)
  blink: 0,                                 // 0 open … 1 shut
  handRope: new THREE.Vector2(),            // sideways offset of the rope where he grips it, and at his feet (from the rope simulation)
  footRope: new THREE.Vector2(),
  body: new THREE.Vector2(),                // his body swinging under his hand
  bob: 0,                                   // vertical give: arm and shoulder while hanging, knees and spine after landing
  shift: new THREE.Vector2(),               // weight moving from foot to foot while he stands
  lid: 0,                                   // the laptop's hinge wobbling
  tray: new THREE.Vector2(),                // the laptop tipping slightly on his palm
  cam: new THREE.Vector3(),                 // hand-held camera
  landings: 0,                              // counts touch-downs (dust)
}

/** What the physics needs from the rope. */
export interface RopeSim {
  step(dt: number, gripY: number, load: number, pushX: number, pushZ: number): void
  kick(fromY: number, toY: number, vx: number, vz: number): void
  offset(y: number, out: THREE.Vector2): THREE.Vector2
  settle(): void
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
class Spring {
  x = 0; v = 0
  constructor(private w: number, private z: number, private max: number) {}
  step(dt: number, force: number) {
    this.v += (-this.w * this.w * this.x - 2 * this.z * this.w * this.v + force) * dt
    this.x += this.v * dt
    if (Math.abs(this.x) > this.max) { this.x = Math.sign(this.x) * this.max; this.v *= 0.5 }
  }
  reset() { this.x = this.v = 0 }
}
/** Smooth, never-repeating wander in -1…1. */
const wander = (t: number, k: number) => (Math.sin(t * 0.73 + k * 1.7) + Math.sin(t * 1.31 + k * 4.1) * 0.6 + Math.sin(t * 0.37 + k * 2.9) * 0.9) / 2.5

const swingX = new Spring(2.9, 0.11, 0.085), swingZ = new Spring(2.9, 0.11, 0.07)   // √(g/L) for ~1.1 m of body under the hand
const bob = new Spring(11, 0.3, 0.055), lid = new Spring(24, 0.11, 0.06)
const trayX = new Spring(9, 0.25, 0.05), trayZ = new Spring(9, 0.25, 0.05), shake = new Spring(30, 0.16, 0.02)
const springs = [swingX, swingZ, bob, lid, trayX, trayZ, shake]
let prev: { p: number; y: number; vy: number; yaw: number; vyaw: number; lock: number } | null = null
let nextBlink = 1.6, blinkAt = -1, breathPhase = 0, effort = 0

export function resetLife() { prev = null; springs.forEach((s) => s.reset()); LIFE.on = false }

export function stepLife(rawDt: number, s: SceneState, rope: RopeSim) {
  const dt = clamp(rawDt, 0.001, 0.05), p = s.progress * 100, load = Math.max(s.ropeHold, s.footLock)
  if (!prev || Math.abs(p - prev.p) > 7) {                       // first frame, or the page jumped: start from rest
    springs.forEach((k) => k.reset()); rope.settle()
    prev = { p, y: s.charY, vy: 0, yaw: s.laptopYaw, vyaw: 0, lock: s.footLock }
  }
  LIFE.on = true; LIFE.t += dt
  const t = LIFE.t

  // ── what the scroll just did to him, as velocities and accelerations ──
  const vy = clamp((s.charY - prev.y) / dt, -9, 9), ay = clamp((vy - prev.vy) / dt, -45, 45)
  const vyaw = clamp((s.laptopYaw - prev.yaw) / dt, -12, 12), ayaw = clamp((vyaw - prev.vyaw) / dt, -90, 90)
  const forward = p >= prev.p
  const smoothA = clamp(dt * 14, 0, 1)
  const vySm = prev.vy + (vy - prev.vy) * smoothA, vyawSm = prev.vyaw + (vyaw - prev.vyaw) * smoothA

  if (forward && prev.lock > 0.5 && s.footLock <= 0.5) rope.kick(1.2, 3.6, -2.3, -0.75)         // he shoves the rope away as he jumps
  if (forward && prev.p < 76.35 && p >= 76.35) {                                                // touch-down
    LIFE.landings++; effort = 1
    bob.v -= 0.5; shake.v += 0.34; lid.v -= 0.9; trayX.v += 0.35
  }

  // ── springs, in small fixed steps so they behave the same at any frame rate ──
  const speed = Math.min(1, Math.abs(vy) / 3), stand = clamp((p - 78) / 3, 0, 1)
  let left = dt
  while (left > 1e-5) {
    const h = Math.min(left, 1 / 240); left -= h
    // sliding down a rope is never smooth: the grip slips and catches, which rocks him; braking throws his legs forward
    const slip = speed * (Math.sin(t * 7.3) + Math.sin(t * 11.9 + 1)) * 0.22
    swingX.step(h, load * (wander(t, 1) * 0.16 + slip - ay * 0.012))
    swingZ.step(h, load * (wander(t, 2) * 0.12 + slip * 0.6 + ay * 0.018))
    bob.step(h, load * -ay * 0.05)
    lid.step(h, -ayaw * 0.12 - (load + stand) * ay * 0.04)
    trayX.step(h, ay * 0.03 + wander(t * 1.6, 5) * 0.25); trayZ.step(h, -ayaw * 0.03 + wander(t * 1.4, 6) * 0.3)
    shake.step(h, 0)
  }
  rope.step(dt, s.charY + 1.05, load, load * (wander(t, 3) * 0.05 + speed * Math.sin(t * 5.1) * 0.12), load * (wander(t, 4) * 0.04 + speed * Math.cos(t * 4.3) * 0.08))
  rope.offset(s.charY + 1.05, LIFE.handRope); rope.offset(s.charY - 0.6, LIFE.footRope)
  LIFE.body.set(swingX.x * load, swingZ.x * load)
  LIFE.bob = bob.x; LIFE.lid = lid.x; LIFE.tray.set(trayX.x, trayZ.x)

  // ── breathing: slow while he reads, quick and deep after the jump, then calming down ──
  effort = Math.max(0, effort - dt / 9)
  breathPhase += dt * (0.24 + 0.34 * effort + 0.05 * load) * Math.PI * 2
  LIFE.breath = (Math.sin(breathPhase) + 0.18 * Math.sin(breathPhase * 2 - 0.6)) * (0.75 + 0.75 * effort)
  LIFE.shift.set(wander(t * 0.55, 8) * 0.02 * stand, wander(t * 0.6, 9) * 0.009 * stand)

  // ── blinking: every few seconds, shuts faster than it opens, sometimes twice ──
  if (blinkAt < 0 && t > nextBlink) blinkAt = t
  if (blinkAt >= 0) {
    const b = t - blinkAt
    LIFE.blink = b < 0.07 ? b / 0.07 : b < 0.1 ? 1 : Math.max(0, 1 - (b - 0.1) / 0.15)
    if (b > 0.25) { blinkAt = -1; LIFE.blink = 0; nextBlink = t + (Math.random() < 0.18 ? 0.12 : 1.9 + Math.random() * 3.4) }
  }

  LIFE.cam.set(wander(t * 0.8, 11) * 0.009, wander(t * 0.9, 12) * 0.007 + shake.x, wander(t * 0.6, 13) * 0.006)
  prev = { p, y: s.charY, vy: vySm, yaw: s.laptopYaw, vyaw: vyawSm, lock: s.footLock }
}
