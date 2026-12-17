import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * A stylised blue whale, generated in code (no model file to download).
 * Head points to +x, length 2 * HALF_LEN, belly toward -y.
 * Returns the solid mesh (for the hologram + surface sampling) and line segments (for the wireframe).
 */
export const HALF_LEN = 3;
const SEG_U = 96; // along the body
const SEG_V = 40; // around the body

/** Body radius along the length, u = 0 at the tail stock, 1 at the snout. */
function radius(u: number): number {
  const f = Math.pow(u, 1.05) * Math.pow(1 - u, 0.36);
  const fmax = Math.pow(0.745, 1.05) * Math.pow(0.255, 0.36);
  return 0.03 + 0.64 * (f / fmax);
}

/** Point on the body surface. */
function bodyPoint(u: number, v: number, out: Vector3): Vector3 {
  const x = -HALF_LEN + u * 2 * HALF_LEN;
  const r = radius(u);
  const s = Math.sin(v);
  const c = Math.cos(v);
  // blue whales are long and flat-headed: flatten the top of the head, round the belly
  const headFlat = 1 - 0.32 * smoothstep(0.78, 1, u);
  // the tail stock is tall and narrow
  const comp = smoothstep(0.38, 0.0, u);
  const yScale = (s > 0 ? 0.84 * headFlat : 0.92) * (1 + 0.2 * comp);
  const zScale = 1 - 0.45 * comp;
  const center = 0.05 * Math.sin(Math.PI * u) - 0.04 * smoothstep(0.7, 1, u);
  out.set(x, center + r * s * yScale, r * c * zScale);
  return out;
}

function smoothstep(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function buildBody(): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p = new Vector3();
  for (let i = 0; i <= SEG_U; i++) {
    const u = i / SEG_U;
    for (let j = 0; j <= SEG_V; j++) {
      const v = (j / SEG_V) * Math.PI * 2;
      bodyPoint(u, v, p);
      pos.push(p.x, p.y, p.z);
      uv.push(u, j / SEG_V);
    }
  }
  const row = SEG_V + 1;
  for (let i = 0; i < SEG_U; i++) {
    for (let j = 0; j < SEG_V; j++) {
      const a = i * row + j;
      const b = a + row;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

function flat(points: [number, number][], depth: number): ExtrudeGeometry {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
}

/** Tail flukes: a wide swept-back shape in the horizontal plane, with a centre notch. */
function buildFlukes(): BufferGeometry {
  const half: [number, number][] = [
    [0.12, 0], [0.05, 0.16], [-0.12, 0.42], [-0.34, 0.74], [-0.52, 0.98], [-0.62, 1.04],
    [-0.6, 0.9], [-0.5, 0.62], [-0.46, 0.34], [-0.52, 0.12], [-0.6, 0],
  ];
  const outline: [number, number][] = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [x, -y] as [number, number])];
  const g = flat(outline, 0.05);
  g.translate(0, 0, -0.025);
  g.rotateX(-Math.PI / 2); // shape plane -> horizontal (x, z)
  g.translate(-HALF_LEN + 0.02, 0.02, 0);
  return g;
}

/** Long pectoral flippers, angled back and down. */
function buildFlipper(side: 1 | -1): BufferGeometry {
  const g = flat([[0.04, 0.09], [-0.35, 0.1], [-0.8, 0.06], [-1.15, 0], [-0.85, -0.04], [-0.35, -0.06], [0.04, -0.09]], 0.04);
  g.translate(0, 0, -0.02);
  g.rotateX(-Math.PI / 2);
  g.rotateY(side * 0.5); // swept back
  g.rotateX(side * 0.95); // angled down
  const anchor = new Vector3();
  bodyPoint(0.72, -Math.PI / 2 + side * 0.95, anchor);
  g.translate(anchor.x, anchor.y, anchor.z);
  return g;
}

/** Small dorsal fin far back, as on a blue whale. */
function buildDorsal(): BufferGeometry {
  const g = flat([[0.12, 0], [-0.12, 0.17], [-0.2, 0.15], [-0.18, 0]], 0.03);
  g.translate(0, 0, -0.015);
  const top = new Vector3();
  bodyPoint(0.24, Math.PI / 2, top);
  g.translate(top.x, top.y - 0.03, 0);
  return g;
}

function stripToShared(g: BufferGeometry): BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (!ng.getAttribute('normal')) ng.computeVertexNormals();
  for (const name of Object.keys(ng.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') ng.deleteAttribute(name);
  }
  return ng;
}

export function buildWhaleMesh(): BufferGeometry {
  const parts = [buildBody(), buildFlukes(), buildFlipper(1), buildFlipper(-1), buildDorsal()].map(stripToShared);
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('whale merge failed');
  merged.computeBoundingSphere();
  return merged;
}

/** Wireframe: rings and meridians on the body, plus the fluke outline and ventral grooves. */
export function buildWhaleLines(): BufferGeometry {
  const pts: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  const RINGS = 26;
  const MERIDIANS = 18;
  const STEPS = 64;
  for (let i = 1; i < RINGS; i++) {
    const u = Math.pow(i / RINGS, 0.92);
    for (let j = 0; j < STEPS; j++) {
      bodyPoint(u, (j / STEPS) * Math.PI * 2, a);
      bodyPoint(u, ((j + 1) / STEPS) * Math.PI * 2, b);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  for (let j = 0; j < MERIDIANS; j++) {
    const v = (j / MERIDIANS) * Math.PI * 2;
    for (let i = 0; i < 80; i++) {
      bodyPoint(i / 80, v, a);
      bodyPoint((i + 1) / 80, v, b);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  // ventral grooves: dense lines under the throat
  for (let k = -5; k <= 5; k++) {
    const v = -Math.PI / 2 + k * 0.09;
    for (let i = 0; i < 24; i++) {
      bodyPoint(0.62 + (i / 24) * 0.34, v, a);
      bodyPoint(0.62 + ((i + 1) / 24) * 0.34, v, b);
      pts.push(a.x, a.y - 0.004, a.z, b.x, b.y - 0.004, b.z);
    }
  }
  // mouth line and eye
  for (const v of [-0.42, Math.PI + 0.42]) {
    for (let i = 0; i < 20; i++) {
      bodyPoint(0.84 + (i / 20) * 0.155, v, a);
      bodyPoint(0.84 + ((i + 1) / 20) * 0.155, v, b);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    bodyPoint(0.85, v + (v < 0 ? 0.32 : -0.32), a);
    for (let k = 0; k < 10; k++) {
      const t1 = (k / 10) * Math.PI * 2, t2 = ((k + 1) / 10) * Math.PI * 2;
      const sz = Math.sign(a.z);
      pts.push(a.x + Math.cos(t1) * 0.03, a.y + Math.sin(t1) * 0.03, a.z + sz * 0.005, a.x + Math.cos(t2) * 0.03, a.y + Math.sin(t2) * 0.03, a.z + sz * 0.005);
    }
  }
  // fluke outline
  const half: [number, number][] = [
    [0.12, 0], [0.05, 0.16], [-0.12, 0.42], [-0.34, 0.74], [-0.52, 0.98], [-0.62, 1.04],
    [-0.6, 0.9], [-0.5, 0.62], [-0.46, 0.34], [-0.52, 0.12], [-0.6, 0],
  ];
  for (const s of [1, -1]) {
    for (let i = 0; i < half.length - 1; i++) {
      const [x1, z1] = half[i];
      const [x2, z2] = half[i + 1];
      pts.push(-HALF_LEN + x1, 0.02, s * z1, -HALF_LEN + x2, 0.02, s * z2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  return g;
}
