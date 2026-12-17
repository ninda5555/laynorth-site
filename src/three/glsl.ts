/** Shared GLSL for the dot world. */
export const hashChunk = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

/*
 * Every dot carries one position per shape. uStage walks the story:
 * 0 mark -> 1 chat -> 2 web -> 3 ads -> 4 data stream -> 5 phone -> 6 helix -> 7 globe.
 * Each dot changes shape a little later than its neighbours and scatters on the way, so shapes
 * break apart and rebuild instead of sliding.
 */
export const dotVert = /* glsl */ `
attribute vec3 aChat; attribute vec3 aWeb; attribute vec3 aAds; attribute vec3 aPhone;
attribute vec3 aWave; attribute vec3 aGlobe; attribute vec4 aRand;
uniform float uTime; uniform float uStage; uniform float uIntro;
uniform vec2 uView; uniform vec3 uPhoneC; uniform vec2 uPhoneS;
uniform vec4 uPlace[8];
uniform float uYaw; uniform float uPitch;
uniform vec3 uPointer; uniform float uRepel;
uniform float uSize; uniform float uPR; uniform float uAlpha;
uniform vec3 uMint; uniform vec3 uWhite;
varying vec3 vColor; varying float vAlpha;

vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 place(vec3 a, vec4 pl, float yaw){ return rotX(rotY(a, yaw), uPitch) * pl.w + pl.xyz; }
float step01(float st, float k, float d){ return smoothstep(0.0, 1.0, clamp((st - k - d) / 0.6, 0.0, 1.0)); }

void main(){
  float sway = sin(uTime * 0.35) * 0.28;
  vec3 p0 = place(position, uPlace[0], uYaw + sway);
  vec3 p1 = place(aChat, uPlace[1], uYaw + sway * 0.6);
  vec3 p2 = place(aWeb, uPlace[2], uYaw + sway * 0.6);
  vec3 p3 = place(aAds, uPlace[3], uYaw + sway * 0.6);
  // data stream: dots fall down 26 columns across the screen
  float col = floor(aRand.y * 26.0);
  float fall = fract(aRand.z - uTime * (0.05 + 0.09 * aRand.w));
  vec3 p4 = vec3((col / 25.0 * 2.0 - 1.0) * uView.x * 0.9 + (aRand.w - 0.5) * 0.05,
                 (fall * 2.0 - 1.0) * uView.y * 1.08,
                 (aRand.x - 0.5) * 0.8);
  vec3 p5 = uPhoneC + vec3(aPhone.xy * uPhoneS, aPhone.z);
  // helix: three strands twisting across the full width
  float ph = aWave.x * 5.0 - uTime * 0.9 + aWave.y * 2.0944;
  vec4 w6 = uPlace[6];
  vec3 p6 = vec3(aWave.x * uView.x * 1.02, w6.y + sin(ph) * 0.55 * w6.w, w6.z + cos(ph) * 0.55 * w6.w)
          + vec3(0.0, aWave.z * 0.05, aWave.z * 0.05);
  vec3 p7 = place(aGlobe, uPlace[7], uTime * 0.18 + uYaw);

  float d = aRand.x * 0.4;
  float t1 = step01(uStage, 0.0, d), t2 = step01(uStage, 1.0, d), t3 = step01(uStage, 2.0, d);
  float t4 = step01(uStage, 3.0, d), t5 = step01(uStage, 4.0, d), t6 = step01(uStage, 5.0, d), t7 = step01(uStage, 6.0, d);
  vec3 p = mix(mix(mix(mix(mix(mix(mix(p0, p1, t1), p2, t2), p3, t3), p4, t4), p5, t5), p6, t6), p7, t7);

  // scatter while changing shape
  float scatter = sin(3.14159 * t1) + sin(3.14159 * t2) + sin(3.14159 * t3) + sin(3.14159 * t4)
                + sin(3.14159 * t6) + sin(3.14159 * t7);
  vec3 dir = normalize(aRand.xyz - 0.5 + 0.0001);
  p += dir * scatter * (0.35 + aRand.w * 0.45);

  // intro: dots gather from a loose cloud
  vec3 cloud = (aRand.xyz - 0.5) * vec3(uView.x * 2.4, uView.y * 2.4, 6.0);
  float ti = smoothstep(0.0, 1.0, clamp((uIntro - aRand.w * 0.35) / 0.65, 0.0, 1.0));
  p = mix(cloud, p, ti);

  float onPhone = t5 * (1.0 - t6);
  float streaming = t4 * (1.0 - t5);
  // the pointer pushes dots aside; they drift back when it leaves
  vec2 dv = p.xy - uPointer.xy;
  float r2 = dot(dv, dv);
  p.xy += normalize(dv + 0.0001) * uRepel * exp(-r2 * 2.2) * 0.55 * (1.0 - onPhone);
  // a small living shimmer
  p += 0.014 * sin(uTime * 1.7 + aRand.yzw * 40.0) * (1.0 - onPhone * 0.8);

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.55 + aRand.w * 0.9) * mix(1.0, 0.75, onPhone);
  gl_PointSize = size * uPR * (10.0 / -mv.z);
  vec3 base = mix(uMint, uWhite, step(0.74, aRand.y) * 0.85);
  vColor = mix(base, uMint, max(onPhone, streaming * 0.85));
  float streamFade = smoothstep(0.0, 0.12, fall) * smoothstep(1.0, 0.88, fall);
  float edge = mix(1.0, streamFade, streaming);
  float tw = 0.75 + 0.25 * sin(uTime * (1.0 + aRand.x * 2.0) + aRand.z * 30.0);
  vAlpha = uAlpha * (0.45 + 0.55 * aRand.z) * edge * tw * (0.35 + 0.65 * ti);
}
`;

