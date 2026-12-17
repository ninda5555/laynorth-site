import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
  EdgesGeometry,
  MathUtils,
} from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import gsap from 'gsap';
import { story, morphValue, smooth, type Tier } from '../story';
import { palette } from './palette';
import { buildWhaleMesh, buildWhaleLines, HALF_LEN } from './whaleGeometry';
import { buildMarkLayers, MARK_REST_Y } from './markGeometry';
import * as G from './glsl';

const TIERS = {
  high: { particles: 18000, plankton: 2400, dpr: 2 },
  low: { particles: 6000, plankton: 800, dpr: 1.25 },
};

type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; s: number; roll: number };
const lerp = MathUtils.lerp;
const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
  yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), s: lerp(a.s, b.s, t), roll: lerp(a.roll, b.roll, t),
});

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
  const halfLen = { value: HALF_LEN };
  const common = { uTime: time, uHalfLen: halfLen };

  /* ---------- ocean backdrop ---------- */
  const oceanMat = new ShaderMaterial({
    vertexShader: G.oceanVert,
    fragmentShader: G.oceanFrag,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: time, uOcean: { value: 1 }, uAspect: { value: 1 },
      uBg: { value: palette.bg }, uDeep: { value: palette.deep }, uBody: { value: palette.whale },
    },
  });
  const tri = new BufferGeometry();
  tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const ocean = new Mesh(tri, oceanMat);
  ocean.frustumCulled = false;
  ocean.renderOrder = -10;
  scene.add(ocean);

  /* ---------- grid planes far below ---------- */
  const gridPts: number[] = [];
  for (let x = -24; x <= 24; x += 1.5) gridPts.push(x, 0, -34, x, 0, 6);
  for (let z = -34; z <= 6; z += 1.5) gridPts.push(-24, 0, z, 24, 0, z);
  const gridGeo = new BufferGeometry();
  gridGeo.setAttribute('position', new Float32BufferAttribute(gridPts, 3));
  const gridMat = new ShaderMaterial({
    vertexShader: G.gridVert, fragmentShader: G.gridFrag, transparent: true, depthWrite: false,
    blending: AdditiveBlending, uniforms: { uAlpha: { value: 0.5 }, uBody: { value: palette.whale }, uTime: time },
  });
  const grid = new LineSegments(gridGeo, gridMat);
  grid.position.y = -3.6;
  scene.add(grid);

  /* ---------- plankton ---------- */
  const PL = TIERS.high.plankton;
  const plPos = new Float32Array(PL * 3);
  const plRand = new Float32Array(PL * 4);
  for (let i = 0; i < PL; i++) {
    plPos.set([(Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -16 + Math.random() * 19], i * 3);
    plRand.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const plGeo = new BufferGeometry();
  plGeo.setAttribute('position', new BufferAttribute(plPos, 3));
  plGeo.setAttribute('aRand', new BufferAttribute(plRand, 4));
  const plMat = new ShaderMaterial({
    vertexShader: G.planktonVert, fragmentShader: G.particleFrag, transparent: true, depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: time, uLift: { value: 0 }, uPR: { value: 1 }, uAlpha: { value: 0.9 }, uBody: { value: palette.whale }, uGlow: { value: palette.mint } },
  });
  const plankton = new Points(plGeo, plMat);
  plankton.frustumCulled = false;
  scene.add(plankton);

  await yieldToMain();
  /* ---------- whale ---------- */
  const whale = new Group();
  scene.add(whale);
  const whaleGeo = buildWhaleMesh();
  const holoUniforms = {
    ...common, uSwim: { value: 1 }, uAlpha: { value: 1 }, uVeins: { value: 1 },
    uDeep: { value: palette.deep }, uBody: { value: palette.whale }, uGlow: { value: palette.mint },
  };
  const holo = new Mesh(whaleGeo, new ShaderMaterial({
    vertexShader: G.holoVert, fragmentShader: G.holoFrag, uniforms: holoUniforms,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  whale.add(holo);
  const lineUniforms = { ...common, uSwim: { value: 1 }, uAlpha: { value: 1 }, uBody: { value: palette.whale }, uGlow: { value: palette.mint } };
  const wire = new LineSegments(buildWhaleLines(), new ShaderMaterial({
    vertexShader: G.lineVert, fragmentShader: G.lineFrag, uniforms: lineUniforms,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  whale.add(wire);

  await yieldToMain();
  /* ---------- particles: whale surface, data stream, phone ---------- */
  const N = TIERS.high.particles;
  const pPos = new Float32Array(N * 3);
  const pPhone = new Float32Array(N * 3);
  const pRand = new Float32Array(N * 4);
  const sampler = new MeshSurfaceSampler(new Mesh(whaleGeo)).build();
  const tmp = new Vector3();
  // shuffle-friendly: the first `count` particles must already look complete for the low tier
  for (let i = 0; i < N; i++) {
    sampler.sample(tmp);
    pPos.set([tmp.x, tmp.y, tmp.z], i * 3);
    pPhone.set(phonePoint(i), i * 3);
    pRand.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(pPos, 3));
  pGeo.setAttribute('aPhone', new BufferAttribute(pPhone, 3));
  pGeo.setAttribute('aRand', new BufferAttribute(pRand, 4));
  const pUniforms = {
    ...common,
    uWhale: { value: new Matrix4() }, uMorph: { value: 0 }, uIntro: { value: 0 },
    uView: { value: [5, 3] as [number, number] }, uPhoneC: { value: new Vector3(3, 0, 0) },
    uPhoneS: { value: [1, 2.16] as [number, number] }, uSize: { value: 2.6 }, uPR: { value: 1 },
    uAlpha: { value: 1 }, uBody: { value: palette.whale }, uGlow: { value: palette.mint },
  };
  const particles = new Points(pGeo, new ShaderMaterial({
    vertexShader: G.particleVert, fragmentShader: G.particleFrag, uniforms: pUniforms,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  particles.frustumCulled = false;
  scene.add(particles);

  await yieldToMain();
  /* ---------- the Laynorth mark: three glass layers ---------- */
  const mark = new Group();
  scene.add(mark);
  const layerColors = [palette.mint, palette.mint, palette.white];
  const layers = buildMarkLayers().map((geo, i) => {
    const u = {
      ...common, uSwim: { value: 0 }, uAlpha: { value: 0 }, uVeins: { value: 0 },
      uDeep: { value: palette.deep }, uBody: { value: palette.whale }, uGlow: { value: layerColors[i] },
    };
    const g = new Group();
    g.add(new Mesh(geo, new ShaderMaterial({ vertexShader: G.holoVert, fragmentShader: G.holoFrag, uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending })));
    const eu = { ...common, uSwim: { value: 0 }, uAlpha: { value: 0 }, uBody: { value: layerColors[i] }, uGlow: { value: layerColors[i] } };
    g.add(new LineSegments(new EdgesGeometry(geo, 30), new ShaderMaterial({ vertexShader: G.lineVert, fragmentShader: G.lineFrag, uniforms: eu, transparent: true, depthWrite: false, blending: AdditiveBlending })));
    mark.add(g);
    return { g, u, eu };
  });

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
    oceanMat.uniforms.uAspect.value = camera.aspect;
  }
  function applyTier() {
    const t = TIERS[level];
    const pr = Math.min(window.devicePixelRatio || 1, t.dpr);
    renderer.setPixelRatio(pr);
    pUniforms.uPR.value = pr;
    plMat.uniforms.uPR.value = pr;
    pGeo.setDrawRange(0, t.particles);
    plGeo.setDrawRange(0, t.plankton);
    pUniforms.uSize.value = level === 'high' ? 2.4 : 3.4;
    vw = 0; resize();
  }
  applyTier();
  window.addEventListener('resize', resize, { passive: true });

  /* ---------- poses ---------- */
  const P = (x: number, y: number, z: number, yaw: number, pitch: number, s: number, roll = -0.25): Pose => ({ x, y, z, yaw, pitch, s, roll });
  const poses = () => narrow
    ? { hero: P(-0.15, -2.25, 0, Math.PI + 0.35, -0.02, 0.42), what: P(-1.2, 1.6, -6, Math.PI + 0.9, 0.1, 0.5), contact: P(-0.1, -2.0, 0, Math.PI + 0.3, 0.05, 0.4) }
    : { hero: P(3.05, -1.3, 0, Math.PI + 0.42, -0.04, 0.84), what: P(-3.4, 0.9, -6, Math.PI + 0.95, 0.12, 0.62), contact: P(2.2, -0.5, 0, Math.PI + 0.32, 0.04, 0.74) };

  /* ---------- loop ---------- */
  const damp = { morph: 0, px: 0, py: 0, ocean: 1, mark: 0, sep: 0 };
  const intro = gsap.to(pUniforms.uIntro, { value: 1, duration: 1.6, ease: 'expo.out', delay: 0.1 });
  const phoneRect = { cx: 3, cy: 0, w: 1, h: 2.16 };
  let frames = 0, acc = 0, slow = 0, started = performance.now();
  let alive = true;

  function frame(_t: number, deltaMs: number) {
    if (!alive || document.hidden) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    time.value += dt;
    const k = 1 - Math.exp(-dt * 4);

    const morphT = morphValue();
    damp.morph += (morphT - damp.morph) * (1 - Math.exp(-dt * 6));
    damp.px += (story.pointer.x - damp.px) * k * 0.6;
    damp.py += (story.pointer.y - damp.py) * k * 0.6;

    // whale pose along the story
    const ps = poses();
    let pose = ps.hero;
    pose = { ...pose, y: pose.y - 0.9 * story.hero, pitch: pose.pitch - 0.22 * story.hero };
    pose = mixPose(pose, ps.what, smooth(0.0, 0.6, story.what));
    pose = mixPose(pose, ps.contact, smooth(0.2, 0.9, story.setup));
    const off = smooth(0.55, 1, story.contact);
    pose = { ...pose, x: pose.x - 10 * off * off, z: pose.z - 3 * off, yaw: pose.yaw - 0.25 * off };
    whale.position.set(pose.x + damp.px * 0.15, pose.y + Math.sin(time.value * 0.45) * 0.08, pose.z);
    whale.rotation.set(pose.roll, pose.yaw + damp.px * 0.2, pose.pitch - damp.py * 0.1);
    whale.scale.setScalar(pose.s);
    whale.updateMatrixWorld();
    pUniforms.uWhale.value.copy(whale.matrixWorld);

    const whaleFade = (1 - smooth(0.15, 0.6, story.what) * 0.55) * (1 - smooth(0, 1, damp.morph));
    holoUniforms.uAlpha.value = whaleFade * Math.min(1, pUniforms.uIntro.value * 1.4);
    lineUniforms.uAlpha.value = whaleFade * pUniforms.uIntro.value;
    pUniforms.uMorph.value = damp.morph;
    pUniforms.uAlpha.value = (1 - smooth(0.15, 0.6, story.what) * 0.5 * (1 - smooth(0, 1, damp.morph))) * (1 - off * 0.9);

    // phone target: the HTML phone's rectangle, in world units on the z = 0 plane
    if (story.phone && damp.morph > 0.6) {
      const r = story.phone.getBoundingClientRect();
      phoneRect.cx = ((r.left + r.width / 2) / vw * 2 - 1) * halfW;
      phoneRect.cy = -((r.top + r.height / 2) / vh * 2 - 1) * halfH;
      phoneRect.w = (r.width / vw) * 2 * halfW;
      phoneRect.h = (r.height / vh) * 2 * halfH;
    }
    pUniforms.uPhoneC.value.set(phoneRect.cx, phoneRect.cy, 0);
    pUniforms.uPhoneS.value = [phoneRect.w * 1.04, phoneRect.h * 1.02];
    if (story.phone) story.phone.style.setProperty('--phone', String(smooth(1.55, 1.95, damp.morph)));

    // mark: appears in "What we do", layers separate, one layer lights per service
    const markIn = smooth(0.0, 0.25, story.what) * (1 - smooth(0.85, 1, story.what)) * (1 - smooth(0, 0.1, story.knock));
    damp.mark += (markIn - damp.mark) * k;
    damp.sep += (smooth(0.12, 0.7, story.what) - damp.sep) * k;
    mark.visible = damp.mark > 0.002;
    if (mark.visible) {
      const lit = Math.min(2, Math.floor(smooth(0.1, 0.85, story.what) * 3));
      if (narrow) mark.position.set(0, 0.2, -3); else mark.position.set(3.3, 0.1, 0);
      mark.scale.setScalar(narrow ? 1.5 : 1.7);
      mark.rotation.set(0.35 + damp.sep * 0.45 - damp.py * 0.1, -0.5 + Math.sin(time.value * 0.3) * 0.12 + damp.px * 0.2, 0);
      layers.forEach((L, i) => {
        L.g.position.y = MARK_REST_Y[i] + (1 - i) * damp.sep * 0.55;
        L.g.position.z = (1 - i) * damp.sep * 0.35;
        L.g.rotation.y = (1 - i) * damp.sep * 0.18;
        const a = damp.mark * (narrow ? 0.45 : 1) * (i === lit ? 1.25 : 0.65);
        L.u.uAlpha.value = a;
        L.eu.uAlpha.value = a * 1.6;
        L.u.uVeins.value = i === lit ? 1 : 0.3;
      });
    }

    // ocean: full in the hero and at the end, dimmer in the middle of the page
    const oceanT = 1 - 0.25 * smooth(0, 0.6, story.what) - 0.3 * smooth(0.0, 0.5, story.knock) - 0.15 * smooth(0, 1, story.setup) + 0.6 * smooth(0.0, 0.5, story.contact);
    damp.ocean += (Math.min(1, oceanT) - damp.ocean) * k;
    oceanMat.uniforms.uOcean.value = damp.ocean;
    gridMat.uniforms.uAlpha.value = 0.55 * damp.ocean;
    plMat.uniforms.uLift.value = (window.scrollY || 0) * 0.0025;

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

/** Points on a phone: bezel outline, screen outline, a sparse screen grid, the camera notch. In a unit-wide box. */
function phonePoint(i: number): [number, number, number] {
  const A = 1385 / 640; // screen aspect; the HTML phone has the same ratio
  const r = Math.random();
  const rr = (w: number, h: number, rad: number): [number, number] => {
    // random point on a rounded rectangle outline
    const straightW = w - 2 * rad, straightH = h - 2 * rad;
    const per = 2 * (straightW + straightH) + 2 * Math.PI * rad;
    let d = Math.random() * per;
    const hw = w / 2, hh = h / 2;
    if (d < straightW) return [-hw + rad + d, hh];
    d -= straightW;
    if (d < straightW) return [-hw + rad + d, -hh];
    d -= straightW;
    if (d < straightH) return [hw, -hh + rad + d];
    d -= straightH;
    if (d < straightH) return [-hw, -hh + rad + d];
    d -= straightH;
    const a = (d / rad);
    const q = Math.floor(a / (Math.PI / 2));
    const cx = q === 0 || q === 3 ? hw - rad : -hw + rad;
    const cy = q < 2 ? hh - rad : -hh + rad;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  };
  let x: number, y: number, z = 0;
  if (r < 0.5) { [x, y] = rr(1, A, 0.14); z = (Math.random() - 0.5) * 0.04; }
  else if (r < 0.62) { [x, y] = rr(0.93, A - 0.07, 0.11); }
  else if (r < 0.66) { [x, y] = rr(0.3, 0.06, 0.03); y += A / 2 - 0.08; }
  else {
    // screen: faint horizontal rows, like lines of chat
    const row = Math.floor(Math.random() * 26);
    y = A / 2 - 0.2 - row * ((A - 0.35) / 26);
    x = -0.38 + Math.random() * (row % 3 === 0 ? 0.5 : 0.76);
    z = -0.02;
  }
  return [x, y / A, z];
}

