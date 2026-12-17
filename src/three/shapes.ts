/**
 * Every 3D shape on the site is made of the same dots. Each function returns one point of a shape
 * for particle i, in a box roughly 2 units wide centred on 0. A seeded random keeps the shapes the
 * same on every visit (and lets scripts/dot-points.ts render the same mark for the still frames).
 */
export type V3 = [number, number, number];
export type Rand = () => number;

export function rng(seed = 7): Rand {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const jitter = (r: Rand, s: number) => (r() - 0.5) * s;

/** A random point on a segment, thickened. */
function seg(r: Rand, ax: number, ay: number, bx: number, by: number, half: number): [number, number] {
  const t = r();
  const dx = bx - ax, dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  const o = (r() * 2 - 1) * half;
  return [ax + dx * t - (dy / l) * o, ay + dy * t + (dx / l) * o];
}

/** A random point on a rounded rectangle outline. */
function rrect(r: Rand, w: number, h: number, rad: number): [number, number] {
  const sw = w - 2 * rad, sh = h - 2 * rad;
  const per = 2 * (sw + sh) + 2 * Math.PI * rad;
  let d = r() * per;
  const hw = w / 2, hh = h / 2;
  if (d < sw) return [-hw + rad + d, hh];
  d -= sw;
  if (d < sw) return [-hw + rad + d, -hh];
  d -= sw;
  if (d < sh) return [hw, -hh + rad + d];
  d -= sh;
  if (d < sh) return [-hw, -hh + rad + d];
  d -= sh;
  const a = d / rad;
  const q = Math.floor(a / (Math.PI / 2));
  const cx = q === 0 || q === 3 ? hw - rad : -hw + rad;
  const cy = q < 2 ? hh - rad : -hh + rad;
  return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
}

function disc(r: Rand, cx: number, cy: number, rad: number): [number, number] {
  const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
  return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
}

/* ---------- the Laynorth mark (favicon.svg, viewBox 120x100) ---------- */
const M = (x: number, y: number): [number, number] => [(x - 60) / 50, -(y - 50) / 50];

/** Returns the point and its layer: 0 top diamond, 1 middle chevron, 2 bottom chevron (white), 3 halo. */
export function markPoint(r: Rand): { p: V3; layer: number } {
  const u = r();
  if (u < 0.5) {
    // diamond, filled: pick a point in the rhombus
    const s = r() * 2 - 1, t = r() * 2 - 1;
    const x = (s - t) / 2, y = (s + t) / 2; // rotated square -> rhombus
    const [cx, cy] = M(60, 31.5);
    return { p: [cx + x * (48 / 50), cy + y * (23.5 / 50), jitter(r, 0.1) + 0.14], layer: 0 };
  }
  if (u < 0.94) {
    const layer = u < 0.72 ? 1 : 2;
    const y0 = layer === 1 ? 48 : 66;
    const left = r() < 0.5;
    const [ax, ay] = M(left ? 12 : 108, y0);
    const [bx, by] = M(60, y0 + 24);
    const [x, y] = seg(r, ax, ay, bx, by, 3.75 / 50);
    return { p: [x, y, jitter(r, 0.1) + (layer === 1 ? 0 : -0.14)], layer };
  }
  // a loose halo of sparks around the mark
  const a = r() * Math.PI * 2, d = 1.15 + r() * 0.5;
  return { p: [Math.cos(a) * d, Math.sin(a) * d * 0.8, jitter(r, 0.8)], layer: 3 };
}

/* ---------- chat: a speech bubble with typing dots ---------- */
export function chatPoint(r: Rand): V3 {
  const u = r();
  let x: number, y: number;
  if (u < 0.55) [x, y] = rrect(r, 1.9, 1.25, 0.3);
  else if (u < 0.63) {
    // tail, bottom left
    [x, y] = r() < 0.5 ? seg(r, -0.55, -0.625, -0.8, -0.98, 0.012) : seg(r, -0.8, -0.98, -0.25, -0.625, 0.012);
  } else if (u < 0.93) {
    const k = Math.floor(r() * 3);
    [x, y] = disc(r, -0.45 + k * 0.45, 0, 0.13);
  } else [x, y] = [jitter(r, 1.7), jitter(r, 1.05)];
  return [x, y + 0.1, jitter(r, 0.08)];
}

/* ---------- web: a browser window with a page inside ---------- */
export function webPoint(r: Rand): V3 {
  const u = r();
  let x: number, y: number;
  const W = 2.1, H = 1.45, top = H / 2;
  if (u < 0.36) [x, y] = rrect(r, W, H, 0.08);
  else if (u < 0.43) [x, y] = seg(r, -W / 2, top - 0.22, W / 2, top - 0.22, 0.006);
  else if (u < 0.48) { const k = Math.floor(r() * 3); [x, y] = disc(r, -W / 2 + 0.14 + k * 0.1, top - 0.11, 0.032); }
  else if (u < 0.6) [x, y] = [-0.88 + r() * 0.95, top - 0.42 + jitter(r, 0.14)];
  else if (u < 0.8) { const k = Math.floor(r() * 4); [x, y] = seg(r, -0.88, top - 0.68 - k * 0.15, -0.88 + (k === 3 ? 0.55 : 0.95), top - 0.68 - k * 0.15, 0.01); }
  else { [x, y] = rrect(r, 0.68, 0.8, 0.04); x += 0.55; y += -0.15; }
  return [x, y, jitter(r, 0.08)];
}

/* ---------- ads: bars that grow and a line that climbs ---------- */
export function adsPoint(r: Rand): V3 {
  const u = r();
  let x: number, y: number;
  const base = -0.7;
  const heights = [0.45, 0.72, 1.0, 1.38];
  if (u < 0.52) {
    const k = Math.floor(r() * 4);
    x = -0.78 + k * 0.42 + r() * 0.26;
    y = base + r() * heights[k];
  } else if (u < 0.59) [x, y] = seg(r, -0.95, base - 0.04, 0.95, base - 0.04, 0.006);
  else if (u < 0.9) {
    const pts = [[-0.9, -0.15], [-0.4, 0.12], [0.0, -0.02], [0.45, 0.45], [0.85, 0.82]];
    const k = Math.floor(r() * 4);
    [x, y] = seg(r, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 0.014);
  } else {
    // arrow head
    [x, y] = r() < 0.5 ? seg(r, 0.85, 0.82, 0.62, 0.8, 0.012) : seg(r, 0.85, 0.82, 0.83, 0.58, 0.012);
  }
  return [x, y + 0.05, jitter(r, 0.1)];
}

/* ---------- Knocklane phone: bezel, screen, camera notch, chat rows (unit-wide box) ---------- */
export function phonePoint(r: Rand): V3 {
  const A = 1385 / 640; // screen aspect; the HTML phone has the same ratio
  const u = r();
  let x: number, y: number, z = 0;
  if (u < 0.5) { [x, y] = rrect(r, 1, A, 0.14); z = jitter(r, 0.04); }
  else if (u < 0.62) [x, y] = rrect(r, 0.93, A - 0.07, 0.11);
  else if (u < 0.66) { [x, y] = rrect(r, 0.3, 0.06, 0.03); y += A / 2 - 0.08; }
  else {
    const row = Math.floor(r() * 26);
    y = A / 2 - 0.2 - row * ((A - 0.35) / 26);
    x = -0.38 + r() * (row % 3 === 0 ? 0.5 : 0.76);
    z = -0.02;
  }
  return [x, y / A, z];
}

/* ---------- setup: three strands; the shader turns them into a moving helix across the page ---------- */
export function wavePoint(r: Rand): V3 {
  return [r() * 2 - 1, Math.floor(r() * 3), r() * 2 - 1];
}

/* ---------- contact: a globe of dots with two orbits ---------- */
export function globePoint(r: Rand, i: number, n: number): V3 {
  if (r() < 0.74) {
    // Fibonacci sphere, evenly spread
    const k = i + 0.5;
    const phi = Math.acos(1 - (2 * k) / n);
    const th = Math.PI * (1 + Math.sqrt(5)) * k;
    return [Math.cos(th) * Math.sin(phi), Math.cos(phi), Math.sin(th) * Math.sin(phi)];
  }
  const a = r() * Math.PI * 2, rad = 1.35 + jitter(r, 0.03);
  const tilt = r() < 0.5 ? 0.45 : -0.6;
  const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
  return [x, z * Math.sin(tilt), z * Math.cos(tilt)];
}
