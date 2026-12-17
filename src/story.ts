/** Shared scroll "story" state. main.ts writes it from ScrollTrigger; the 3D world reads it every frame. */
export type Tier = 'high' | 'low' | 'static';

export const story = {
  hero: 0, // 0..1 while the hero scrolls away
  what: 0, // 0..1 through "What we do"
  knock: 0, // 0..1 through the pinned Knocklane section
  setup: 0, // 0..1 through "We set it up"
  contact: 0, // 0..1 from "Let's talk" to the end of the page
  pointer: { x: 0, y: 0 }, // -1..1, from mouse or phone tilt
  hover: false, // a mouse is over the page: the dots move aside for it
  phone: null as HTMLElement | null,
};

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Which shape the dots form: 0 Laynorth mark, 1 chat, 2 web, 3 ads (one per service row),
 * 4 data stream, 5 Knocklane phone, 6 helix (We set it up), 7 globe (Let's talk).
 */
export function stageValue(): number {
  const w = story.what;
  return smooth(0.02, 0.14, w) + smooth(0.3, 0.4, w) + smooth(0.55, 0.65, w)
    + 2 * smooth(0.02, 0.5, story.knock)
    + smooth(0.05, 0.5, story.setup)
    + smooth(0.0, 0.4, story.contact);
}

/** Which Knocklane screen (0..3) the phone shows. */
export function screenIndex(): number {
  return Math.min(3, Math.floor(clamp01((story.knock - 0.5) / 0.5) * 4));
}
