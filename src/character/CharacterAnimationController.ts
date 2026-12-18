import * as THREE from 'three'
import type { SceneState } from '../animation/sceneState'
import { SCHEDULE as K } from '../config/clipSchedule'

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const win = (w: readonly number[], p: number) => smooth(w[0], w[1], p) * (1 - smooth(w[2], w[3], p))

/**
 * Scroll-scrubbed AnimationMixer: every action is paused; time + weight are SET from scroll progress,
 * so scrubbing forward/back is deterministic and reversible (no clock, no autoplay).
 */
export class CharacterAnimationController {
  readonly mixer: THREE.AnimationMixer
  private a: Record<'hang' | 'start' | 'fall' | 'land' | 'idle', THREE.AnimationAction>
  private d: Record<'hang' | 'start' | 'fall' | 'land' | 'idle', number>

  constructor(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(scene)
    const get = (n: string) => { const c = clips.find((x) => x.name === n); if (!c) throw new Error(`clip ${n} missing`); return c }
    const mk = (clip: THREE.AnimationClip) => { const act = this.mixer.clipAction(clip); act.play(); act.paused = true; act.setEffectiveWeight(0); return act }
    const loop = get('Jump_Loop')
    this.a = { hang: mk(loop.clone()), start: mk(get('Jump_Start')), fall: mk(loop.clone()), land: mk(get('Jump_Land')), idle: mk(get('Idle_Loop')) }
    this.d = { hang: loop.duration, start: get('Jump_Start').duration, fall: loop.duration, land: get('Jump_Land').duration, idle: get('Idle_Loop').duration }
  }

  apply(p: number, s: SceneState) {
    const w = { hang: win(K.hang, p), start: win(K.start, p), fall: win(K.fall, p), land: win(K.land, p), idle: win(K.idle, p) }
    const sum = w.hang + w.start + w.fall + w.land + w.idle || 1
    const lerp = THREE.MathUtils.lerp, cl = THREE.MathUtils.clamp
    const t = {
      hang: 0.3 * this.d.hang,                                   // fixed hang pose: no clip time wobble (keeps both hands steady)
      start: lerp(K.startClip[0], K.startClip[1], cl((p - 69) / 4.5, 0, 1)) * this.d.start,
      fall: 0.5 * this.d.fall,
      land: cl((p - K.landWindow[0]) / (K.landWindow[1] - K.landWindow[0]), 0, 1) * this.d.land * 0.999,
      idle: ((p * 0.05) % 1) * this.d.idle,
    }
    for (const k of Object.keys(this.a) as (keyof typeof this.a)[]) {
      this.a[k].time = t[k]
      this.a[k].setEffectiveWeight(w[k] / sum)
    }
    this.mixer.update(0)
  }

  dispose(root: THREE.Object3D) { this.mixer.stopAllAction(); this.mixer.uncacheRoot(root) }
}
