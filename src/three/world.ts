import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderer,
  MathUtils,
  Group,
  PlaneGeometry,
  TextureLoader,
  NormalBlending,
} from 'three';
import gsap from 'gsap';
import { story, stageValue, cardFly, smooth, type Tier } from '../story';
import { aura } from '../aura';
import { palette } from './palette';
import { rng, markPoint, chatPoint, webPoint, adsPoint, phonePoint, wavePoint, globePoint } from './shapes';
import * as G from './glsl';

const lerp = MathUtils.lerp;

const TIERS = {
  high: { particles: 20000, dust: 2400, dpr: 2 },
  low: { particles: 7000, dust: 800, dpr: 1.25 },
};

type Place = [number, number, number, number]; // x, y, z, scale

const yieldToMain = () => new Promise<void>((r) => setTimeout(r, 0));

/** Builds the scene in small steps so no single task blocks the page for long. */
export async function startWorld(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>, onFail: () => void, fixedTier = false) {
  let level = tier;
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(palette.bg, 1);
  const camera = new PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(0, 0, 10);
  const scene = new Scene();
  const time = { value: 0 };

  /* ---------- backdrop ---------- */
  const backMat = new ShaderMaterial({
    vertexShader: G.backVert, fragmentShader: G.backFrag, depthWrite: false, depthTest: false,
    uniforms: {
      uTime: time, uAspect: { value: 1 }, uGlowPos: { value: [0.72, 0.48] }, uGlow: { value: 1 },
      uBg: { value: palette.bg }, uDeep: { value: palette.deep }, uMint: { value: palette.mint },
    },
  });
  const tri = new BufferGeometry();
  tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const back = new Mesh(tri, backMat);
  back.frustumCulled = false;
  back.renderOrder = -10;
  scene.add(back);

  /* ---------- green light ribbons ---------- */
  const ribbonMat = new ShaderMaterial({
    vertexShader: G.backVert, fragmentShader: G.ribbonFrag, transparent: true, depthWrite: false, depthTest: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: time, uRibbon: { value: 1 }, uAspect: { value: 1 }, uRes: { value: [1, 1] as [number, number] },
      uY0: { value: -1 }, uY1: { value: 0.5 }, uBend: { value: 0.2 }, uWidth: { value: 0.3 }, uRot: { value: 0 }, uSoft: { value: 0 },
      uDeep: { value: palette.deep }, uEm: { value: palette.emerald }, uMint: { value: palette.mint },
      uLime: { value: palette.lime }, uTeal: { value: palette.teal },
    },
  });
  const ribbons = new Mesh(tri, ribbonMat);
  ribbons.frustumCulled = false;
  ribbons.renderOrder = -9;
  scene.add(ribbons);

  /* ---------- grid far below ---------- */
  const gridPts: number[] = [];
  for (let x = -24; x <= 24; x += 1.5) gridPts.push(x, 0, -34, x, 0, 6);
  for (let z = -34; z <= 6; z += 1.5) gridPts.push(-24, 0, z, 24, 0, z);
  const gridGeo = new BufferGeometry();
  gridGeo.setAttribute('position', new Float32BufferAttribute(gridPts, 3));
  const gridMat = new ShaderMaterial({
    vertexShader: G.gridVert, fragmentShader: G.gridFrag, transparent: true, depthWrite: false,
    blending: AdditiveBlending, uniforms: { uAlpha: { value: 0.5 }, uColor: { value: palette.mint }, uTime: time },
  });
  const grid = new LineSegments(gridGeo, gridMat);
  grid.position.y = -3.6;
  scene.add(grid);

  /* ---------- dust ---------- */
  const DU = TIERS.high.dust;
  const duPos = new Float32Array(DU * 3);
  const duRand = new Float32Array(DU * 4);
  const r0 = rng(3);
  for (let i = 0; i < DU; i++) {
    duPos.set([(r0() - 0.5) * 26, (r0() - 0.5) * 14, -16 + r0() * 19], i * 3);
    duRand.set([r0(), r0(), r0(), r0()], i * 4);
  }
  const duGeo = new BufferGeometry();
  duGeo.setAttribute('position', new BufferAttribute(duPos, 3));
  duGeo.setAttribute('aRand', new BufferAttribute(duRand, 4));
  const duMat = new ShaderMaterial({
    vertexShader: G.dustVert, fragmentShader: G.dotFrag, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: time, uLift: { value: 0 }, uPR: { value: 1 }, uAlpha: { value: 0.9 }, uMint: { value: palette.mint }, uWhite: { value: palette.white } },
  });
  const dust = new Points(duGeo, duMat);
  dust.frustumCulled = false;
  scene.add(dust);

  await yieldToMain();
  /* ---------- the dots: one position per shape ---------- */
  const N = TIERS.high.particles;
  const r = rng(11);
  const mk = () => new Float32Array(N * 3);
  const aMark = mk(), aChat = mk(), aWeb = mk(), aAds = mk(), aPhone = mk(), aWave = mk(), aGlobe = mk();
  const aRand = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const m = markPoint(r);
    aMark.set(m.p, i * 3);
    aChat.set(chatPoint(r), i * 3);
    aWeb.set(webPoint(r), i * 3);
    aAds.set(adsPoint(r), i * 3);
    aPhone.set(phonePoint(r), i * 3);
    aWave.set(wavePoint(r), i * 3);
    aGlobe.set(globePoint(r, i, N), i * 3);
    // y picks the stream column and the colour: the logo's bottom chevron stays white, as in the logo
    const y = m.layer === 2 ? 0.74 + r() * 0.26 : m.layer === 3 ? r() : r() * 0.74;
    aRand.set([r(), y, r(), r()], i * 4);
    if ((i & 2047) === 0) await yieldToMain();
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(aMark, 3));
  pGeo.setAttribute('aChat', new BufferAttribute(aChat, 3));
  pGeo.setAttribute('aWeb', new BufferAttribute(aWeb, 3));
  pGeo.setAttribute('aAds', new BufferAttribute(aAds, 3));
  pGeo.setAttribute('aPhone', new BufferAttribute(aPhone, 3));
  pGeo.setAttribute('aWave', new BufferAttribute(aWave, 3));
  pGeo.setAttribute('aGlobe', new BufferAttribute(aGlobe, 3));
  pGeo.setAttribute('aRand', new BufferAttribute(aRand, 4));
  const places = Array.from({ length: 8 }, () => new Vector4(0, 0, 0, 1));
  const pUniforms = {
    uTime: time, uStage: { value: 0 }, uIntro: { value: 0 },
    uView: { value: [5, 3] as [number, number] }, uPhoneC: { value: new Vector3(3, 0, 0) },
    uPhoneS: { value: [1, 2.16] as [number, number] }, uPlace: { value: places },
    uYaw: { value: 0 }, uPitch: { value: 0 }, uPointer: { value: new Vector3(99, 99, 0) }, uRepel: { value: 0 },
    uSize: { value: 2.6 }, uPR: { value: 1 }, uAlpha: { value: 1 },
    uMint: { value: palette.mint }, uWhite: { value: palette.white },
  };
  const dots = new Points(pGeo, new ShaderMaterial({
    vertexShader: G.dotVert, fragmentShader: G.dotFrag, uniforms: pUniforms,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  dots.frustumCulled = false;
  scene.add(dots);

  /* ---------- Knocklane: the four app screenshots as floating cards ---------- */
  const A = 1385 / 640;
  const cardGeo = new PlaneGeometry(1, A);
  const loader = new TextureLoader();
  const shots = ['/img/en-01-inbox.webp', '/img/en-05-calendar.webp', '/img/en-02-chat-summary.webp', '/img/en-10-daily-cash.webp'];
  // gathered positions (x, y, z, yaw, roll, scale): a loose cloud in depth around a glow
  const cardHome = [
    [-1.5, 0.35, -3.2, 0.38, -0.05, 1.15],
    [2.3, 0.95, -5.6, -0.42, 0.04, 1.2],
    [-2.9, -1.0, -7.2, 0.5, 0.06, 1.25],
    [1.15, -1.35, -2.4, -0.28, -0.03, 1.0],
  ];
  const cardsGroup = new Group();
  scene.add(cardsGroup);
  const cards = shots.map((src, i) => {
    const u = { uMap: { value: loader.load(src, () => { u.uReady.value = 1; }) }, uAlpha: { value: 0 }, uReady: { value: 0 }, uMint: { value: palette.mint }, uSize: { value: [1, A] as [number, number] } };
    const m = new Mesh(cardGeo, new ShaderMaterial({ vertexShader: G.cardVert, fragmentShader: G.cardFrag, uniforms: u, transparent: true, depthWrite: false, blending: NormalBlending }));
    m.renderOrder = 5 + i;
    cardsGroup.add(m);
    return { m, u, h: cardHome[i] };
  });
  cardsGroup.visible = false;

  /* ---------- sizing and tiers ---------- */
  let vw = 0, vh = 0, halfH = 1, halfW = 1, narrow = false;
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // ignore small height changes from the phone URL bar
    if (w === vw && Math.abs(h - vh) < 120) return;
    vw = w; vh = h; narrow = w < 821;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    halfH = Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
    pUniforms.uView.value = [halfW, halfH];
    backMat.uniforms.uAspect.value = camera.aspect;
    ribbonMat.uniforms.uAspect.value = camera.aspect;
    const pr = renderer.getPixelRatio();
    ribbonMat.uniforms.uRes.value = [w * pr, h * pr];
  }
  function applyTier() {
    const t = TIERS[level];
    const pr = Math.min(window.devicePixelRatio || 1, t.dpr);
    renderer.setPixelRatio(pr);
    pUniforms.uPR.value = pr;
    duMat.uniforms.uPR.value = pr;
    pGeo.setDrawRange(0, t.particles);
    duGeo.setDrawRange(0, t.dust);
    pUniforms.uSize.value = level === 'high' ? 2.4 : 3.4;
    vw = 0; resize();
  }
  applyTier();
  window.addEventListener('resize', resize, { passive: true });

  /* ---------- where each shape sits (desktop: right of the text; phones: centred, behind or below it) ---------- */
  function layout(): Place[] {
    if (narrow) {
      return [
        [0, -1.85, 0, 1.0], // mark, under the hero headline
        [0, 0.3, -3, 1.45], [0, 0.3, -3, 1.4], [0, 0.3, -3, 1.45], // services, behind the rows
        [0, 0, 0, 1], [0, 0, 0, 1], // stream, phone (set elsewhere)
        [0, 0, -2, 1.1], // helix
        [0, -1.45, -1.5, 0.95], // globe
      ];
    }
    const x = Math.min(3.2, halfW * 0.55);
    return [
      [x, -0.15, 0, 1.45],
      [x, 0.1, 0, 1.25], [x, 0.1, 0, 1.2], [x, 0.1, 0, 1.3],
      [0, 0, 0, 1], [0, 0, 0, 1],
      [0, -0.2, -1.5, 1.2],
      [x * 0.95, -0.1, 0, 1.35],
    ];
  }

  /* ---------- loop ---------- */
  const damp = { stage: 0, px: 0, py: 0, repel: 0, glowX: 0.72, glowY: 0.48 };
  const intro = gsap.to(pUniforms.uIntro, { value: 1, duration: 1.8, ease: 'expo.out', delay: 0.1 });
  const phoneRect = { cx: 3, cy: 0, w: 1, h: 2.16 };
  let frames = 0, acc = 0, slow = 0, started = performance.now();
  let alive = true;

  function frame(_t: number, deltaMs: number) {
    if (!alive || document.hidden) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    time.value += dt;
    const k = 1 - Math.exp(-dt * 4);

    damp.stage += (stageValue() - damp.stage) * (1 - Math.exp(-dt * 5));
    damp.px += (story.pointer.x - damp.px) * k * 0.6;
    damp.py += (story.pointer.y - damp.py) * k * 0.6;
    const st = damp.stage;
    pUniforms.uStage.value = st;

    const L = layout();
    // the mark lifts away as the hero scrolls off
    L[0] = [L[0][0], L[0][1] + 1.2 * story.hero, L[0][2], L[0][3]];
    L.forEach((p, i) => places[i].set(p[0], p[1] + (i === 0 || i === 7 ? Math.sin(time.value * 0.5) * 0.06 : 0), p[2], p[3]));
    pUniforms.uYaw.value = -0.35 + damp.px * 0.45;
    pUniforms.uPitch.value = 0.08 + damp.py * 0.18;

    // the pointer pushes the dots (mouse only; on phones the dots react to scroll)
    damp.repel += ((story.hover ? 1 : 0) - damp.repel) * k;
    pUniforms.uRepel.value = damp.repel;
    pUniforms.uPointer.value.set(story.pointer.x * halfW, -story.pointer.y * halfH, 0);

    // dimmer where the dots sit behind text
    const behindText = narrow
      ? smooth(0.4, 1, st) * (1 - smooth(3.6, 4.2, st)) + smooth(5.4, 6, st)
      : smooth(5.4, 6, st) * (1 - smooth(6.3, 6.9, st));
    pUniforms.uAlpha.value = 1 - behindText * (narrow ? 0.55 : 0.45);

    // phone target: the HTML phone's rectangle, in world units on the z = 0 plane
    const fly = cardFly();
    const cardsOn = story.knock > 0.001 && story.knock < 0.8;
    if (story.phone && ((st > 4.4 && st < 5.8) || cardsOn)) {
      const rc = story.phone.getBoundingClientRect();
      phoneRect.cx = ((rc.left + rc.width / 2) / vw * 2 - 1) * halfW;
      phoneRect.cy = -((rc.top + rc.height / 2) / vh * 2 - 1) * halfH;
      phoneRect.w = (rc.width / vw) * 2 * halfW;
      phoneRect.h = (rc.height / vh) * 2 * halfH;
    }
    pUniforms.uPhoneC.value.set(phoneRect.cx, phoneRect.cy, 0);
    pUniforms.uPhoneS.value = [phoneRect.w * 1.04, phoneRect.h * 1.02];
    if (story.phone && !document.documentElement.classList.contains('clips-on')) story.phone.style.setProperty('--phone', String(smooth(4.55, 4.95, st)));

    // screenshot cards: gather around a glow, then fly past; the inbox card lands on the phone screen
    const clipKL = document.documentElement.classList.contains('clips-on');
    cardsGroup.visible = cardsOn && !clipKL;
    if (cardsOn && !clipKL) {
      const appear = smooth(0.0, 0.07, story.knock);
      const e = fly * fly * (3 - 2 * fly);
      cards.forEach((c, i) => {
        const [hx, hy, hz, yaw, roll, sc] = c.h;
        const drift = Math.sin(time.value * 0.6 + i * 1.7) * 0.08;
        if (i === 0) {
          c.m.position.set(lerp(hx, phoneRect.cx, e), lerp(hy + drift, phoneRect.cy, e), lerp(hz, 0.02, e));
          c.m.rotation.set(0, lerp(yaw, 0, e), lerp(roll, 0, e));
          c.m.scale.set(lerp(sc, phoneRect.w * 0.935, e), lerp(sc, phoneRect.h * 0.955 / A, e), 1);
          c.u.uAlpha.value = appear * (1 - smooth(0.6, 0.7, story.knock));
        } else {
          const z = hz + e * 13;
          c.m.position.set(hx * (1 + e * 1.2), hy * (1 + e * 0.8) + drift, z);
          c.m.rotation.set(0, yaw * (1 + e), roll);
          c.m.scale.setScalar(sc);
          c.u.uAlpha.value = appear * (1 - smooth(5, 8.5, z));
        }
      });
    }
    // the dots step back while the cards fly
    const cardDim = clipKL ? 0 : smooth(0.0, 0.1, story.knock) * (1 - smooth(0.22, 0.34, story.knock));
    pUniforms.uAlpha.value *= 1 - 0.75 * cardDim;
    // the hero belongs to the aura; with the Flow clips on, the clips show the phone and the globe instead of dots
    pUniforms.uAlpha.value *= smooth(0.2, 0.65, story.hero);
    if (clipKL) {
      pUniforms.uAlpha.value *= 1 - smooth(0.0, 0.08, story.knock) * (1 - smooth(0.9, 1.0, story.knock));
      pUniforms.uAlpha.value *= 1 - smooth(6.3, 6.8, st);
    }

    // the aura: a band of light fibres whose place is set by scroll (src/aura.ts)
    const ru = ribbonMat.uniforms;
    ru.uY0.value = aura.y0; ru.uY1.value = aura.y1; ru.uBend.value = aura.bend;
    ru.uWidth.value = aura.width; ru.uRot.value = aura.rot; ru.uSoft.value = aura.soft;
    ru.uRibbon.value = aura.on ? aura.i : 0;
    ribbons.visible = ru.uRibbon.value > 0.003;

    // soft glow follows the shape; fades while the stream fills the screen
    const gx = narrow ? 0.5 : 0.5 + (L[0][0] / halfW) * 0.5;
    const gy = narrow ? 0.3 : 0.5;
    damp.glowX += (gx - damp.glowX) * k;
    damp.glowY += (gy - damp.glowY) * k;
    backMat.uniforms.uGlowPos.value = [damp.glowX, damp.glowY];
    backMat.uniforms.uGlow.value = 1 - 0.6 * smooth(3.4, 4.2, st) * (1 - smooth(5.2, 6, st));
    gridMat.uniforms.uAlpha.value = 0.4 + 0.25 * smooth(5.5, 7, st);
    duMat.uniforms.uLift.value = (window.scrollY || 0) * 0.0025;

    renderer.render(scene, camera);
    monitor(deltaMs);
  }

  /* ---------- frame-rate guard ---------- */
  function monitor(deltaMs: number) {
    if (fixedTier || performance.now() - started < 2500) return;
    frames++; acc += deltaMs;
    if (acc < 500) return;
    const fps = (frames * 1000) / acc;
    frames = 0; acc = 0;
    // high -> low under 45 fps for 2 s; low -> still frame only under 24 fps for 3 s (30 fps on a phone is fine)
    slow = fps < (level === 'high' ? 45 : 24) ? slow + 1 : 0;
    if (slow >= (level === 'high' ? 4 : 6)) {
      slow = 0; started = performance.now();
      if (level === 'high') { level = 'low'; applyTier(); document.documentElement.dataset.tier = 'low'; }
      else stop(true);
    }
  }

  function stop(fail: boolean) {
    alive = false;
    gsap.ticker.remove(frame);
    intro.kill();
    renderer.dispose();
    if (fail) onFail();
  }

  canvas.addEventListener('webglcontextlost', () => stop(true), { once: true });
  await yieldToMain();
  // compile every shader before the first frame (in parallel where the GPU driver allows)
  await renderer.compileAsync(scene, camera);
  gsap.ticker.add(frame);
  return { stop: () => stop(false) };
}
