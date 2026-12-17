/** Shared scroll "story" state. main.ts writes it from ScrollTrigger; the 3D world reads it every frame. */
export type Tier = 'high' | 'low' | 'static';

export const story = {
  hero: 0, // 0..1 while the hero scrolls away
  what: 0, // 0..1 through "What we do"
  knock: 0, // 0..1 through the pinned Knocklane section
  setup: 0, // 0..1 through "We set it up"
  contact: 0, // 0..1 from "Let's talk" to the end of the page
  pointer: { x: 0, y: 0 }, // -1..1, from mouse or phone tilt
  phone: null as HTMLElement | null,
};

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0 = whale, 1 = data stream, 2 = phone. */
export function morphValue(): number {
  const m = 2 * smooth(0.02, 0.5, story.knock) - story.setup - smooth(0, 0.35, story.contact);
  return Math.max(0, Math.min(2, m));
}

/** Which Knocklane screen (0..3) the phone shows. */
export function screenIndex(): number {
  return Math.min(3, Math.floor(clamp01((story.knock - 0.5) / 0.5) * 4));
}
