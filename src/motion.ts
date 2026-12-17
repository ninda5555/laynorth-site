import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { story, screenIndex, smooth } from './story';
import { startAura } from './aura';

/** Scroll story, smooth scroll, reveals, HUD readouts and pointer effects. Loaded after the page is idle. */
export function initMotion(reduced: boolean) {
gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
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
track('#proof', 'proof', 'top 80%', 'bottom 30%');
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
const flowSteps = [...document.querySelectorAll('.flow li')];
const device = document.querySelector<HTMLElement>('.device');
const knockUpdate = (s: ScrollTrigger) => {
  story.knock = s.progress;
  showScreen();
  // the sample flow lights up step by step while the phone builds
  const lit = Math.floor(Math.max(0, (s.progress - 0.45) / 0.45) * flowSteps.length + 0.001);
  flowSteps.forEach((li, i) => li.classList.toggle('on', i < lit));
  // with the Flow clip: the rain builds the clip's phone first, then the real app screens fade in over it
  if (root.classList.contains('clips-on') && phone && device) {
    const on = smooth(0.4, 0.55, s.progress);
    phone.style.setProperty('--phone', on.toFixed(3));
    device.style.setProperty('--clip', (1 - 0.82 * on).toFixed(3));
  }
};
mm.add('(min-width: 821px)', () => {
  // desktop: pin Knocklane while the dots stream into a phone and the screens step through
  ScrollTrigger.create({ trigger: '#knocklane', pin: '#knocklane .pin', start: 'top top', end: '+=260%', anticipatePin: 1, onUpdate: knockUpdate, onRefresh: knockUpdate });
});
mm.add('(max-width: 820px)', () => {
  // phones: no pinning, the story runs on normal scroll
  ScrollTrigger.create({ trigger: '.device', start: 'top 85%', end: 'bottom 15%', onUpdate: knockUpdate, onRefresh: knockUpdate });
});

/* ---------- the aura: one band of light behind the page, moved by scroll ---------- */
startAura(reduced);

/* ---------- the lime tile grows into a card and shrinks back as you scroll ---------- */
const lime = document.querySelector<HTMLElement>('.lime');
if (lime && !reduced) {
  ScrollTrigger.create({
    trigger: '.lime-sec', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: (s) => {
      const p = s.progress;
      const grow = smooth(0.08, 0.42, p) * (1 - smooth(0.72, 0.96, p));
      lime.style.setProperty('--grow', grow.toFixed(4));
      lime.style.setProperty('--txt', smooth(0.7, 1, grow).toFixed(3));
    },
  });
}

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
// one service row lights at a time while the dots draw that service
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
const depthEl = document.querySelector('[data-depth]');
const indexEl = document.querySelector('[data-index]');
let lastDepth = -1;
ScrollTrigger.create({
  start: 0, end: 'max',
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
    const lines = ['> initializing laynorth.core', '> assembling dot.field', '> system online ✓'];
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
    story.hover = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { ring.classList.remove('on'); story.hover = false; });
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

/* ---------- phone tilt turns the dot shapes, only after a tap ---------- */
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


/* ---------- interface effects (adapted from React Bits) ---------- */
if (!reduced) import('./fx/effects').then((m) => m.initEffects()).catch(() => {});

// hide the not-yet-revealed blocks only now, so nothing is hidden if this file never loads
if (!reduced) {
  root.classList.add('motion-ready');
  ScrollTrigger.refresh();
}
}
