/**
 * Which clip plays when, in % of scroll progress (same units as the master timeline).
 * Each pose is weighted with smooth crossfade windows; weights are normalised per frame.
 *   HANG(descend) → RELEASE(push-off) → JUMP(fall) → LAND → STAND(idle) → PRESENT (IK on top)
 */
export const SCHEDULE = {
  // [fadeInStart, fadeInEnd, fadeOutStart, fadeOutEnd]
  hang:  [-1, 0, 69, 70.5],
  start: [69, 70.5, 72, 73.5],      // Jump_Start (push-off) — release
  fall:  [72, 73.5, 76.2, 77],      // Jump_Loop (airborne)
  land:  [76.2, 77, 81, 84],        // Jump_Land
  idle:  [81, 84, 200, 201],        // Idle_Loop
  startClip: [0.45, 1.0],           // portion of Jump_Start used (airborne part)
  landWindow: [76.2, 82],           // Jump_Land scrub range
} as const
