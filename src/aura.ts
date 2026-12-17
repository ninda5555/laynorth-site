/**
 * The aura: one band of green light fixed behind the whole page. Each section has its own resting place for it
 * (low on the left in the hero, sweeping down through "Boring in the ways that matter", and so on). As the page
 * scrolls, the band glides from one place to the next. The WebGL layer draws it as fine fibres at full screen
 * resolution; the ribbon clip underneath (a Flow clip by Aninda) adds a soft moving glow and is the fallback
 * when WebGL is off.
 */
import { gsap } from 'gsap';

type State = { y0: number; y1: number; bend: number; width: number; rot: number; soft: number; i: number };
const keys = ['y0', 'y1', 'bend', 'width', 'rot', 'soft', 'i'] as const;

// one resting place per section, in page order
const WIDE: [string, State][] = [
  ['.hero', { y0: -1.15, y1: 0.55, bend: 0.28, width: 0.28, rot: 0, soft: 0, i: 1 }],
  ['#what', { y0: -1.35, y1: -0.3, bend: 0.22, width: 0.3, rot: 0, soft: 0.3, i: 0.6 }],
  ['#knocklane', { y0: 1.3, y1: 0.6, bend: -0.2, width: 0.3, rot: 0, soft: 0.55, i: 0.35 }],
  ['.lime-sec', { y0: 0.55, y1: -0.45, bend: 0.12, width: 0.34, rot: 0, soft: 0.25, i: 0.85 }],
  ['#proof', { y0: 0.95, y1: -0.9, bend: -0.25, width: 0.3, rot: 0, soft: 0.05, i: 1 }],
  ['#setup', { y0: -0.55, y1: -1.25, bend: 0.2, width: 0.28, rot: 0, soft: 0.45, i: 0.55 }],
  ['#contact', { y0: -1.25, y1: -1.05, bend: 0.12, width: 0.3, rot: 0, soft: 0.6, i: 0.35 }],
];
// on a phone the band runs from top to bottom, so it reads as light pouring down the page
const NARROW: [string, State][] = [
  ['.hero', { y0: -1.2, y1: 0.4, bend: 0.25, width: 0.22, rot: -1.15, soft: 0, i: 0.95 }],
  ['#what', { y0: -1.5, y1: -0.6, bend: 0.2, width: 0.24, rot: -1.25, soft: 0.3, i: 0.55 }],
  ['#knocklane', { y0: 1.2, y1: 0.7, bend: -0.2, width: 0.24, rot: -1.0, soft: 0.5, i: 0.3 }],
  ['.lime-sec', { y0: 0.4, y1: -0.5, bend: 0.15, width: 0.26, rot: -1.2, soft: 0.25, i: 0.8 }],
  ['#proof', { y0: 0.9, y1: -0.9, bend: -0.2, width: 0.24, rot: -1.1, soft: 0.05, i: 0.95 }],
  ['#setup', { y0: -0.6, y1: -1.3, bend: 0.2, width: 0.22, rot: -1.2, soft: 0.45, i: 0.5 }],
  ['#contact', { y0: -1.3, y1: -1.1, bend: 0.1, width: 0.24, rot: -1.1, soft: 0.6, i: 0.3 }],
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
  const span = (tops[k + 1] ?? tops[k] + 1) - tops[k];
  // hold each resting place through most of its section, then glide in the last 45%
  const f = k + 1 < tops.length ? ease(Math.min(1, Math.max(0, ((mid - tops[k]) / span - 0.55) / 0.45))) : 0;
  const out = {} as State;
  keys.forEach((key) => { out[key] = lerp(a[key], b[key], f); });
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
      // the clip's own ribbons rise at about 62 degrees; turn it to follow the band
      const asp = innerWidth / innerHeight;
      const ang = (Math.atan2((aura.y1 - aura.y0) * 0.5, asp * 1.25) - aura.rot) * 57.3;
      const mid = (aura.y0 + aura.y1) * 0.5 + aura.bend;
      layer.style.transform = `translate3d(0,${(-mid * 50).toFixed(2)}vh,0) rotate(${(62 - ang).toFixed(2)}deg)`;
      layer.style.opacity = (aura.i * (0.28 + 0.3 * aura.soft)).toFixed(3);
    }
  };
  gsap.ticker.add(tick);
}
