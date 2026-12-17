/** Shared GLSL. The swim wave is used by the mesh, the wireframe and the particles so they move as one. */
export const swimChunk = /* glsl */ `
uniform float uTime;
uniform float uHalfLen;
vec3 swim(vec3 p){
  float u = (p.x + uHalfLen) / (2.0 * uHalfLen);          // 0 tail .. 1 snout
  float w = pow(clamp(1.0 - u, 0.0, 1.35), 1.8);           // tail moves most
  float ph = uTime * 1.2 - p.x * 0.8;
  p.y += sin(ph) * 0.34 * w;                                // whales beat their flukes up and down
  p.z += sin(ph * 0.5 + 1.3) * 0.05 * w;
  p.y += sin(uTime * 1.2 + 0.7) * 0.03 * (1.0 - w);         // gentle head bob
  return p;
}
`;

export const hashChunk = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

/* ---------- hologram surface (whale body and mark layers) ---------- */
export const holoVert = /* glsl */ `
${swimChunk}
uniform float uSwim;
varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec2 vUv; varying float vX;
void main(){
  vec3 p = mix(position, swim(position), uSwim);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  vW = (modelMatrix * vec4(p, 1.0)).xyz;
  vUv = uv; vX = position.x;
  gl_Position = projectionMatrix * mv;
}
`;

export const holoFrag = /* glsl */ `
${hashChunk}
uniform float uTime; uniform float uAlpha; uniform float uVeins;
uniform vec3 uDeep; uniform vec3 uBody; uniform vec3 uGlow;
varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec2 vUv; varying float vX;
void main(){
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  // scan lines in world space, plus one slow sweep along the body
  float scan = pow(0.5 + 0.5 * sin(vW.y * 34.0 - uTime * 2.2), 18.0) * 0.45;
  float sweepX = mod(uTime * 1.1, 9.0) - 4.5;
  float sweep = exp(-pow((vX + sweepX) * 1.6, 2.0));
  // circuit veins: on/off segments on a grid in the body's uv space, with pulses running along them
  vec2 g = vUv * vec2(64.0, 20.0);
  vec2 cell = floor(g); vec2 f = fract(g);
  float h = hash12(cell);
  float hl = step(0.55, h) * smoothstep(0.08, 0.0, abs(f.y - 0.5));
  float vl = step(h, 0.18) * smoothstep(0.08, 0.0, abs(f.x - 0.5));
  float node = step(0.93, h) * smoothstep(0.22, 0.12, length(f - 0.5));
  float pulse = smoothstep(0.86, 1.0, fract(vUv.x * 2.5 - uTime * 0.35 + hash12(vec2(cell.y, 7.0))));
  float veins = (hl + vl + node) * (0.35 + pulse) * uVeins;
  vec3 col = mix(uDeep, uBody, 0.35 + fres * 0.65) * (0.25 + fres);
  col += uGlow * (fres * fres * 1.3 + veins * 0.6 + sweep * 0.4 + scan * fres);
  float a = (0.07 + fres * 0.7 + veins * 0.3 + sweep * 0.12) * uAlpha;
  gl_FragColor = vec4(col, a);
}
`;

/* ---------- wireframe ---------- */
export const lineVert = /* glsl */ `
${swimChunk}
uniform float uSwim;
varying float vDepth; varying float vX;
void main(){
  vec3 p = mix(position, swim(position), uSwim);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDepth = -mv.z; vX = position.x;
  gl_Position = projectionMatrix * mv;
}
`;

export const lineFrag = /* glsl */ `
uniform float uTime; uniform float uAlpha; uniform vec3 uBody; uniform vec3 uGlow;
varying float vDepth; varying float vX;
void main(){
  float sweep = exp(-pow((vX + mod(uTime * 1.1, 9.0) - 4.5) * 1.4, 2.0));
  vec3 col = mix(uBody, uGlow, 0.25 + sweep * 0.75);
  float a = (0.16 + sweep * 0.35) * uAlpha * smoothstep(22.0, 6.0, vDepth);
  gl_FragColor = vec4(col, a);
}
`;

