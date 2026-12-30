// Home: a skyline that rises out of the water at dusk, drawn live in WebGL2.
// Everything is generated here. If WebGL2 is missing, a still image shows instead.
(() => {
const cv = document.getElementById('skyline');
const gl = cv && cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
if (!gl) { if (cv) cv.parentNode.classList.add('flat'); return; }
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- the city ---------- */
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const V = [];                                  // x y z  nx ny nz  u v  height delay seed kind
const tri = (a, b, c) => V.push(...a, ...b, ...c);
const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
const delay = x => .5 + Math.abs(x - 34) * .008 + rnd() * .7;

function box(x, z, w, d, h) {
  const t = [h, delay(x), rnd(), 0], c = [[-w, d], [w, d], [w, -d], [-w, -d]];
  let u = 0;
  c.forEach((p, i) => {
    const q = c[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = [(p[0] + q[0]) / 2 / w, 0, (p[1] + q[1]) / 2 / d], e = (o, y, uu) => [x + o[0], y, z + o[1], ...n, uu, y, ...t];
    quad(e(p, 0, u), e(q, 0, u + len), e(q, h, u + len), e(p, h, u)); u += len;
  });
  const r = o => [x + o[0], h, z + o[1], 0, 1, 0, 0, h, ...t];
  quad(r(c[0]), r(c[1]), r(c[2]), r(c[3]));
}
// f(k) gives the floor plan at height k: half sizes, rotation, sideways shift
function tower(x, z, h, f, kind = 1, p = 4) {
  const t = [h, delay(x) + .5, rnd(), kind], R = 72, N = 40;
  const at = (j, i) => {
    const k = j / R, o = f(k), q = i / N * Math.PI * 2, c = Math.cos(q), n = Math.sin(q);
    const m = 1 / Math.pow(Math.abs(c) ** p + Math.abs(n) ** p, 1 / p), X = m * c * o.a, Z = m * n * (o.b || o.a), g = q + (o.r || 0);
    const cr = Math.cos(o.r || 0), sr = Math.sin(o.r || 0);
    return [x + X * cr - Z * sr + (o.x || 0), k * h, z + X * sr + Z * cr, Math.cos(g), 0, Math.sin(g), i, k * h, ...t];
  };
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) quad(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i));
}
function ring(x, z, r, w, d) {
  const h = r * 2 + w, t = [h, delay(x) + .8, .5, 2], R = 120, N = 16;
  const at = (j, i) => {
    const a = j / R * Math.PI * 2, q = i / N * Math.PI * 2, o = r + Math.cos(q) * w;
    return [x + Math.cos(a) * o, r * .84 + Math.sin(a) * o, z + Math.sin(q) * d, Math.cos(a) * Math.cos(q), Math.sin(a) * Math.cos(q), Math.sin(q), i, a * r, ...t];
  };
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) quad(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1));
}
const mix = (a, b, k) => a + (b - a) * k, hill = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
for (let row = 0; row < 9; row++) for (let x = -230; x < 240; x += 3.6 + rnd() * 5) {
  const z = -6 - row * 17 - rnd() * 8, tall = .16 + hill(x, 36, 46) + .62 * hill(x, -70, 34) + .4 * hill(x, 150, 40);
  const h = (3 + rnd() ** 2 * 40 * tall + 12 * tall * rnd()) * (row ? 1 : .4), w = 1.1 + rnd() * 1.9;
  if (Math.abs(x + 22) < 23 && z > -40 && h > 7) continue;       // leave the ring standing clear
  box(x, z, w, 1.6 + rnd() * 2, h);
  if (h > 20 && rnd() > .5) box(x, z, w * .55, 1.1, h * 1.16);
}
box(5, -3, 280, .5, 1.3);                                             // the lit quay along the water
tower(34, -46, 108, k => ({ a: mix(6.4, .5, k ** 1.7), r: k * 2.6 }));                                     // the needle
tower(60, -30, 57, k => ({ a: 4.6 - 1.9 * Math.sin(k * Math.PI) + k * .4, r: k * 1.1 }), 1, 2.4);          // the hourglass
tower(9, -58, 72, k => ({ a: mix(5, 2.6, k), b: 4, x: 5.5 * Math.sin(k * 3.1) }), 1, 5);                  // the bow
tower(86, -70, 78, k => ({ a: mix(4.4, 2.2, k * k), x: mix(-4, 1.6, k ** .6) }), 1, 6);                    // the leaning pair
tower(98, -70, 70, k => ({ a: mix(4.4, 2.2, k * k), x: mix(4, -4.4, k ** .6) }), 1, 6);
tower(-66, -62, 62, k => ({ a: mix(5, 1.2, k ** 1.3), r: -k * 1.8 }), 1, 3);
tower(-82, -40, 41, k => ({ a: 3.4 + Math.sin(k * 5) * .8 }), 1, 2);
tower(150, -80, 56, k => ({ a: mix(4.6, 1.4, k), r: k * 2 }), 1, 3);
ring(-22, -30, 17, 1.7, 3);
const F = 12, count = V.length / F;

