// After `vite build`: pin the JSON-LD block in the CSP by its hash, then check dist/ holds only the site.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = 'dist';
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
if (!m) throw new Error('JSON-LD block not found in dist/index.html');
const hash = `sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}`;
const headersPath = join(dist, '_headers');
const headers = readFileSync(headersPath, 'utf8');
if (!headers.includes('__JSONLD_HASH__')) throw new Error('CSP placeholder missing in _headers');
writeFileSync(headersPath, headers.replace('__JSONLD_HASH__', hash));
console.log('CSP script hash:', hash);

// Every HTML page must have no inline script except the JSON-LD block, and no inline style attributes.
for (const page of ['index.html', 'privacy.html', 'terms.html']) {
  const s = readFileSync(join(dist, page), 'utf8');
  const inline = [...s.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter((x) => !x[1].includes('application/ld+json'));
  if (inline.length) throw new Error(`${page}: inline script found`);
  if (/\sstyle="/.test(s)) throw new Error(`${page}: inline style attribute found`);
}

// The deploy folder may contain only site files.
const banned = [/\.map$/, /\.md$/, /(^|\/)\.env/, /(^|\/)node_modules\//, /(^|\/)\.git\//, /\.(ts|py|mjs)$/];
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(relative(dist, p)); });
walk(dist);
const bad = files.filter((f) => banned.some((r) => r.test(f)));
if (bad.length) throw new Error(`Not allowed in dist/: ${bad.join(', ')}`);
console.log(`dist/ ok: ${files.length} files`);

// Mirror the same headers into vercel.json, so a Vercel preview behaves like Cloudflare.
const finalHeaders = readFileSync(headersPath, 'utf8');
const rules = [];
let cur = null;
for (const line of finalHeaders.split('\n')) {
  if (!line.trim() || line.trim().startsWith('#')) continue;
  if (!/^\s/.test(line)) { cur = { path: line.trim(), headers: [] }; rules.push(cur); continue; }
  const i = line.indexOf(':');
  cur.headers.push({ key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
}
const toVercel = (p) => (p === '/*' ? '/(.*)' : p.replace(/\*$/, '(.*)').replace('/*.html', '/(.*).html'));
const vercel = {
  $schema: 'https://openapi.vercel.sh/vercel.json',
  framework: null,
  installCommand: 'echo "dist/ is prebuilt and committed"',
  buildCommand: 'echo "dist/ is prebuilt and committed"',
  outputDirectory: 'dist',
  cleanUrls: true,
  headers: rules.filter((r) => r.path.startsWith('/')).map((r) => ({ source: toVercel(r.path), headers: r.headers })),
};
writeFileSync('vercel.json', JSON.stringify(vercel, null, 2) + '\n');
console.log('vercel.json updated');
