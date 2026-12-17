/**
 * Small interface effects adapted from React Bits by David Haz (https://reactbits.dev):
 * Spotlight Card, Decrypted Text, Click Spark, Star Border and Shiny Text, rewritten in plain
 * TypeScript and CSS for this site. MIT + Commons Clause licence: see THIRD_PARTY_NOTICES.md.
 */
import { createDotGrid } from './dotGrid';

const MINT = '#a7f3a0';

/** Spotlight Card: a soft mint light and a lit edge follow the pointer over a block. */
function spotlight(fine: boolean) {
  if (!fine) return;
  document.querySelectorAll<HTMLElement>('[data-spot]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      el.classList.add('spot-on');
    });
    el.addEventListener('pointerleave', () => el.classList.remove('spot-on'));
  });
}

/** Decrypted Text: a heading resolves from random characters, left to right, the first time it shows. */
function decrypt() {
  const chars = '01<>/_#$%&*+=';
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const el = en.target as HTMLElement;
      const text = el.textContent ?? '';
      el.setAttribute('aria-label', text);
      const start = performance.now();
      const dur = 650 + text.length * 18;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / dur);
        const done = Math.floor(t * text.length);
        let out = '';
        for (let i = 0; i < text.length; i++) {
          const c = text[i];
          out += i < done || c === ' ' || c === '.' ? c : chars[(Math.random() * chars.length) | 0];
        }
        el.textContent = out;
        if (t < 1) requestAnimationFrame(tick);
        else { el.textContent = text; el.removeAttribute('aria-label'); }
      };
      requestAnimationFrame(tick);
    });
  }, { rootMargin: '0px 0px -15% 0px' });
  document.querySelectorAll<HTMLElement>('[data-decrypt]').forEach((el) => io.observe(el));
}

/** Click Spark: short mint lines burst out from every click or tap. */
function sparks() {
  const canvas = document.createElement('canvas');
  canvas.className = 'sparks';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let ratio = 1;
  const size = () => {
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
  };
  size();
  addEventListener('resize', size, { passive: true });
  type Burst = { x: number; y: number; t0: number; a0: number };
  const bursts: Burst[] = [];
  let raf = 0;
  const N = 9, DUR = 480, R = 26, LEN = 9;
  const draw = (now: number) => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.strokeStyle = MINT;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let b = bursts.length - 1; b >= 0; b--) {
      const s = bursts[b];
      const t = (now - s.t0) / DUR;
      if (t >= 1) { bursts.splice(b, 1); continue; }
      const e = 1 - (1 - t) ** 3;
      const len = LEN * (1 - e);
      ctx.globalAlpha = 1 - t * 0.6;
      for (let i = 0; i < N; i++) {
        const a = s.a0 + (i / N) * Math.PI * 2;
        const d = e * R;
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d);
        ctx.lineTo(s.x + Math.cos(a) * (d + len), s.y + Math.sin(a) * (d + len));
        ctx.stroke();
      }
    }
    raf = bursts.length ? requestAnimationFrame(draw) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  addEventListener('pointerdown', (e) => {
    bursts.push({ x: e.clientX, y: e.clientY, t0: performance.now(), a0: Math.random() * Math.PI });
    if (bursts.length > 8) bursts.shift();
    if (!raf) raf = requestAnimationFrame(draw);
  }, { passive: true });
}

/** Dot Grid behind "Let's talk": dots bend around the pointer and ripple out from a tap. Starts when near. */
function contactGrid(fine: boolean) {
  const host = document.querySelector<HTMLElement>('#contact');
  if (!host) return;
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    const canvas = document.createElement('canvas');
    canvas.className = 'dotgrid';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const stop = createDotGrid(canvas, {
      dotSize: fine ? 3 : 2.5, gap: fine ? 22 : 18, baseColor: '#2a2e34', activeColor: MINT,
      proximity: 130, strength: 1, glow: 0.7, fade: 0.7, opacity: 0.9, shockRadius: 380, shockStrength: 5,
      mouseInteraction: fine, clickShock: true,
    });
    if (!stop) canvas.remove();
  }, { rootMargin: '300px 0px' });
  io.observe(host);
}

export function initEffects() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  spotlight(fine);
  decrypt();
  sparks();
  contactGrid(fine);
  document.documentElement.classList.add('fx-on');
}
