/** Scroll scenes in % of the pinned sequence. */
export const SCENES = {
  entry: [0, 15], descent: [15, 45], approach: [45, 65],
  jump: [65, 82], land: [82, 90], reveal: [90, 100],
} as const

/** Scroll distance of the pinned sequence, in viewport heights. */
export const SCROLL_VH = { desktop: 8, mobile: 6 }

/** `[...]` marks emphasised words (white); other words are secondary grey. `|` = line break. */
export const BEATS = [
  { id: 'b1', start: 1, end: 13, text: "WE DON'T JUST|[BUILD IDEAS.]" },
  { id: 'b2', start: 18, end: 26, text: 'WE [DESIGN.]' },
  { id: 'b3', start: 27, end: 35, text: 'WE [ENGINEER.]' },
  { id: 'b4', start: 36, end: 44, text: 'WE CREATE|[INTELLIGENT|SOLUTIONS.]' },
  { id: 'b5', start: 47, end: 63, text: 'AND [BRINGING IDEAS|TO LIFE.]' },
]