/* ---------- particles: whale -> data stream -> phone ---------- */
export const particleVert = /* glsl */ `
${swimChunk}
attribute vec3 aPhone; attribute vec4 aRand;
uniform mat4 uWhale; uniform float uMorph; uniform float uIntro;
uniform vec2 uView; uniform vec3 uPhoneC; uniform vec2 uPhoneS;
uniform float uSize; uniform float uPR; uniform float uAlpha;
uniform vec3 uBody; uniform vec3 uGlow;
varying vec3 vColor; varying float vAlpha;
void main(){
  vec3 w = (uWhale * vec4(swim(position), 1.0)).xyz;
  float col = floor(aRand.y * 26.0);
  float fall = fract(aRand.z - uTime * (0.05 + 0.09 * aRand.w));
  vec3 s = vec3((col / 25.0 * 2.0 - 1.0) * uView.x * 0.9 + (aRand.w - 0.5) * 0.05,
                (fall * 2.0 - 1.0) * uView.y * 1.08,
                (aRand.x - 0.5) * 0.8);
  vec3 ph = uPhoneC + vec3(aPhone.xy * uPhoneS, aPhone.z);
  float d = aRand.x * 0.4;
  float t1 = smoothstep(0.0, 1.0, clamp((uMorph - d) / 0.6, 0.0, 1.0));
  float t2 = smoothstep(0.0, 1.0, clamp((uMorph - 1.0 - d) / 0.6, 0.0, 1.0));
  vec3 p = mix(mix(w, s, t1), ph, t2);
  // intro: particles gather from a loose cloud into the whale
  vec3 cloud = (aRand.xyz - 0.5) * vec3(uView.x * 2.4, uView.y * 2.4, 6.0);
  float ti = smoothstep(0.0, 1.0, clamp((uIntro - aRand.w * 0.35) / 0.65, 0.0, 1.0));
  p = mix(cloud, p, ti);
  p += 0.012 * sin(uTime * 1.7 + aRand.yzw * 40.0) * (1.0 - t2 * 0.8);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.55 + aRand.w * 0.9) * mix(1.0, 0.75, t2);
  gl_PointSize = size * uPR * (10.0 / -mv.z);
  vec3 whaleCol = mix(uBody, uGlow, step(0.62, aRand.y));
  vColor = mix(whaleCol, uGlow, max(t1 * 0.85, t2));
  float streamFade = smoothstep(0.0, 0.12, fall) * smoothstep(1.0, 0.88, fall);
  float edge = mix(1.0, streamFade, t1 * (1.0 - t2));
  vAlpha = uAlpha * (0.45 + 0.55 * aRand.z) * edge * (0.35 + 0.65 * ti);
}
`;

export const particleFrag = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a * a * vAlpha);
}
`;

/* ---------- plankton: slow drifting mint and blue specks ---------- */
export const planktonVert = /* glsl */ `
attribute vec4 aRand;
uniform float uTime; uniform float uLift; uniform float uPR; uniform float uAlpha;
uniform vec3 uBody; uniform vec3 uGlow;
varying vec3 vColor; varying float vAlpha;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.04 + aRand.x * 0.08) + uLift, 14.0) - 7.0;
  p.x += sin(uTime * 0.2 + aRand.y * 6.28) * 0.3;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.8 + aRand.z * 2.2) * uPR * (10.0 / -mv.z);
  vColor = mix(uBody, uGlow, step(0.55, aRand.w));
  float tw = 0.5 + 0.5 * sin(uTime * (0.6 + aRand.x) + aRand.y * 20.0);
  vAlpha = uAlpha * (0.15 + 0.5 * tw) * smoothstep(24.0, 8.0, -mv.z);
}
`;

/* ---------- ocean backdrop: deep blue water and light from above, fading into the page ---------- */
export const oceanVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const oceanFrag = /* glsl */ `
${hashChunk}
uniform float uTime; uniform float uOcean; uniform float uAspect;
uniform vec3 uBg; uniform vec3 uDeep; uniform vec3 uBody;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  float depthGrad = smoothstep(-0.1, 1.05, uv.y);
  vec3 col = mix(uBg, uDeep, depthGrad * 0.95);
  // light shafts from the surface
  vec2 q = (uv - vec2(0.64, 1.18)) * vec2(uAspect, 1.0);
  float ang = atan(q.x, -q.y);
  float rays = 0.5 + 0.5 * sin(ang * 13.0 + sin(uTime * 0.11 + ang * 3.0) * 1.6);
  rays *= 0.5 + 0.5 * sin(ang * 5.0 - uTime * 0.07);
  rays = pow(rays, 2.5) * smoothstep(1.6, 0.1, length(q));
  col += uBody * rays * 0.16;
  // glow behind the whale's usual position
  col += uBody * 0.09 * smoothstep(0.9, 0.0, length((uv - vec2(0.7, 0.32)) * vec2(uAspect, 1.0)));
  // fade into the page at the edges and the bottom
  float vig = smoothstep(0.45, 1.15, length((uv - vec2(0.55, 0.6)) * vec2(uAspect * 0.7, 1.1)));
  col = mix(col, uBg, clamp(vig + smoothstep(0.35, 0.0, uv.y) * 0.8, 0.0, 1.0));
  col = mix(uBg, col, uOcean);
  // fine film grain (also dithers away banding) and slow scan lines
  col += (hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.028;
  col *= 1.0 - 0.05 * step(2.0, mod(gl_FragCoord.y + floor(uTime * 12.0), 3.0)) * uOcean;
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------- faint grid planes far below ---------- */
export const gridVert = /* glsl */ `
varying float vDepth; varying vec3 vW;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; vW = position; gl_Position = projectionMatrix * mv; }
`;
export const gridFrag = /* glsl */ `
uniform float uAlpha; uniform vec3 uBody; uniform float uTime;
varying float vDepth; varying vec3 vW;
void main(){
  float pulse = exp(-pow(mod(vW.z - uTime * 1.5, 24.0) - 12.0, 2.0) * 0.3);
  float a = uAlpha * smoothstep(30.0, 8.0, vDepth) * smoothstep(3.0, 9.0, vDepth) * (0.18 + pulse * 0.4);
  gl_FragColor = vec4(uBody, a);
}
`;
