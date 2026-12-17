// Samples the dot shapes for the still frames (poster and Open Graph image) and a contact sheet.
// Run with Node >= 22.18: node scripts/dot-points.ts /tmp/dots.json
import { writeFileSync } from 'node:fs';
import { rng, markPoint, chatPoint, webPoint, adsPoint, globePoint } from '../src/three/shapes.ts';

const N = 20000;
const r = rng(11);
const out: Record<string, number[]> = { mark: [], chat: [], web: [], ads: [], globe: [] };
for (let i = 0; i < N; i++) {
  const m = markPoint(r);
  out.mark.push(...m.p, m.layer);
  out.chat.push(...chatPoint(r));
  out.web.push(...webPoint(r));
  out.ads.push(...adsPoint(r));
  out.globe.push(...globePoint(r, i, N));
}
for (const k of Object.keys(out)) out[k] = out[k].map((v) => +v.toFixed(4));
writeFileSync(process.argv[2] ?? '/tmp/dots.json', JSON.stringify(out));
console.log('dots', N);
