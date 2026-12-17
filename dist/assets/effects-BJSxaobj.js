var e=e=>{let t=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(e).trim());if(!t)return[1,1,1];let n=t[1].length===3?t[1].replace(/./g,e=>e+e):t[1];return[0,2,4].map(e=>parseInt(n.slice(e,e+2),16)/255)},t=e=>{let t=Math.min(1,Math.max(0,e));return t*t*t*(t*(t*6-15)+10)},n=e=>{let t=e-1;return 1+t*t*(2.9*t+1.9)},r=(e,t,n)=>{let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r},i={dotSize:5,gap:18,baseColor:`#3a3446`,activeColor:`#ffffff`,proximity:140,strength:1,bounce:.6,tension:.4,returnDuration:.8,shockRadius:320,shockStrength:5,swell:.8,stretch:.5,glow:.5,shape:`circle`,fade:0,opacity:1,intro:!0,mouseInteraction:!0,clickShock:!0,paused:!1};function a(a,o={}){let s={...i,...o},c=a.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1});if(!c)return null;let l=c.createProgram();if(c.attachShader(l,r(c,c.VERTEX_SHADER,`#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aMotion;
layout(location = 2) in vec2 aState;

uniform vec2 uResolution;
uniform float uSize;
uniform float uSwell;
uniform float uStretch;
uniform float uGlow;

out vec2 vLocal;
out vec2 vPoint;
out float vLength;
out float vRadius;
out float vEnergy;

void main() {
  float energy = aState.x;
  float radius = 0.5 * uSize * aState.y * (1.0 + uSwell * energy);
  float speed = length(aMotion.zw);
  float angle = speed > 0.001 ? atan(aMotion.w, aMotion.z) : 0.0;
  float axis = floor(angle / 1.5707963 + 0.5) * 1.5707963;
  angle = axis + (angle - axis) * smoothstep(8.0, 70.0, speed);
  vec2 dir = vec2(cos(angle), sin(angle));
  float halfLength = min(uSize * 2.0, speed * uStretch * 0.02);
  float pad = radius * (1.0 + uGlow * energy * 2.5) + 2.0;
  vec2 local = aCorner * vec2(halfLength + pad, pad);
  vec2 point = aMotion.xy + dir * local.x + vec2(-dir.y, dir.x) * local.y;
  vLocal = local;
  vPoint = point;
  vLength = halfLength;
  vRadius = radius;
  vEnergy = energy;
  vec2 clip = point / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`)),c.attachShader(l,r(c,c.FRAGMENT_SHADER,`#version 300 es
precision highp float;

in vec2 vLocal;
in vec2 vPoint;
in float vLength;
in float vRadius;
in float vEnergy;

uniform vec2 uResolution;
uniform vec3 uBase;
uniform vec3 uActive;
uniform float uGlow;
uniform float uOpacity;
uniform float uFade;
uniform int uShape;

out vec4 outColor;

float smootherstep01(float t) {
  t = clamp(t, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  float d;
  if (uShape == 1) {
    float corner = vRadius * 0.3;
    vec2 q = abs(vLocal) - vec2(vLength + vRadius, vRadius) + corner;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  } else {
    d = length(vec2(max(abs(vLocal.x) - vLength, 0.0), vLocal.y)) - vRadius;
  }
  float aa = max(fwidth(d), 0.0001);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);
  float halo = uGlow * vEnergy * 0.5 * exp(-max(d, 0.0) / max(vRadius * 1.3, 0.6));
  float alpha = body + (1.0 - body) * halo;
  vec3 color = mix(uBase, uActive, clamp(vEnergy * 1.2, 0.0, 1.0));
  float fade = 1.0;
  if (uFade > 0.0) {
    vec2 edge = min(vPoint, uResolution - vPoint) / (uFade * 0.4 * min(uResolution.x, uResolution.y));
    fade = smootherstep01(edge.x) * smootherstep01(edge.y);
  }
  alpha *= uOpacity * fade;
  outColor = vec4(color * alpha, alpha);
}
`)),c.linkProgram(l),!c.getProgramParameter(l,c.LINK_STATUS))return null;let u={};for(let e of[`uResolution`,`uSize`,`uSwell`,`uStretch`,`uGlow`,`uBase`,`uActive`,`uOpacity`,`uFade`,`uShape`])u[e]=c.getUniformLocation(l,e);let d=c.createVertexArray();c.bindVertexArray(d);let f=c.createBuffer();c.bindBuffer(c.ARRAY_BUFFER,f),c.bufferData(c.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),c.STATIC_DRAW),c.enableVertexAttribArray(0),c.vertexAttribPointer(0,2,c.FLOAT,!1,0,0);let p=c.createBuffer();c.bindBuffer(c.ARRAY_BUFFER,p),c.enableVertexAttribArray(1),c.vertexAttribPointer(1,4,c.FLOAT,!1,24,0),c.vertexAttribDivisor(1,1),c.enableVertexAttribArray(2),c.vertexAttribPointer(2,2,c.FLOAT,!1,24,16),c.vertexAttribDivisor(2,1),c.bindVertexArray(null);let m=window.matchMedia(`(prefers-reduced-motion: reduce)`).matches,h={width:0,height:0,left:0,top:0,ratio:1},g={count:0,cols:1,rows:1,cell:1,centerX:0,centerY:0,reach:1},_=new Float32Array,v=new Float32Array,y=new Float32Array,b=new Float32Array,x=new Float32Array,S=new Float32Array,C=new Float32Array,w=new Float32Array,T={x:0,y:0,vx:0,vy:0,time:0,inside:!1,presence:0},E=[],D=s.intro&&!m?-1:null,O=!0,k=0,A=0,j=()=>{let{dotSize:e,gap:t}=s,n=Math.max(2,e+t),r=Math.max(1,Math.floor((h.width+t)/n)),i=Math.max(1,Math.floor((h.height+t)/n)),a=(h.width-(r*n-t))/2+e/2,o=(h.height-(i*n-t))/2+e/2,l=r*i;_=new Float32Array(l*2),v=new Float32Array(l*2),y=new Float32Array(l*2),b=new Float32Array(l*2),x=new Float32Array(l*2),S=new Float32Array(l*4),C=new Float32Array(l),w=new Float32Array(l*6);for(let e=0;e<i;e++)for(let t=0;t<r;t++){let i=(e*r+t)*2;_[i]=a+t*n,_[i+1]=o+e*n}Object.assign(g,{count:l,cols:r,rows:i,cell:n,centerX:h.width/2,centerY:h.height/2,reach:Math.hypot(h.width,h.height)/2}),c.bindBuffer(c.ARRAY_BUFFER,p),c.bufferData(c.ARRAY_BUFFER,w.byteLength,c.DYNAMIC_DRAW)},M=()=>{let e=a.getBoundingClientRect(),t=Math.min(s.dpr??window.devicePixelRatio??1,2),n=Math.max(1,Math.round(e.width)),r=Math.max(1,Math.round(e.height));Object.assign(h,{width:n,height:r,left:e.left,top:e.top,ratio:t}),a.width=Math.round(n*t),a.height=Math.round(r*t),j(),P(performance.now())},N=(e,n)=>{let r=s,i=+!m,a=1-.85*Math.min(1,Math.max(0,r.bounce)),o=4/(a*Math.max(.2,r.returnDuration)),c=o*o,l=2*a*o,u=Math.max(1,r.proximity),d=Math.hypot(T.vx,T.vy),f=r.mouseInteraction&&T.inside?6500*Math.tanh(d/900)*r.strength*i:0,p=d>.001?T.vx/d:0,h=d>.001?T.vy/d:0,w=g.cell*1.4,D=E.map(e=>{let a=(n-e.start)/1e3*650,o=t(1-a/Math.max(1,r.shockRadius));return{...e,front:a,amplitude:o*r.shockStrength*g.cell*.24*i}}),O=(Math.max(0,r.tension)*900)**2/(g.cell*g.cell),k=Math.sqrt(O)*.06,A=Math.sqrt(c+8*O)+l+8*k,j=Math.min(24,Math.max(1,Math.ceil(e/Math.min(1/120,1.2/A)))),M=e/j;for(let e=0;e<g.count;e++){let n=e*2,r=_[n],i=_[n+1],a=0,o=0;if(f>0){let e=r+v[n]-T.x,s=i+v[n+1]-T.y,c=Math.hypot(e,s);if(c<u){let n=t(1-c/u)*f,r=c>.001?e/c:0,i=c>.001?s/c:0;a+=n*(p+r*.6),o+=n*(h+i*.6)}}let s=0,l=0,d=0,m=0;for(let e of D){if(e.amplitude<=0)continue;let t=r-e.x,n=i-e.y,u=Math.hypot(t,n),f=(u-e.front)/w;if(Math.abs(f)<3&&u>.001){let r=t/u,i=n/u,p=Math.exp(-f*f),h=e.amplitude*p,g=e.amplitude*2*f*p/w*650;s+=r*h,l+=i*h,d+=r*g,m+=i*g,a+=r*h*c*.35,o+=i*h*c*.35}}b[n]=a,b[n+1]=o;let g=e*4;S[g]=s,S[g+1]=l,S[g+2]=d,S[g+3]=m}let{cols:N,rows:P}=g,F=N*2;for(let e=0;e<j;e++){for(let e=0;e<P;e++)for(let t=0;t<N;t++){let n=(e*N+t)*2,r=b[n]-c*v[n]-l*y[n],i=b[n+1]-c*v[n+1]-l*y[n+1];if(O>0){let a=-4*v[n],o=-4*v[n+1],s=-4*y[n],c=-4*y[n+1];t>0&&(a+=v[n-2],o+=v[n-1],s+=y[n-2],c+=y[n-1]),t<N-1&&(a+=v[n+2],o+=v[n+3],s+=y[n+2],c+=y[n+3]),e>0&&(a+=v[n-F],o+=v[n-F+1],s+=y[n-F],c+=y[n-F+1]),e<P-1&&(a+=v[n+F],o+=v[n+F+1],s+=y[n+F],c+=y[n+F+1]),r+=O*a+k*s,i+=O*o+k*c}x[n]=y[n]+r*M,x[n+1]=y[n+1]+i*M}for(let e=0;e<v.length;e++)y[e]=x[e],v[e]+=y[e]*M}for(let e=0;e<g.count;e++){let t=e*2,n=e*4;C[e]=Math.min(1,Math.hypot(y[t]+S[n+2],y[t+1]+S[n+3])/380*.85+Math.hypot(v[t]+S[n],v[t+1]+S[n+1])/(g.cell*2.2)*.35)}for(let e=E.length-1;e>=0;e--)D[e].front>r.shockRadius+w*3&&E.splice(e,1);let I=1-Math.exp(-e/.08);T.vx-=T.vx*I,T.vy-=T.vy*I;let L=r.mouseInteraction&&T.inside?1:0;T.presence+=(L-T.presence)*(1-Math.exp(-e/.2))},P=r=>{let i=s,o=Math.max(1,i.proximity),f=(D===null?1/0:D<0?0:(r-D)/1e3)*g.reach*1.25,b=g.cell*4;for(let e=0;e<g.count;e++){let r=e*2,i=e*4,a=_[r]+v[r]+S[i],s=_[r+1]+v[r+1]+S[i+1],c=C[e];if(T.presence>.001){let e=Math.hypot(a-T.x,s-T.y);e<o&&(c=Math.max(c,t(1-e/o)*.4*T.presence))}let l=1;if(D!==null){let e=Math.hypot(_[r]-g.centerX,_[r+1]-g.centerY),t=Math.min(1,Math.max(0,(f-e)/b));l=t>=1?1:Math.max(0,n(t)),c=Math.max(c,Math.sin(t*Math.PI)*.6)}let u=e*6;w[u]=a,w[u+1]=s,w[u+2]=y[r]+S[i+2],w[u+3]=y[r+1]+S[i+3],w[u+4]=c,w[u+5]=l}let x=e(i.baseColor),E=e(i.activeColor);c.viewport(0,0,a.width,a.height),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT),c.enable(c.BLEND),c.blendFunc(c.ONE,c.ONE_MINUS_SRC_ALPHA),c.useProgram(l),c.uniform2f(u.uResolution,h.width,h.height),c.uniform1f(u.uSize,Math.max(.5,i.dotSize)),c.uniform1f(u.uSwell,m?0:Math.max(0,i.swell)),c.uniform1f(u.uStretch,m?0:Math.max(0,i.stretch)),c.uniform1f(u.uGlow,Math.max(0,i.glow)),c.uniform3f(u.uBase,x[0],x[1],x[2]),c.uniform3f(u.uActive,E[0],E[1],E[2]),c.uniform1f(u.uOpacity,Math.min(1,Math.max(0,i.opacity))),c.uniform1f(u.uFade,Math.min(1,Math.max(0,i.fade))),c.uniform1i(u.uShape,+(i.shape===`square`)),c.bindVertexArray(d),c.bindBuffer(c.ARRAY_BUFFER,p),c.bufferSubData(c.ARRAY_BUFFER,0,w),c.drawArraysInstanced(c.TRIANGLE_STRIP,0,4,g.count),c.bindVertexArray(null)},F=e=>{if(E.length)return!1;if(D!==null){if(D<0||(e-D)/1e3<1.6)return!1;D=null}if(Math.abs(T.vx)+Math.abs(T.vy)>1)return!1;let t=s.mouseInteraction&&T.inside?1:0;if(Math.abs(t-T.presence)>.002)return!1;for(let e=0;e<v.length;e++)if(Math.abs(v[e])>.02||Math.abs(y[e])>.5)return!1;return!0},I=e=>{if(k=0,s.paused||!O)return;D!==null&&D<0&&(D=e);let t=Math.min(.05,(e-A)/1e3||0);A=e,N(t,e),P(e),F(e)||(k=requestAnimationFrame(I))},L=()=>{k||s.paused||!O||(A=performance.now(),k=requestAnimationFrame(I))},R=e=>{let t=a.getBoundingClientRect();return h.left=t.left,h.top=t.top,[e.clientX-t.left,e.clientY-t.top]},z=e=>{if(!s.mouseInteraction)return;let[t,n]=R(e),r=t>=0&&n>=0&&t<=h.width&&n<=h.height,i=e.timeStamp||performance.now();if(r&&T.inside&&T.time){let e=Math.max(4,i-T.time)/1e3,r=(t-T.x)/e,a=(n-T.y)/e;T.vx+=(r-T.vx)*.6,T.vy+=(a-T.vy)*.6}else T.vx=0,T.vy=0;T.x=t,T.y=n,T.time=i,(r!==T.inside||r)&&(T.inside=r,L())},B=()=>{T.inside=!1,T.time=0,L()},V=e=>{e.relatedTarget||B()},H=e=>{if(!s.clickShock||m)return;let[t,n]=R(e);t<0||n<0||t>h.width||n>h.height||(E.push({x:t,y:n,start:performance.now()}),E.length>6&&E.shift(),L())};window.addEventListener(`pointermove`,z,{passive:!0}),window.addEventListener(`pointerdown`,H,{passive:!0}),window.addEventListener(`pointerout`,V),window.addEventListener(`blur`,B);let U=new ResizeObserver(()=>{M(),L()});U.observe(a);let W=new IntersectionObserver(([e])=>{(O=e.isIntersecting)&&L()});W.observe(a);let G=()=>{document.hidden?(cancelAnimationFrame(k),k=0):L()};return document.addEventListener(`visibilitychange`,G),M(),L(),()=>{cancelAnimationFrame(k),U.disconnect(),W.disconnect(),window.removeEventListener(`pointermove`,z),window.removeEventListener(`pointerdown`,H),window.removeEventListener(`pointerout`,V),window.removeEventListener(`blur`,B),document.removeEventListener(`visibilitychange`,G),c.deleteBuffer(f),c.deleteBuffer(p),c.deleteVertexArray(d),c.deleteProgram(l)}}var o=`#a7f3a0`;function s(e){e&&document.querySelectorAll(`[data-spot]`).forEach(e=>{e.addEventListener(`pointermove`,t=>{let n=e.getBoundingClientRect();e.style.setProperty(`--mx`,`${t.clientX-n.left}px`),e.style.setProperty(`--my`,`${t.clientY-n.top}px`),e.classList.add(`spot-on`)}),e.addEventListener(`pointerleave`,()=>e.classList.remove(`spot-on`))})}function c(){let e=new IntersectionObserver(t=>{t.forEach(t=>{if(!t.isIntersecting)return;e.unobserve(t.target);let n=t.target,r=n.textContent??``;n.setAttribute(`aria-label`,r);let i=performance.now(),a=650+r.length*18,o=e=>{let t=Math.min(1,(e-i)/a),s=Math.floor(t*r.length),c=``;for(let e=0;e<r.length;e++){let t=r[e];c+=e<s||t===` `||t===`.`?t:`01<>/_#$%&*+=`[Math.random()*13|0]}n.textContent=c,t<1?requestAnimationFrame(o):(n.textContent=r,n.removeAttribute(`aria-label`))};requestAnimationFrame(o)})},{rootMargin:`0px 0px -15% 0px`});document.querySelectorAll(`[data-decrypt]`).forEach(t=>e.observe(t))}function l(){let e=document.createElement(`canvas`);e.className=`sparks`,e.setAttribute(`aria-hidden`,`true`),document.body.append(e);let t=e.getContext(`2d`);if(!t)return;let n=1,r=()=>{n=Math.min(devicePixelRatio||1,2),e.width=innerWidth*n,e.height=innerHeight*n};r(),addEventListener(`resize`,r,{passive:!0});let i=[],a=0,s=e=>{t.setTransform(n,0,0,n,0,0),t.clearRect(0,0,innerWidth,innerHeight),t.strokeStyle=o,t.lineWidth=1.6,t.lineCap=`round`;for(let n=i.length-1;n>=0;n--){let r=i[n],a=(e-r.t0)/480;if(a>=1){i.splice(n,1);continue}let o=1-(1-a)**3,s=9*(1-o);t.globalAlpha=1-a*.6;for(let e=0;e<9;e++){let n=r.a0+e/9*Math.PI*2,i=o*26;t.beginPath(),t.moveTo(r.x+Math.cos(n)*i,r.y+Math.sin(n)*i),t.lineTo(r.x+Math.cos(n)*(i+s),r.y+Math.sin(n)*(i+s)),t.stroke()}}(a=i.length?requestAnimationFrame(s):0)||t.clearRect(0,0,innerWidth,innerHeight)};addEventListener(`pointerdown`,e=>{i.push({x:e.clientX,y:e.clientY,t0:performance.now(),a0:Math.random()*Math.PI}),i.length>8&&i.shift(),a||(a=requestAnimationFrame(s))},{passive:!0})}function u(e){let t=document.querySelector(`#contact`);if(!t)return;let n=new IntersectionObserver(([r])=>{if(!r.isIntersecting)return;n.disconnect();let i=document.createElement(`canvas`);i.className=`dotgrid`,i.setAttribute(`aria-hidden`,`true`),t.prepend(i),a(i,{dotSize:e?3:2.5,gap:e?22:18,baseColor:`#2a2e34`,activeColor:o,proximity:130,strength:1,glow:.7,fade:.7,opacity:.9,shockRadius:380,shockStrength:5,mouseInteraction:e,clickShock:!0})||i.remove()},{rootMargin:`300px 0px`});n.observe(t)}function d(){let e=matchMedia(`(hover: hover) and (pointer: fine)`).matches;s(e),c(),l(),u(e),document.documentElement.classList.add(`fx-on`)}export{d as initEffects};