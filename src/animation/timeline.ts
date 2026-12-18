import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { S, resetState, hooks } from './sceneState'
import { BEATS, SCROLL_VH } from '../config/timeline'

gsap.registerPlugin(ScrollTrigger)

/**
 * ONE master timeline, 100 units long (= % of scroll progress), scrubbed by ScrollTrigger.
 * Every property of `S` is tweened in chronological order.
 */
export function buildTimeline(section: HTMLElement, stage: HTMLElement, mobile: boolean) {
  resetState()
  const len = window.innerHeight * (mobile ? SCROLL_VH.mobile : SCROLL_VH.desktop)
  const tl: gsap.core.Timeline = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => { S.progress = tl.progress(); hooks.invalidate?.() },
    scrollTrigger: {
      trigger: section, start: 'top top', end: `+=${len}`, pin: stage,
      scrub: 1, anticipatePin: 1, invalidateOnRefresh: true,
      onRefresh: (st) => { hooks.scrollTrigger = { start: st.start, end: st.end } },
    },
  })
  tl.to({}, { duration: 100 }, 0)
  const k = (vars: Partial<typeof S>, at: number, dur: number, ease = 'none') =>
    tl.to(S, { ...vars, duration: dur, ease } as gsap.TweenVars, at)

  // ── Pelvis height (rig clamps it to the floor on landing)
  k({ charY: 12.4 }, 0, 15)                          // 01 entry
  k({ charY: 6.0 }, 15, 30)                          // 02 descent
  k({ charY: 2.4 }, 45, 20, 'power2.out')            // 03 slows near the bottom
  k({ charY: 2.95 }, 70.5, 3, 'power2.out')          // 04 jump up…
  k({ charY: 0.3 }, 73.5, 3.5, 'power2.in')          //    …and fall (floor clamps)
  k({ charX: 0, charZ: 0.75 }, 70.5, 6.5, 'sine.inOut')

  // ── Climbing legs / look
  k({ climbPhase: Math.PI * 2 * 5 }, 0, 66)
  k({ climbAmp: 0 }, 62, 6)
  k({ headPitch: 0.4 }, 45, 20, 'sine.inOut')
  k({ headPitch: 0 }, 79, 9, 'sine.inOut')
  k({ bodyYaw: -0.1 }, 65, 12, 'sine.inOut')
  k({ bodyYaw: 0 }, 80, 8, 'power2.inOut')           // turns to the visitor

  // ── Rope
  k({ swayPhase: 3 }, 0, 69)                        // held: one very slow, tiny drift
  k({ swayAmp: 0.035 }, 40, 29)
  k({ swayPhase: 3 + Math.PI * 2 * 2.5 }, 69, 31, 'none')   // released: ~2½ swings…
  k({ swayAmp: 0.38 }, 69, 1.5, 'power2.out')               // …kicked by the release…
  k({ swayAmp: 0 }, 70.5, 27, 'power2.out')                 // …and damped until it hangs still
  k({ ropeHold: 0 }, 69, 1.5, 'power2.out')

  // ── Right (rope) arm
  k({ rElbow: 0.9 }, 65.5, 1.5, 'sine.inOut')        // adjusts grip
  k({ rElbow: 0.25 }, 67, 2, 'sine.inOut')
  k({ rRaise: 0.4 }, 69, 2, 'power2.out')
  k({ rRaise: 0 }, 71, 5, 'power2.inOut')

  // ── Legs: prepare → tuck → extend (left foot first) → absorb → stand
  k({ lHip: 0.5, lKnee: 0.8, rHip: 0.2, rKnee: 0.4 }, 60, 8, 'sine.inOut')
  k({ lHip: 0.9, lKnee: 1.5, rHip: 0.9, rKnee: 1.5 }, 70.5, 2.5, 'power2.out')
  k({ lHip: 0.35, lKnee: 0.1, rHip: 0.6, rKnee: 0.2 }, 73, 3.2, 'power1.inOut')
  k({ lHip: 0.95, lKnee: 1.55, rHip: 0.9, rKnee: 1.5 }, 76.4, 3, 'power2.out')
  k({ lHip: 0, lKnee: 0, rHip: 0, rKnee: 0 }, 79.5, 8.5, 'power2.inOut')

  // ── Torso
  k({ torsoPitch: 0.3 }, 70.5, 3, 'power2.out')
  k({ torsoPitch: 0.45 }, 76.4, 2.6, 'power2.out')
  k({ torsoPitch: 0 }, 79.5, 8.5, 'power2.inOut')

  // ── Left arm + laptop
  k({ lShoulder: 0.5, lElbow: 1.9 }, 70, 3, 'power2.out')
  k({ lShoulder: 0.25, lElbow: 1.5 }, 73, 4, 'sine.inOut')
  k({ lShoulder: 1.0, lElbow: 1.15, lAbduct: 0 }, 88, 6, 'power2.inOut')
  k({ present: 1 }, 88, 6, 'power2.inOut')           // GLB rig: left arm lifts the laptop
  k({ laptopYaw: 0 }, 88.5, 7, 'power2.inOut')       // screen turns to the visitor
  k({ screenGlow: 1 }, 88, 10)
  k({ screenReveal: 1 }, 92, 5, 'power1.inOut')      // contact info switches on

  // ── Camera
  k({ camX: 0.8 }, 0, 45, 'sine.inOut')
  k({ camX: 0 }, 45, 37, 'sine.inOut')
  k({ camY: 6.2, lookY: 6.2 }, 15, 30)
  k({ camY: 2.8, lookY: 2.3, camZ: 5.2 }, 45, 20, 'power2.out')              // approach: floor comes into view
  k({ camY: 3.1, lookY: 2.7, camZ: 5.0, lookX: 0 }, 65, 8, 'sine.inOut')     // frame release + jump apex
  k({ camY: 1.6, lookY: 0.95, camZ: 5.2 }, 73, 7, 'power2.inOut')              // follow the fall to the ground
  k({ camY: 1.35, lookY: 0.8, camZ: 4.7 }, 80, 10, 'sine.inOut')               // stand + turn
  k({ focus: 1 }, 89, 11, 'power2.inOut')            // push into the laptop
  k({ ringOpacity: 0.5 }, 45, 20)

  // ── Text beats (word-by-word, same timeline)
  BEATS.forEach((b) => {
    const words = gsap.utils.toArray<HTMLElement>(`[data-beat="${b.id}"] [data-word]`, stage)
    if (!words.length) return
    tl.fromTo(words, { autoAlpha: 0, y: 28 },
      { autoAlpha: 1, y: 0, stagger: 0.35, duration: 1.4, ease: 'power2.out' }, b.start)
    tl.to(words, { autoAlpha: 0, y: -22, stagger: 0.1, duration: 1.2, ease: 'power2.in' }, b.end - 2)
  })
  const hint = stage.querySelector('[data-scroll-hint]')
  if (hint) tl.to(hint, { autoAlpha: 0, duration: 3 }, 1)

  return tl
}
