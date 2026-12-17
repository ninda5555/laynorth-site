import './styles/home-entry.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { story, screenIndex, type Tier } from './story';

gsap.registerPlugin(ScrollTrigger);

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
if (debug) {
  const c = document.createElement('canvas');
  debugLine(`tier=${tier} webgl2=${!!c.getContext('webgl2')} cores=${navigator.hardwareConcurrency}`);
  addEventListener('error', (e) => debugLine(`error: ${e.message}`));
}

/* ---------- smooth scroll on the GSAP ticker ---------- */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ anchors: { offset: -64 }, lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---------- story progress (read by the 3D world) ---------- */
const mm = gsap.matchMedia();
const track = (trigger: string, key: keyof typeof story, start: string, end: string | (() => number)) =>
  ScrollTrigger.create({ trigger, start, end, onUpdate: (s) => ((story[key] as number) = s.progress), onRefresh: (s) => ((story[key] as number) = s.progress) });

track('.hero', 'hero', 'top top', 'bottom top');
track('#what', 'what', 'top 75%', 'bottom 25%');
track('#setup', 'setup', 'top 80%', 'bottom 45%');
track('#contact', 'contact', 'top 85%', () => ScrollTrigger.maxScroll(window));

const phone = document.querySelector<HTMLElement>('.phone');
story.phone = phone;
const shots = phone ? [...phone.querySelectorAll('img')] : [];
const names = ['Inbox', 'Calendar', 'Chat summary', 'Daily cash'];
const screenName = document.querySelector('.screen-name');
let shown = 0;
const showScreen = () => {
  const i = screenIndex();
  if (i === shown) return;
  shots[shown]?.classList.remove('on');
  shots[i]?.classList.add('on');
  if (screenName) screenName.textContent = names[i];
  shown = i;
};
const knockUpdate = (s: ScrollTrigger) => {
  story.knock = s.progress;
  showScreen();
};
mm.add('(min-width: 821px)', () => {
  // desktop: pin Knocklane while the whale becomes a phone and the screens step through
  ScrollTrigger.create({ trigger: '#knocklane', pin: '#knocklane .pin', start: 'top top', end: '+=220%', anticipatePin: 1, onUpdate: knockUpdate, onRefresh: knockUpdate });
});
mm.add('(max-width: 820px)', () => {
  // phones: no pinning, the story runs on normal scroll
  ScrollTrigger.create({ trigger: '.device', start: 'top 85%', end: 'bottom 15%', onUpdate: knockUpdate, onRefresh: knockUpdate });
});

/* ---------- section entrances ---------- */
if (!reduced) {
  ScrollTrigger.batch('[data-r]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 }),
  });
  gsap.from('.product .copy > *', {
    opacity: 0, y: 26, duration: 1.1, ease: 'expo.out', stagger: 0.07,
    scrollTrigger: { trigger: '#knocklane', start: 'top 70%', once: true },
  });
  gsap.to('.trace span', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 75%', end: 'bottom 55%', scrub: true } });
}
// one service row lights at a time while the mark's matching layer glows
const rows = [...document.querySelectorAll('.row')];
ScrollTrigger.create({
  trigger: '#what', start: 'top 75%', end: 'bottom 25%',
  onUpdate: (s) => {
    const lit = Math.min(2, Math.floor(Math.min(1, Math.max(0, (s.progress - 0.1) / 0.75)) * 3));
    rows.forEach((r, i) => r.classList.toggle('lit', i === lit && s.isActive));
  },
  onLeave: () => rows.forEach((r) => r.classList.remove('lit')),
  onLeaveBack: () => rows.forEach((r) => r.classList.remove('lit')),
});

/* ---------- HUD: real data only ---------- */
const ist = document.querySelector('[data-ist]');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { if (ist) ist.textContent = `IST ${fmt.format(new Date())}`; };
tick();
setInterval(tick, 15000);
const depthEl = document.querySelector('[data-depth]');
const indexEl = document.querySelector('[data-index]');
let lastDepth = -1;
ScrollTrigger.create({
  start: 0, end: () => ScrollTrigger.maxScroll(window),
  onUpdate: (s) => {
    const d = Math.round(s.progress * 1000);
    if (d !== lastDepth && depthEl) { depthEl.textContent = String(d).padStart(4, '0'); lastDepth = d; }
  },
});
document.querySelectorAll<HTMLElement>('[data-scene]').forEach((el) => {
  ScrollTrigger.create({
    trigger: el, start: 'top 50%', end: 'bottom 50%',
    onToggle: (s) => { if (s.isActive && indexEl) indexEl.textContent = `0${el.dataset.scene}`; },
  });
});