const cars = []; for (let i = 0; i < 46; i++) cars.push(rnd(), i % 2 ? 30 + rnd() * 3 : 47 + rnd() * 3, -18 - rnd() * 40, i % 2 ? 1 : -1);

/* ---------- shaders ---------- */
const H = '#version 300 es\nprecision highp float;\n';
const VIEW = `uniform vec4 uCam;uniform vec4 uProj;uniform float uT;
vec4 view(vec3 p){vec3 q=p-uCam.xyz;float c=cos(uCam.w),s=sin(uCam.w);q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);
return vec4(q.x*uProj.x,q.y*uProj.y-q.z*uProj.z,-q.z*1.002-2.,-q.z);}`;
const prog = (v, f) => {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, H + src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); return new Proxy({}, { get: (_, n) => n === 'p' ? p : gl.getUniformLocation(p, n) });
};
const city = prog(`layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec2 U;layout(location=3)in vec4 I;
${VIEW}out vec3 n;out vec2 u;out vec4 i;out float y,d;
void main(){float g=clamp((uT-I.y)/2.2,0.,1.);g=1.-pow(1.-g,4.);vec3 p=P;p.y-=(I.x+1.)*(1.-g);
y=p.y;n=N;u=U;i=I;gl_Position=view(p);d=gl_Position.w;}`,
`in vec3 n;in vec2 u;in vec4 i;in float y,d;uniform float uT;out vec4 o;
float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
void main(){if(y<0.)discard;
vec3 N=normalize(n);float side=.5+.5*N.x,k=clamp(u.y/i.x,0.,1.);
vec3 c=mix(vec3(.030,.016,.062),vec3(.135,.062,.25),side*side);
if(i.w<.5){                                             // ordinary buildings: lit windows
 vec2 g=vec2(u.x/.62,u.y/.86),f=fract(g),a=fwidth(g);vec2 id=floor(g);
 float r=h(id+i.z*91.),on=step(.66+.26*i.z,r)*step(i.y+1.3+h(id.yx+7.)*2.6,uT);
 vec2 m=smoothstep(vec2(.18)-a,vec2(.18)+a,f)*(1.-smoothstep(vec2(.78)-a,vec2(.78)+a,f));
 float w=mix(m.x*m.y,.36,clamp(max(a.x,a.y)*1.3-.3,0.,1.))*on*(1.-abs(N.y));
 float q=h(id+3.7);vec3 l=q>.86?vec3(1.,.80,.62):q>.5?vec3(.95,.60,.96):vec3(.62,.48,1.);
 c+=l*w*(.30+.6*h(id+1.3));
 c+=vec3(.42,.22,.75)*smoothstep(1.,0.,(i.x-u.y)/.45)*.35;
}else{                                                  // landmark towers: glowing floor plates
 float b=u.y/(i.w>1.5?1.05:.92),a=fwidth(b),f=abs(fract(b)-.5);
 float l=mix(1.-smoothstep(.10-a,.10+a,f),.2,clamp(a*1.6-.3,0.,1.));
 float lit=smoothstep(i.y+1.1+k*1.5,i.y+1.9+k*1.5,uT);
 vec3 e=mix(vec3(.40,.20,.95),vec3(1.,.66,.98),i.w>1.5?.65:k);
 c=c*1.2+e*l*lit*(.10+1.05*side*side)*(.6+.65*k);
 c+=vec3(1.,.78,1.)*smoothstep(.985,1.,k)*lit*step(i.w,1.5);
}
float fog=1.-exp(-max(d-150.,0.)*.0085);fog=clamp(fog+.30*exp(-y*.10),0.,.93);
c=mix(c,mix(vec3(.15,.065,.30),vec3(.38,.15,.50),exp(-y*.045)),fog*.86);
o=vec4(c,1.);}`);
const car = prog(`layout(location=0)in vec4 C;${VIEW}uniform float uS;out float a;
void main(){float x=fract(C.x+C.w*uT*.0065);vec3 p=vec3(mix(-190.,200.,x),C.y+sin(x*9.+C.x)*2.,C.z);
gl_Position=view(p);gl_PointSize=uS;a=smoothstep(3.5,5.5,uT)*smoothstep(0.,.1,x)*smoothstep(1.,.9,x);}`,
`in float a;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float f=max(0.,1.-dot(p,p));o=vec4(vec3(1.,.82,.95)*f*a,f*a);}`);
const post = prog(`out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0,1);}`,
`in vec2 q;uniform sampler2D uC;uniform vec2 uR;uniform float uT,uW,uX;out vec4 o;
vec3 sky(vec2 p){float y=max(p.y-uW,0.)*uR.y/max(uR.y,uR.x*.55),x=(p.x-uX)*uR.x/uR.y;
 float in_=smoothstep(.2,3.4,uT);
 vec3 c=mix(vec3(.034,.018,.062),vec3(.150,.062,.300),exp(-y*4.2));
 c+=vec3(.46,.16,.60)*exp(-y*6.)*exp(-x*x*1.7)*.80;
 c+=vec3(1.,.50,.72)*exp(-y*15.)*exp(-x*x*2.8)*.62;
 return mix(vec3(.028,.015,.050),c,in_);}
vec3 scene(vec2 p,float l){vec4 t=textureLod(uC,p,l);vec3 c=mix(sky(p),t.rgb/max(t.a,.001),t.a);
 vec3 b=textureLod(uC,p,3.).rgb*.20+textureLod(uC,p,4.5).rgb*.20+textureLod(uC,p,6.).rgb*.16;return c+b*b*3.2+b*.12;}
void main(){vec2 p=q;vec3 c;float d=uW-p.y;
 if(d<=0.)c=scene(p,0.);
 else{float z=1./(d+.018),r=sin(z*5.+uT*.9)*.5+sin(z*11.-uT*1.3+p.x*9.)*.3+sin(p.x*46.+z*3.+uT*.7)*.2;
  vec2 m=vec2(p.x+r*d*.045,uW+d*1.08+r*d*.10+.001);
  c=scene(m,1.+d*7.)*vec3(.60,.56,.68);
  c=mix(c,vec3(.043,.027,.071),smoothstep(0.,uW*.86,d)*.94);}
 float e=abs(p.x-uX)/max(.001,smoothstep(0.,1.5,uT)*1.1);                     // the horizon line that opens the scene
 float line=exp(-abs(d)*uR.y*.55)+.22*exp(-abs(d)*uR.y*.045);
 c+=vec3(.86,.56,1.)*line*(1.-smoothstep(.1,1.,e))*mix(1.1,.30,smoothstep(1.2,3.6,uT));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
 o=vec4(c,1.);}`);