export const dotFrag = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a * a * vAlpha);
}
`;

/* ---------- dust: slow drifting specks far behind ---------- */
export const dustVert = /* glsl */ `
attribute vec4 aRand;
uniform float uTime; uniform float uLift; uniform float uPR; uniform float uAlpha;
uniform vec3 uMint; uniform vec3 uWhite;
varying vec3 vColor; varying float vAlpha;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.04 + aRand.x * 0.08) + uLift, 14.0) - 7.0;
  p.x += sin(uTime * 0.2 + aRand.y * 6.28) * 0.3;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.8 + aRand.z * 2.2) * uPR * (10.0 / -mv.z);
  vColor = mix(uWhite, uMint, step(0.45, aRand.w));
  float tw = 0.5 + 0.5 * sin(uTime * (0.6 + aRand.x) + aRand.y * 20.0);
  vAlpha = uAlpha * (0.1 + 0.4 * tw) * smoothstep(24.0, 8.0, -mv.z);
}
`;

/* ---------- backdrop: graphite with a soft glow behind the dots, film grain ---------- */
export const backVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const backFrag = /* glsl */ `
${hashChunk}
uniform float uTime; uniform float uAspect; uniform vec2 uGlowPos; uniform float uGlow;
uniform vec3 uBg; uniform vec3 uDeep; uniform vec3 uMint;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec3 col = uBg;
  float g = smoothstep(0.85, 0.0, length((uv - uGlowPos) * vec2(uAspect, 1.0)));
  col += uDeep * g * 0.55 * uGlow;
  col += uMint * pow(g, 3.0) * 0.035 * uGlow;
  // fine film grain (also dithers away banding) and faint scan lines
  col += (hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.024;
  col *= 1.0 - 0.035 * step(2.0, mod(gl_FragCoord.y + floor(uTime * 12.0), 3.0));
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- faint perspective grid far below ---------- */
export const gridVert = /* glsl */ `
varying float vDepth; varying vec3 vW;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; vW = position; gl_Position = projectionMatrix * mv; }
`;
export const gridFrag = /* glsl */ `
uniform float uAlpha; uniform vec3 uColor; uniform float uTime;
varying float vDepth; varying vec3 vW;
void main(){
  float pulse = exp(-pow(mod(vW.z - uTime * 1.5, 24.0) - 12.0, 2.0) * 0.3);
  float a = uAlpha * smoothstep(30.0, 8.0, vDepth) * smoothstep(3.0, 9.0, vDepth) * (0.14 + pulse * 0.35);
  gl_FragColor = vec4(uColor, a);
}
`;

/* ---------- green light ribbons: flowing bands that sweep in from the left ---------- */
export const ribbonFrag = /* glsl */ `
// Aura: a band of fine light fibres drawn at full screen resolution, moved by scroll (see src/aura.ts).
uniform float uTime; uniform float uRibbon; uniform float uAspect; uniform vec2 uRes;
uniform float uY0; uniform float uY1; uniform float uBend; uniform float uWidth; uniform float uRot; uniform float uSoft;
uniform vec3 uDeep; uniform vec3 uEm; uniform vec3 uMint; uniform vec3 uLime; uniform vec3 uTeal;
varying vec2 vUv;
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
void main(){
  if (uRibbon < 0.003) { gl_FragColor = vec4(0.0); return; }
  vec2 p = vUv * 2.0 - 1.0; p.x *= uAspect;
  float cr = cos(uRot), sr = sin(uRot);
  p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);
  float ax = max(uAspect, 1.0) * 1.25;
  float s = clamp((p.x + ax) / (2.0 * ax), 0.0, 1.0);
  float t = uTime * 0.55;
  float yc = mix(uY0, uY1, smoothstep(0.0, 1.0, s)) + uBend * sin(3.14159 * s) + 0.04 * sin(s * 5.0 + t * 0.7);
  float v = (p.y - yc) / uWidth;                 // -1..1 across the band
  float px = 2.0 / uRes.y;                       // one pixel in p units
  const float N = 34.0;
  float fi0 = floor((v + 1.0) * 0.5 * N);
  vec3 col = vec3(0.0);
  float soft = uSoft;
  for (int j = -3; j <= 3; j++) {
    float i = fi0 + float(j);
    if (i < 0.0 || i >= N) continue;
    float r1 = h1(i + 1.3), r2 = h1(i + 7.1), r3 = h1(i + 3.7);
    float o = -1.0 + 2.0 * (i + 0.5) / N
            + (1.6 / N) * sin(p.x * (1.2 + 2.0 * r1) + t * (0.6 + r2) + r3 * 6.28)
            + 0.08 * sin(p.x * 0.7 - t * 0.35 + i * 0.21);
    float d = (v - o) * uWidth / px;              // distance in pixels
    float w = mix(0.55 + 1.1 * r2, 5.0 + 6.0 * r2, soft);
    float core = exp(-d * d / (w * w));
    float halo = exp(-d * d / (w * w * 30.0));
    // bright segments travel along each fibre
    float seg = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(p.x * (2.0 + 3.0 * r1) - t * (1.4 + 1.2 * r3) + r2 * 9.0), 3.0);
    float edge = abs(o);
    vec3 c = mix(uTeal, uEm, smoothstep(-1.0, 0.1, o));
    c = mix(c, uLime, smoothstep(0.2, 1.0, o) * (0.5 + 0.5 * r1));
    float gain = (0.35 + 0.65 * r3) * (1.0 - 0.55 * edge * edge) * (1.0 + 0.9 * exp(-o * o * 5.0));
    col += c * (core * mix(1.7, 0.5, soft) + halo * 0.09) * seg * gain;
  }
  float ends = smoothstep(0.0, 0.18, s) * (1.0 - 0.6 * smoothstep(0.8, 1.0, s));
  col *= ends;
  // soft body of light around the band
  col += (uEm * 0.16 + uTeal * 0.05) * exp(-v * v * 1.3) * ends;
  col += uDeep * 0.35 * exp(-v * v * 0.22);
  col = 1.0 - exp(-col * 1.25);
  gl_FragColor = vec4(col * uRibbon, 1.0);
}
`;

/* ---------- app screenshot cards: rounded glass with a mint rim ---------- */
export const cardVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const cardFrag = /* glsl */ `
uniform sampler2D uMap; uniform float uAlpha; uniform float uReady; uniform vec3 uMint; uniform vec2 uSize;
varying vec2 vUv;
void main(){
  vec2 q = (vUv - 0.5) * uSize;
  float r = 0.075 * uSize.x;
  vec2 e = abs(q) - (uSize * 0.5 - r);
  float sd = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
  float inside = smoothstep(0.006, -0.006, sd);
  float rim = smoothstep(0.03, 0.0, abs(sd + 0.012));
  vec3 tex = texture2D(uMap, vUv).rgb;
  vec3 col = mix(vec3(0.06, 0.07, 0.08), tex, uReady) * 0.92 + uMint * rim * 0.9;
  float a = (inside * 0.96 + rim * 0.5) * uAlpha;
  gl_FragColor = vec4(col, a);
}
`;