/* ---------- boot line (first visit per session, never over the hero text) ---------- */
const boot = document.querySelector<HTMLElement>('.boot');
const showHud = () => root.classList.add('hud-on');
if (boot && !reduced && !sessionStorage.getItem('ln-boot') && innerWidth > 820) {
  sessionStorage.setItem('ln-boot', '1');
  import('gsap/ScrambleTextPlugin').then(({ ScrambleTextPlugin }) => {
    gsap.registerPlugin(ScrambleTextPlugin);
    const lines = ['> initializing laynorth.core', '> loading whale.hologram', '> system online ✓'];
    const tl = gsap.timeline({ onComplete: () => { gsap.to(boot, { opacity: 0, duration: 0.3, onComplete: () => { boot.textContent = ''; showHud(); } }); } });
    lines.forEach((l) => tl.to(boot, { duration: 0.38, scrambleText: { text: l, chars: '01<>/_', speed: 1.2 }, ease: 'none' }).to({}, { duration: 0.06 }));
  }).catch(showHud);
} else {
  showHud();
}

/* ---------- desktop pointer: glow ring and magnetic booking buttons ---------- */
if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const ring = document.createElement('div');
  ring.className = 'ring';
  ring.setAttribute('aria-hidden', 'true');
  document.body.append(ring);
  const rx = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'expo.out' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'expo.out' });
  addEventListener('pointermove', (e) => {
    rx(e.clientX); ry(e.clientY);
    ring.classList.add('on');
    ring.classList.toggle('hot', !!(e.target as Element).closest?.('a,button'));
    story.pointer.x = (e.clientX / innerWidth) * 2 - 1;
    story.pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => ring.classList.remove('on'));
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((b) => {
    const mx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'expo.out' });
    const my = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'expo.out' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      mx((e.clientX - (r.left + r.width / 2)) * 0.25);
      my((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    b.addEventListener('pointerleave', () => { mx(0); my(0); });
  });
}

/* ---------- phone tilt moves the whale, only after a tap ---------- */
if (!reduced && matchMedia('(pointer: coarse)').matches) {
  addEventListener('pointerdown', async () => {
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (!DOE) return;
    try { if (DOE.requestPermission && (await DOE.requestPermission()) !== 'granted') return; } catch { return; }
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null) return;
      story.pointer.x = Math.max(-1, Math.min(1, e.gamma / 30));
      story.pointer.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    }, { passive: true });
  }, { once: true, passive: true });
}

/* ---------- the 3D world: loads after first paint, when the browser is idle ---------- */
function loadWorld() {
  if (tier === 'static') return;
  const canvas = document.querySelector<HTMLCanvasElement>('#world');
  if (!canvas) return;
  import('./three/world')
    .then(({ startWorld }) => startWorld(canvas, tier as 'high' | 'low', () => setTier('static'), !!forced))
    .then(() => requestAnimationFrame(() => { if (tier !== 'static') root.classList.add('world-on'); }))
    .catch((err) => {
      setTier('static');
      if (debug) debugLine(`world failed: ${err?.message ?? err}`);
    });
}
// The hero shows a still frame of the same scene first; the live 3D takes over on the first
// scroll, touch, key or pointer move, or a few seconds after the page has loaded.
let worldStarted = false;
const startWorldOnce = () => { if (!worldStarted) { worldStarted = true; loadWorld(); } };
(['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown', 'scroll'] as const).forEach((e) =>
  addEventListener(e, startWorldOnce, { once: true, passive: true }));
const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 500));
// On phones the live 3D waits for the first touch or scroll, so the first load stays light.
const later = () => { if (!matchMedia('(pointer: coarse), (max-width: 820px)').matches) setTimeout(() => idle(startWorldOnce), 4000); };
if (document.readyState === 'complete') later();
else addEventListener('load', later, { once: true });

addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
