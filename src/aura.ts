/**
 * The aura: one band of green light fixed behind the whole page. Each section has its own resting place for it
 * (low on the left in the hero, sweeping down through "Boring in the ways that matter", and so on). As the page
 * scrolls, the band glides from one place to the next. The WebGL layer draws it as fine fibres at full screen
 * resolution; a plain CSS band stands in until WebGL starts, or when it is off.
 */
import { gsap } from 'gsap';

type State = { y0: number; y1: number; bend: number; width: number; rot: number; soft: number; i: number };
const keys = ['y0', 'y1', 'bend', 'width', 'rot', 'soft', 'i'] as const;

// one place per section, in page order. Read top to bottom, the band keeps pouring downward: it enters high in
// each section and runs out low, and the scroll carries it on into the next one.
const WIDE: [string, State][] = [
  ['.hero', { y0: -0.95, y1: 0.75, bend: 0.3, width: 0.42, rot: 0, soft: 0, i: 1.15 }],
  ['#what', { y0: 0.95, y1: -0.55, bend: 0.25, width: 0.44, rot: 0, soft: 0.1, i: 0.95 }],
  ['#knocklane', { y0: 1.15, y1: -0.25, bend: -0.25, width: 0.46, rot: 0, soft: 0.15, i: 0.9 }],
  ['.lime-sec', { y0: 0.75, y1: -0.95, bend: 0.2, width: 0.5, rot: 0, soft: 0.05, i: 1.1 }],
  ['#proof', { y0: 1.1, y1: -1.0, bend: -0.3, width: 0.46, rot: 0, soft: 0, i: 1.2 }],
  ['#setup', { y0: 0.6, y1: -1.15, bend: 0.25, width: 0.44, rot: 0, soft: 0.1, i: 1.0 }],
  ['#contact', { y0: 0.2, y1: -0.9, bend: 0.3, width: 0.5, rot: 0, soft: 0.05, i: 1.15 }],
];
// on a phone the band runs from top to bottom, so it reads as light pouring down the screen
const NARROW: [string, State][] = [
  ['.hero', { y0: -1.1, y1: 0.6, bend: 0.3, width: 0.34, rot: 0, soft: 0, i: 1.1 }],
  ['#what', { y0: 0.9, y1: -0.7, bend: 0.25, width: 0.36, rot: 0, soft: 0.1, i: 0.9 }],
  ['#knocklane', { y0: 1.0, y1: -0.4, bend: -0.25, width: 0.36, rot: 0, soft: 0.15, i: 0.85 }],
  ['.lime-sec', { y0: 0.6, y1: -0.9, bend: 0.2, width: 0.4, rot: 0, soft: 0.05, i: 1.05 }],
  ['#proof', { y0: 1.0, y1: -1.0, bend: -0.3, width: 0.36, rot: 0, soft: 0, i: 1.15 }],
  ['#setup', { y0: 0.6, y1: -1.1, bend: 0.25, width: 0.34, rot: 0, soft: 0.1, i: 0.95 }],
  ['#contact', { y0: 0.2, y1: -0.9, bend: 0.3, width: 0.38, rot: 0, soft: 0.05, i: 1.1 }],
];

export const aura: State & { on: boolean } = { ...WIDE[0][1], on: false };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
let tops: number[] = [];
let table = WIDE;

function measure() {
  table = innerWidth <= 820 ? NARROW : WIDE;
  tops = table.map(([sel]) => {
    const el = document.querySelector(sel);
    return el ? el.getBoundingClientRect().top + scrollY : 0;
  });
}

function target(): State {
  const mid = scrollY + innerHeight * 0.5;
  let k = 0;
  while (k < tops.length - 1 && mid >= tops[k + 1]) k++;
  const a = table[k][1];
  const b = table[Math.min(k + 1, table.length - 1)][1];
  const span = (tops[k + 1] ?? tops[k] + innerHeight) - tops[k];
  const local = Math.min(1, Math.max(0, (mid - tops[k]) / span));
  // glide the whole way through each section, never hold still
  const f = k + 1 < tops.length ? ease(local) : 0;
  const out = {} as State;
  keys.forEach((key) => { out[key] = lerp(a[key], b[key], f); });
  // and within a section the band slides down a little as you scroll, so it always reads as pouring down
  const drift = (local - 0.5) * 0.35;
  out.y0 -= drift; out.y1 -= drift;
  return out;
}

export function startAura(reduced: boolean) {
  const layer = document.querySelector<HTMLElement>('.aura');
  measure();
  addEventListener('resize', measure);
  // ScrollTrigger pins change the page height, so measure again whenever it refreshes
  import('gsap/ScrollTrigger').then(({ ScrollTrigger }) => ScrollTrigger.addEventListener('refresh', measure));
  aura.on = true;
  Object.assign(aura, target());
  const tick = (_t: number, dms: number) => {
    const k = reduced ? 1 : 1 - Math.exp(-Math.min(dms, 50) / 1000 * 2.2);
    const t = target();
    keys.forEach((key) => { aura[key] += (t[key] - aura[key]) * k; });
    if (layer) {
      // the CSS band (shown only until the WebGL fibres take over) follows the same path
      const asp = innerWidth / innerHeight;
      const ang = (Math.atan2((aura.y1 - aura.y0) * 0.5, asp * 1.25) - aura.rot) * 57.3;
      const mid = (aura.y0 + aura.y1) * 0.5 + aura.bend * 0.6;
      layer.style.transform = `translate3d(0,${(-mid * 50).toFixed(2)}vh,0) rotate(${(-ang).toFixed(2)}deg)`;
      layer.style.opacity = Math.min(1, aura.i * 0.6).toFixed(3);
    }
  };
  gsap.ticker.add(tick);
}