/* ---------- buffers ---------- */
const vao = (data, layout, stride) => {
  const a = gl.createVertexArray(); gl.bindVertexArray(a);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  let o = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); o += n; });
  return a;
};
const cityV = vao(V, [3, 3, 2, 4], F), carV = vao(cars, [4], 4), none = gl.createVertexArray();
V.length = 0;
const ms = gl.createFramebuffer(), rs = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer();
let tex, W, HT, dpr, tan, dist, water, centre;
function size() {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (w * h)));
  W = cv.width = Math.round(w * dpr); HT = cv.height = Math.round(h * dpr);
  const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, W, HT);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, HT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
  if (tex) gl.deleteTexture(tex);
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(W, HT))) + 1, gl.RGBA8, W, HT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, rs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  // Fit the tallest tower between the menu and the waterline, whatever the screen shape.
  const phone = w < 760; water = phone ? .47 : .40; centre = phone ? .5 : .60; dist = 150; tan = phone ? .60 : .52;
}

/* ---------- frame ---------- */
let mx = 0, px = 0;
if (!still) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; }, { passive: true });
function frame(t) {
  px += (mx - px) * .03;
  const k = 1 - Math.pow(1 - Math.min(t / 6.5, 1), 3), z = dist + (1 - k) * 70;
  const cx = 34 + (1 - k) * -46 + Math.sin(t * .05) * 7 + px * 12, cam = [cx, 4.5, z, (34 - cx) / (z + 60) * -.9];
  const fy = 1 / tan, fx = fy * HT / W;
  const shift = water * 2 - 1 + 4.5 * fy / (z + 2) - 3 / HT;                 // keeps the shoreline exactly on the waterline
  const set = p => { gl.useProgram(p.p); gl.uniform4fv(p.uCam, cam); gl.uniform4f(p.uProj, fx, fy, shift, 0); gl.uniform1f(p.uT, t); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.viewport(0, 0, W, HT);
  gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  set(city); gl.bindVertexArray(cityV); gl.drawArrays(gl.TRIANGLES, 0, count);
  set(car); gl.uniform1f(car.uS, 2.6 * dpr); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.bindVertexArray(carV); gl.drawArrays(gl.POINTS, 0, cars.length / 4); gl.disable(gl.BLEND); gl.depthMask(true);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rs);
  gl.blitFramebuffer(0, 0, W, HT, 0, 0, W, HT, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST);
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D);
  gl.useProgram(post.p); gl.uniform2f(post.uR, W, HT); gl.uniform1f(post.uT, t); gl.uniform1f(post.uW, water); gl.uniform1f(post.uX, centre);
  gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
size();
let seen = true, raf = 0, clock = 0, last = 0;
const loop = now => {
  raf = 0; clock += Math.min(.05, (now - (last || now)) / 1000); last = now; frame(clock);
  if (seen && !document.hidden) raf = requestAnimationFrame(loop);
};
const run = () => { if (still) return frame(60); if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
new ResizeObserver(() => { size(); frame(still ? 60 : clock); }).observe(cv);
new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; run(); }).observe(cv);
document.addEventListener('visibilitychange', run);
cv.addEventListener('webglcontextlost', () => { seen = false; cv.hidden = true; cv.parentNode.classList.add('flat'); });
window.__sky = t => { seen = false; cancelAnimationFrame(raf); frame(t); };
run();
})();
