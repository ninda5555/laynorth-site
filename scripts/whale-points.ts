// Samples the code-generated whale for the still frames (poster and Open Graph image). Run with Node >= 22.18.
import { Mesh, Vector3 } from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { buildWhaleMesh, buildWhaleLines } from '../src/three/whaleGeometry.ts';
import { writeFileSync } from 'node:fs';

const geo = buildWhaleMesh();
const sampler = new MeshSurfaceSampler(new Mesh(geo)).build();
const p = new Vector3(); const n = new Vector3();
const pts: number[] = [];
for (let i = 0; i < 60000; i++) { sampler.sample(p, n); pts.push(+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4), +n.x.toFixed(3), +n.y.toFixed(3), +n.z.toFixed(3)); }
const lines = Array.from(buildWhaleLines().getAttribute('position').array as Float32Array, (v) => +v.toFixed(4));
writeFileSync(process.argv[2] ?? '/tmp/whale.json', JSON.stringify({ pts, lines }));
console.log('points', pts.length / 6, 'line verts', lines.length / 3, 'tris', geo.getAttribute('position').count / 3);
