import { BufferGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';

/**
 * The Laynorth mark (favicon.svg, viewBox 120x100) as three extruded layers:
 * 0 = top diamond (mint), 1 = middle chevron (mint), 2 = bottom chevron (white).
 * Units: the mark is ~1.8 wide, centred on its own layer.
 */
const S = 1 / 60;

function toLocal(x: number, y: number, cy: number) {
  return new Vector2((x - 60) * S, -(y - cy) * S);
}

/** A stroked V (two segments) with round-ish caps, as a closed polygon. */
function chevron(y0: number, depth: number, half = 3.75): ExtrudeGeometry {
  const a = [12, y0];
  const b = [60, y0 + 24];
  const c = [108, y0];
  const n1 = norm(b[0] - a[0], b[1] - a[1]);
  const n2 = norm(c[0] - b[0], c[1] - b[1]);
  // miter at the middle point
  const m = norm(n1[0] + n2[0], n1[1] + n2[1]);
  const ml = half / (m[0] * n1[0] + m[1] * n1[1]);
  const cy = y0 + 12;
  const pts = [
    toLocal(a[0] + n1[0] * half, a[1] + n1[1] * half, cy),
    toLocal(b[0] + m[0] * ml, b[1] + m[1] * ml, cy),
    toLocal(c[0] + n2[0] * half, c[1] + n2[1] * half, cy),
    toLocal(c[0] - n2[0] * half, c[1] - n2[1] * half, cy),
    toLocal(b[0] - m[0] * ml, b[1] - m[1] * ml, cy),
    toLocal(a[0] - n1[0] * half, a[1] - n1[1] * half, cy),
  ];
  return extrude(pts, depth);
}

function norm(dx: number, dy: number): [number, number] {
  const l = Math.hypot(dx, dy);
  // left-hand normal in SVG space
  return [-dy / l, dx / l];
}

function extrude(pts: Vector2[], depth: number) {
  const g = new ExtrudeGeometry(new Shape(pts), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

export function buildMarkLayers(): BufferGeometry[] {
  const depth = 0.12;
  const diamond = extrude(
    [toLocal(60, 8, 31.5), toLocal(108, 31, 31.5), toLocal(60, 55, 31.5), toLocal(12, 31, 31.5)],
    depth,
  );
  return [diamond, chevron(48, depth), chevron(66, depth)];
}

/** Rest heights of the three layers, matching their place in the logo. */
export const MARK_REST_Y = [(50 - 31.5) * S, (50 - 60) * S, (50 - 78) * S];
