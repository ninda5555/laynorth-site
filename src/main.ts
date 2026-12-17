import './styles/home-entry.css';
import type { Tier } from './story';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');
if (reduced) root.classList.add('no-motion');

/* ---------- quality tier ---------- */
const params = new URLSearchParams(location.search);
const forced = params.get('tier');
const debug = params.has('debug');
const debugLine = (t: string) => {
  const el = document.createElement('p');
  el.className = 'debug';
  el.textContent = t;
  document.body.append(el);
};
function detectTier(): Tier {
  if (forced === 'high' || forced === 'low' || forced === 'static') return forced;
  if (reduced) return 'static';
  return 'high';
}
function probeTier(): Tier {
  if (forced === 'high' || forced === 'low' || forced === 'static') return forced;
  if (reduced) return 'static';
  try {
    const c = document.createElement('canvas');
    if (!(c.getContext('webgl2') || c.getContext('webgl'))) return 'static';
  } catch {
    return 'static';
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency || 4;
  if (cores <= 4 || (nav.deviceMemory ?? 8) <= 4 || nav.connection?.saveData) return 'low';
  return 'high';
}
let tier = detectTier();
const setTier = (t: Tier) => {
  tier = t;
  root.dataset.tier = t;
  root.classList.toggle('tier-static', t === 'static');
  if (t === 'static') root.classList.remove('world-on');
};
setTier(tier);
if (debug) addEventListener('error', (e) => debugLine(`error: ${e.message}`));
const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 500));

/* ---------- intro: a loading counter, then the logo tile opens into the page (first visit per session) ---------- */
const intro = document.querySelector<HTMLElement>('.intro');
let seen = true;
try { seen = !!sessionStorage.getItem('ln-intro'); sessionStorage.setItem('ln-intro', '1'); } catch { /* private mode */ }
if (intro && !reduced && !seen) {
  intro.hidden = false;
  const count = intro.querySelector('.intro-count');
  const t0 = performance.now();
  let target = 35, shown = 0, done = false;
  // the counter follows real loading: fonts, then the whole page
  document.fonts?.ready.then(() => { target = Math.max(target, 80); });
  const full = () => { target = 100; };
  if (document.readyState === 'complete') full(); else addEventListener('load', full, { once: true });
  const step = (now: number) => {
    // never hold the page longer than 1.1 s
    if (now - t0 > 1100) target = 100;
    shown += (target - shown) * 0.18 + (target > shown ? 0.6 : 0);
    if (shown > target) shown = target;
    if (count) count.textContent = String(Math.round(shown)).padStart(3, '0');
    if (shown >= 100 && !done) {
      done = true;
      // the lime screen shrinks into the logo tile, then the tile fades into the page
      intro.classList.add('shrink');
      setTimeout(() => intro.classList.add('out'), 780);
      setTimeout(() => intro.remove(), 1350);
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
} else intro?.remove();

/* ---------- Flow clips (Aninda's own generated clips): load only near the screen, never on Save-Data ---------- */
const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
if (!saveData) {
  root.classList.add('clips-on');
  const wake = (v: HTMLVideoElement) => {
    if (v.dataset.loaded) return;
    v.dataset.loaded = '1';
    v.querySelectorAll<HTMLSourceElement>('source[data-src]').forEach((s) => { s.src = s.dataset.src!; });
    v.preload = 'auto';
    v.load();
  };
  const play = (v: HTMLVideoElement) => { if (!reduced) v.play().catch(() => {}); };
  const vids = [...document.querySelectorAll<HTMLVideoElement>('video[data-clip]')];
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target as HTMLVideoElement;
    if (e.isIntersecting) {
      wake(v);
      if (v.loop || !v.dataset.played) { v.dataset.played = '1'; play(v); }
    } else if (v.loop) v.pause();
  }), { rootMargin: '160px 0px' });
  // the aura clip waits until the page has loaded, so the first screen stays light
  const auraClip = vids.find((v) => v.dataset.clip === 'aura');
  const startAuraClip = () => idle(() => { if (auraClip) { wake(auraClip); play(auraClip); } });
  if (document.readyState === 'complete') startAuraClip(); else addEventListener('load', startAuraClip, { once: true });
  vids.filter((v) => v !== auraClip).forEach((v) => io.observe(v));
}

/* ---------- IST clock for the HUD (real data only) ---------- */
const ist = document.querySelector('[data-ist]');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { if (ist) ist.textContent = `IST ${fmt.format(new Date())}`; };
tick();
setInterval(tick, 15000);

/* ---------- motion loads once the page is idle; the hero animates in pure CSS meanwhile ---------- */
// Phones load it on the first touch, so the first load costs almost nothing; desktops load it when idle.
const phone = matchMedia('(pointer: coarse), (max-width: 820px)').matches;
const motionReady = new Promise<void>((resolve) => {
  let started = false;
  const load = () => {
    if (started) return;
    started = true;
    import('./motion').then((m) => { m.initMotion(reduced); resolve(); }).catch(() => resolve());
  };
  if (phone) {
    (['touchstart', 'pointerdown', 'wheel', 'keydown'] as const).forEach((e) => addEventListener(e, load, { once: true, passive: true }));
  } else {
    const go = () => idle(load);
    if (document.readyState === 'complete') go();
    else addEventListener('load', go, { once: true });
  }
});


/* ---------- the 3D world: loads after first paint, when the browser is idle ---------- */
function loadWorld() {
  setTier(probeTier());
  if (debug) debugLine(`tier=${tier} cores=${navigator.hardwareConcurrency}`);
  if (tier === 'static') return;
  const canvas = document.querySelector<HTMLCanvasElement>('#world');
  if (!canvas) return;
  motionReady
    .then(() => import('./three/world'))
    .then(({ startWorld }) => startWorld(canvas, tier as 'high' | 'low', () => setTier('static'), !!forced))
    .then(() => requestAnimationFrame(() => { if (tier !== 'static') root.classList.add('world-on'); }))
    .catch((err) => {
      setTier('static');
      if (debug) debugLine(`world failed: ${err?.message ?? err}`);
    });
}
// The hero shows a still frame of the same scene first; the live 3D takes over on the first
// touch, wheel, key or pointer move (a real person), or a few seconds after load on desktop.
let worldStarted = false;
const startWorldOnce = () => { if (!worldStarted) { worldStarted = true; loadWorld(); } };
(['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown'] as const).forEach((e) =>
  addEventListener(e, startWorldOnce, { once: true, passive: true }));
// On phones the live 3D waits for the first touch or scroll, so the first load stays light.
const later = () => { if (!phone) setTimeout(() => idle(startWorldOnce), 4000); };
if (document.readyState === 'complete') later();
else addEventListener('load', later, { once: true });

