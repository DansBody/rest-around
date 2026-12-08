// 冰抹茶拿鐵 · hand-made prototype (2026-12-08). One drink, made by hand station by station, to a ticket with
// custom options (ice, sweetness, matcha strength). The question it answers: is making the same drink ten times fun?
// Look: the street trial's toon pipeline (src/vtoon.js: shadow map, cool shade, warm terminator band, coloured
// outlines, bloom, grade) in its PIXEL mode (as the street picked), here in centimetres: the counter is the diorama.
//   ice     hold to scoop (cubes tumble in one by one, unevenly), let go to tip them into the glass; again for more
//   syrup   tap the pump: one press, one shot
//   milk    pick the ticket's milk (fresh / low fat / oat) and lift it to pour; stop at the top of the mark on the glass
//   sift    hold to shake matcha through the sifter; the scale reads the powder as it lands
//   whisk   hot water goes in, then zigzag the whisk fast (an M): the foam comes up, the clumps go
//   layer   drag up to lift the bowl and pour; it keeps tipping forward (recoil), so keep pulling down to hold the flow in the green
//   seal    tap: lid and straw
//   patrol  now and then Order's scan light sweeps the counter (3 s warning: drone hum, CRT countdown, light at the
//           screen's edge). Drag down to drop the glass and the bowl through hatches into the stash, drag up once it
//           reads CLEAR. A finger already working keeps working (greed); hidden foam goes flat. Caught = suspicion up,
//           the drink still scores. ?sweep=1 every drink, ?sweep=0 never (CORE_DIRECTION.md 四之二 藏碗)
// Steps don't advance by themselves: swipe left for the next one, right to go back and fix something (the › pulses
// once the ticket's target is met). Scored per detail against the ticket; the guest says something about the worst one.
import * as THREE from 'three';
import { roundBox } from '../../src/vbuild.js';
import { ToonPipeline, TU } from '../../src/vtoon.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// A short buzz: the native Taptic Engine inside the iOS app (Capacitor Haptics), the Vibration API elsewhere
// (Safari on iPhone has none, so the browser stays silent there).
const buzz = (ms, style = 'MEDIUM') => {
  const h = window.Capacitor?.Plugins?.Haptics;
  if (h) h.impact({ style }).catch(() => {});
  else navigator.vibrate?.(ms);
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const q = new URLSearchParams(location.search);
// the labels are drawn into canvases with the house face, so wait for it (but not forever)
await Promise.race([document.fonts.load('900 40px "Refillit Grotesk"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});

// ---------------------------------------------------------------- the order
const ICE = [{ k: '去冰', n: 0 }, { k: '少冰', n: 4 }, { k: '正常冰', n: 7 }, { k: '多冰', n: 10 }];
const SWEET = [{ k: '無糖', n: 0 }, { k: '微糖', n: 1 }, { k: '半糖', n: 2 }, { k: '全糖', n: 4 }];
const STRENGTH = [{ k: '淡', g: 2 }, { k: '標準', g: 3 }, { k: '濃', g: 4 }];
const GUESTS = [
  { who: '智妍', tag: '熟客', line: '老樣子，但今天想換個口味。' },
  { who: '隔壁大樓的維修員', tag: '熟客', line: '快一點，休息時間只有十分鐘。' },
  { who: '戴護目鏡的學生', tag: '新客', line: '朋友說這裡的飲料……有味道？' },
  { who: '韓先生', tag: '熟客', line: '跟上次一樣細心就好。' },
  { who: '阿哲', tag: '常客', line: '今天巡邏好多，喝一杯再走。' },
  { who: '穿灰外套的女生', tag: '新客', line: '我不太會點……就照這樣？' },
];

// ---------------------------------------------------------------- sound (all synthesised)
const Sound = {
  ctx: null, on: true,
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C(); this.out = this.ctx.createGain(); this.out.gain.value = 0.6; this.out.connect(this.ctx.destination);
    const n = this.ctx.sampleRate * 2, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
  },
  ok() { return this.on && this.ctx && this.ctx.state === 'running'; },
  ping(f = 2600, dur = 0.09, vol = 0.18) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  },
  burst(dur = 0.08, freq = 2400, qv = 1.2, vol = 0.25) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.playbackRate.value = rand(0.8, 1.2);
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = qv;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, rand(0, 1)); s.stop(t + dur + 0.02);
  },
  loop(freq, qv) {   // a running noise (pouring) whose level is set every frame
    const self = this; let g = null;
    return {
      set(v) {
        if (!self.ctx) return;
        if (!g) {
          const s = self.ctx.createBufferSource(), f = self.ctx.createBiquadFilter(); g = self.ctx.createGain();
          s.buffer = self.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = qv; g.gain.value = 0;
          s.connect(f).connect(g).connect(self.out); s.start();
        }
        g.gain.setTargetAtTime(self.on ? v : 0, self.ctx.currentTime, 0.04);
      },
    };
  },
  hum() {   // Order's drone: detuned saws through a lowpass, beating like rotors; its level is set every frame
    const self = this; let g = null;
    return {
      set(v) {
        if (!self.ctx) return;
        if (!g) {
          const c = self.ctx; g = c.createGain(); g.gain.value = 0;
          const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 760;
          const am = c.createGain(); am.gain.value = 0.6;
          const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 31; lg.gain.value = 0.4; lfo.connect(lg).connect(am.gain); lfo.start();
          [[96, 0.5], [97.6, 0.5], [193, 0.3]].forEach(([fr, k]) => { const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; og.gain.value = k; o.connect(og).connect(f); o.start(); });
          f.connect(am).connect(g).connect(self.out);
        }
        g.gain.setTargetAtTime(self.on ? v : 0, self.ctx.currentTime, 0.08);
      },
    };
  },
};
const pourSnd = Sound.loop(900, 0.7), powderSnd = Sound.loop(4200, 0.6), whiskSnd = Sound.loop(3400, 0.8), droneSnd = Sound.hum();

// ---------------------------------------------------------------- renderer + the street's toon pipeline
const stage = $('#stage');
const phone = Math.min(innerWidth, innerHeight) < 600;
const DPR = Math.min(devicePixelRatio, phone ? 1.5 : 2);
const gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
gl.setPixelRatio(DPR);
stage.appendChild(gl.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 600);
const pipe = new ToonPipeline(gl, scene, camera);
pipe.setPixel(q.get('px') ? +q.get('px') : 2);   // the street trial's pixel mode by default (2 px); ?px=3 chunkier, ?px=0 the smooth toon
pipe.air = false;                                   // the street's volumetric air is a metres-scale effect
pipe.dof = q.has('dof') ? q.get('dof') !== '0' : !phone;
TU.uCloud.value = 0;
TU.uSunDir.value.set(-0.45, 0.78, 0.42).normalize();
TU.uSunCol.value.setRGB(1.2, 1.12, 1.0); TU.uShadeCol.value.setRGB(0.5, 0.55, 0.68); TU.uSkyCol.value.setRGB(0.66, 0.74, 0.8);
{
  const cu = pipe.comp.uniforms;
  cu.uSkyTop.value.set('#e6ddcd'); cu.uSkyBot.value.set('#f3eee5');
  cu.uLift.value.set(0.045, 0.045, 0.05); cu.uGain.value.set(1.03, 1.0, 0.96); cu.uCon.value = 0.08; cu.uVig.value = 0.14;
  pipe.dofMat.uniforms.uK.value = 1.6;
}
const CLOCK = { value: 0 };

// ---------------------------------------------------------------- toon materials (the street's light model, any mesh)
const TOON_VS = `varying vec3 vWP; varying vec3 vN; varying vec3 vNV; varying vec2 vUv; varying vec3 vLP;
void main(){ vUv = uv; vLP = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal); vNV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const toonFS = (decl, body, post) => `
uniform vec3 uSunDir, uSunCol, uShadeCol, uSkyCol; uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowTexel;
uniform vec3 uColor; uniform float uOpacity, uGloss, uEmit, uHasMap, uTime; uniform sampler2D uMap; uniform vec2 uRep;
varying vec3 vWP; varying vec3 vN; varying vec3 vNV; varying vec2 vUv; varying vec3 vLP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float shadowAt(vec3 wp, vec3 N, float ndl) {
  vec4 sc = uShadowMat * vec4(wp + N * 0.05 + uSunDir * 0.03, 1.0);
  vec3 c = sc.xyz / sc.w;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float bias = 0.0002 + 0.0006 * (1.0 - clamp(ndl, 0.0, 1.0)), s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
    s += step(c.z - bias, texture2D(uShadowMap, c.xy + vec2(float(i), float(j)) * uShadowTexel * 1.25).r);
  return smoothstep(0.3, 0.7, s / 9.0);
}
${decl}
void main() {
  vec3 base = uColor; float alpha = uOpacity;
  if (uHasMap > 0.5) { vec4 t = texture2D(uMap, vUv * uRep); base *= t.rgb; alpha *= t.a; }
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(cameraPosition - vWP);
  ${body}
  float ndl = dot(N, uSunDir);
  float sh = shadowAt(vWP, N, ndl);
  float lit = smoothstep(-0.02, 0.06, ndl) * sh;
  vec3 c = mix(base * uShadeCol, base * uSunCol, lit);
  float term = smoothstep(-0.02, 0.06, ndl) * (1.0 - smoothstep(0.06, 0.3, ndl)) * sh;
  c += base * vec3(0.07, 0.035, -0.01) * term;
  c += base * uSkyCol * (0.06 + 0.08 * max(N.y, 0.0));
  c += base * vec3(0.05, 0.06, 0.07) * max(-N.y, 0.0);
  float rim = smoothstep(0.72, 0.88, 1.0 - max(dot(N, V), 0.0)) * smoothstep(-0.2, 0.4, N.y);
  c += uSkyCol * rim * 0.06;
  if (uGloss > 0.0) { vec3 H = normalize(uSunDir + V); float s = pow(max(dot(N, H), 0.0), 70.0); c += uSunCol * smoothstep(0.45, 0.55, s) * uGloss * sh; }
  c += base * uEmit;
  ${post}
  gl_FragColor = vec4(c, alpha);
}`;
/** A toon material: colour (or a map), gloss (a hard toon highlight), emit, and optional GLSL to shape the colour. */
function toon(color, o = {}) {
  const u = {
    ...TU, uTime: CLOCK,
    uColor: { value: new THREE.Color(color) }, uOpacity: { value: o.opacity ?? 1 }, uGloss: { value: o.gloss ?? 0 },
    uEmit: { value: o.emit ?? 0 }, uMap: { value: o.map ?? null }, uHasMap: { value: o.map ? 1 : 0 },
    uRep: { value: new THREE.Vector2(...(o.rep || [1, 1])) }, ...(o.uniforms || {}),
  };
  return new THREE.ShaderMaterial({
    uniforms: u, vertexShader: TOON_VS, fragmentShader: toonFS(o.decl || '', o.body || '', o.post || ''),
    transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, side: o.side ?? THREE.FrontSide,
  });
}
const rb = (w, h, d, r, s = 2) => roundBox(w, h, d, r, s).g;
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function add(geo, mat, parent = scene, pos, cast = true) {
  const m = new THREE.Mesh(geo, mat); if (pos) m.position.copy(pos);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const fxList = (...o) => pipe.fx.push(...o);
const noShadow = (...o) => pipe.noShadow.push(...o);

// ---------------------------------------------------------------- the room
const PAL = { oat: '#ECE7DE', foam: '#FAF8F3', roast: '#8C847A', espresso: '#17120F', matcha: '#A8BC72', deep: '#5E7330' };
{
  // the counter: pale oak, a steel nose
  const oak = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#d8b88e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      x.fillStyle = ['#d8b88e', '#dcbd94', '#d3b289', '#dfc29a'][i % 4]; x.fillRect(0, i * 32, w, 31);
      x.fillStyle = 'rgba(120,84,50,.35)'; x.fillRect(0, i * 32 + 31, w, 1);
      for (let k = 0; k < 6; k++) { x.fillStyle = 'rgba(140,100,60,.12)'; x.fillRect(Math.random() * w, i * 32 + 4 + Math.random() * 24, 30 + Math.random() * 60, 1); }
    }
  }, true);
  add(rb(150, 5, 74, 0.8), toon('#ffffff', { map: oak, rep: [3, 2] }), scene, V3(10, -2.5, 8), false);
  add(rb(150, 1.4, 1.6, 0.5), toon('#c9ced2', { gloss: 0.6 }), scene, V3(10, -0.4, 45.2), false);
  // the backsplash: small white tiles
  const tiles = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#cfc9bd'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = ['#f3efe6', '#efeae0', '#f5f1e9'][(r + c) % 3]; x.fillRect(c * 32 + 1, r * 32 + 1, 30, 30); }
  }, true);
  add(new THREE.PlaneGeometry(160, 10), toon('#ffffff', { map: tiles, rep: [40, 2.5] }), scene, V3(10, 5, -27), false);
  // the window strip: the grey city outside, Order's standard towers
  const city = canvasTex(1024, 192, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9dee2'); g.addColorStop(1, '#eef0ef'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    let px = 0; while (px < w) {
      const bw = 40 + Math.random() * 90, bh = 60 + Math.random() * 120, tone = 170 + Math.random() * 40 | 0;
      x.fillStyle = `rgb(${tone},${tone + 3},${tone + 6})`; x.fillRect(px, h - bh, bw, bh);
      x.fillStyle = `rgba(255,255,255,.35)`; for (let yy = h - bh + 8; yy < h - 6; yy += 12) x.fillRect(px + 5, yy, bw - 10, 2);
      px += bw + 4 + Math.random() * 10;
    }
    x.fillStyle = 'rgba(190,196,202,.6)'; x.fillRect(0, h - 14, w, 14);
  });
  add(new THREE.PlaneGeometry(160, 22), toon('#ffffff', { map: city, emit: 0.35 }), scene, V3(10, 21, -27.2), false);
  // window frame and the functional panels above
  add(rb(160, 1.6, 2.4, 0.4), toon('#d9d6cf'), scene, V3(10, 10.4, -26.5), false);
  add(rb(160, 1.6, 2.4, 0.4), toon('#d9d6cf'), scene, V3(10, 32.4, -26.5), false);
  for (let i = 0; i < 9; i++) add(rb(1.4, 22, 2, 0.3), toon('#d9d6cf'), scene, V3(-66 + i * 19.5, 21.4, -26.4), false);
  const greys = ['#e4e1da', '#dad7d0', '#e9e6df', '#d4d2cc'];
  for (let i = 0; i < 6; i++) add(rb(26.4, 20, 1.6, 0.6), toon(greys[i % 4]), scene, V3(-64 + i * 26.8, 43.6, -27), false);
  add(rb(160, 1.6, 1.8, 0.4), toon(PAL.matcha), scene, V3(10, 34, -26.4), false);   // one matcha stripe: the shop's colour
  // things at the back of the counter: a matcha tin, a jar of whisks' spare tines, a stack of cups, a small plant
  const tinLabel = canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#5E7330'; x.fillRect(0, 0, w, h); x.fillStyle = '#FAF8F3'; x.font = '900 46px "Refillit Grotesk", sans-serif'; x.fillText('MATCHA', 18, 70);
    x.font = '600 18px "Refillit Grotesk", sans-serif'; x.fillText('UJI · HAND PICKED', 20, 100);
  });
  const tin = new THREE.Group(); tin.position.set(-22, 0, -19); scene.add(tin);
  add(new THREE.CylinderGeometry(3.4, 3.4, 9, 32).translate(0, 4.5, 0), toon('#ffffff', { map: tinLabel, gloss: 0.5 }), tin);
  add(new THREE.CylinderGeometry(3.55, 3.55, 1.4, 32).translate(0, 9.6, 0), toon('#c9ced2', { gloss: 0.8 }), tin);
  for (let i = 0; i < 4; i++) add(lathe([[0, 0], [2.6, 0], [3.3, 6.2], [3.25, 6.4], [3.15, 6.2], [2.45, 0.3], [0, 0.3]], 28), toon('#f4f0e7', { gloss: 0.3 }), scene, V3(24, i * 1.15, -18));
  const pot = new THREE.Group(); pot.position.set(32, 0, -12); scene.add(pot);
  add(lathe([[0, 0], [3, 0], [3.6, 5], [3.3, 5.2], [0, 4.6]], 24), toon('#c98a5a'), pot);
  for (let i = 0; i < 7; i++) {
    const leaf = add(new THREE.SphereGeometry(1, 12, 8).scale(1.1, 2.6, 0.5), toon('#6f8f45'), pot, V3(0, 6.5, 0));
    leaf.rotation.set(rand(-0.5, 0.5), (i / 7) * Math.PI * 2, rand(0.3, 0.9)); leaf.position.add(V3(Math.cos(i) * 0.6, rand(0, 1.2), Math.sin(i) * 0.6));
  }
}
// a soft contact shadow under things the sun leaves standing in the open
const blobTex = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(60,44,30,.32)'); g.addColorStop(1, 'rgba(60,44,30,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
function blob(r, parent, y = 0.05) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.position.y = y; parent.add(m); fxList(m); return m;
}

// ---------------------------------------------------------------- the glass
const G = { base: 1.0, rim: 15.0, r0: 3.3, r1: 4.15, mark: 8.8, max: 14.75 };
const rIn = (y) => G.r0 + ((G.r1 - G.r0) * (y - G.base)) / (G.rim - G.base);
const glassG = new THREE.Group(); scene.add(glassG);
// a matcha felt coaster
add(new THREE.CylinderGeometry(5.6, 5.6, 0.3, 48).translate(0, 0.15, 0), toon(PAL.matcha), glassG);
const GLASS_Y = 0.3;
const inGlass = new THREE.Group(); inGlass.position.y = GLASS_Y; glassG.add(inGlass);
const glassMat = toon('#e8f3f5', {
  transparent: true, side: THREE.DoubleSide, gloss: 1.4,
  body: `vec3 nv = normalize(vNV) * (gl_FrontFacing ? 1.0 : -1.0);
    float f = pow(1.0 - abs(dot(N, V)), 2.2);
    alpha = 0.06 + 0.42 * f;
    float b1 = smoothstep(0.40, 0.44, nv.x) * (1.0 - smoothstep(0.56, 0.6, nv.x));
    float b2 = smoothstep(-0.74, -0.7, nv.x) * (1.0 - smoothstep(-0.64, -0.6, nv.x)) * 0.55;
    float band = (b1 + b2) * (gl_FrontFacing ? 1.0 : 0.0);`,
  post: 'c += vec3(1.15) * band; alpha = max(alpha, band * 0.8);',
});
const glass = add(lathe([[0, 0], [3.45, 0], [3.62, 0.2], [4.33, G.rim], [4.25, G.rim + 0.12], [G.r1, G.rim], [G.r0, G.base], [0, G.base]], 64), glassMat, inGlass);
glass.renderOrder = 3; noShadow(glass);
// the shop's mark on the glass: its top edge is where the milk should stop
const markTex = canvasTex(512, 128, (x, w, h) => {
  x.clearRect(0, 0, w, h);
  x.fillStyle = 'rgba(94,115,48,.95)'; x.fillRect(40, 0, w - 80, 5);
  x.font = 'italic 900 64px "Refillit Grotesk", sans-serif'; x.textAlign = 'center'; x.fillText('Refillit', w / 2, 76);
  x.font = '700 18px "Refillit Grotesk", sans-serif'; x.fillText('HAND · MADE · MATCHA', w / 2, 112);
});
{
  const y0 = G.mark - 2.4, y1 = G.mark, rOut = (y) => 3.62 + ((4.33 - 3.62) * (y - 0.2)) / (G.rim - 0.2) + 0.03;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rOut(y1), rOut(y0), y1 - y0, 40, 1, true, -0.75, 1.5),
    new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthWrite: false }));
  m.position.y = (y0 + y1) / 2; m.renderOrder = 4; inGlass.add(m); fxList(m);
}
// a blend's split: a dashed line round the glass where the first milk stops (only while pouring a blend)
const rGlassOut = (y) => 3.62 + ((4.33 - 3.62) * (y - 0.2)) / (G.rim - 0.2) + 0.05;
const splitTex = canvasTex(256, 16, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(23,18,15,.9)'; for (let i = 0; i < w; i += 16) x.fillRect(i, 0, 9, h); });
splitTex.wrapS = THREE.RepeatWrapping; splitTex.repeat.set(3, 1);
const splitLine = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.16, 48, 1, true), new THREE.MeshBasicMaterial({ map: splitTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
splitLine.renderOrder = 4; splitLine.visible = false; inGlass.add(splitLine); fxList(splitLine);
function showSplit(y) {
  splitLine.visible = y != null;
  if (y != null) { const r = rGlassOut(y); splitLine.position.y = y; splitLine.scale.set(r, 1, r); }
}
blob(6.5, glassG, 0.32);

// the drink inside: a cylinder re-shaped on the CPU to the glass's taper and the current level (so the shadow and
// outline passes see the same shape); coloured in layers by height
const liquidU = {
  uSyrupTop: { value: 0 }, uMilkTop: { value: 99 }, uTop: { value: 0 }, uMix: { value: 0 }, uFoam: { value: 0 }, uHasMatcha: { value: 0 },
  uMilk: { value: new THREE.Color('#f5f2ea') }, uMatcha: { value: new THREE.Color('#7f9e45') }, uSyrupC: { value: new THREE.Color('#d39a4c') }, uFoamC: { value: new THREE.Color('#c7da8e') },
};
const liquidMat = toon('#ffffff', {
  uniforms: liquidU, emit: 0.08, gloss: 0.5,
  decl: 'uniform float uSyrupTop, uMilkTop, uTop, uMix, uFoam, uHasMatcha; uniform vec3 uMilk, uMatcha, uSyrupC, uFoamC;',
  body: `float y = vLP.y; vec3 col = uMilk;
    col = mix(uSyrupC, col, smoothstep(uSyrupTop - 0.12, uSyrupTop + 0.12, y));
    if (uHasMatcha > 0.5) {
      float ang = atan(vLP.z, vLP.x);
      float n = sin(ang * 3.0 + uTime * 0.4) * 0.5 + sin(ang * 7.0 - y * 1.7 + uTime * 0.25) * 0.3 + sin(ang * 13.0 + y * 3.1) * 0.2;
      float w = 0.16 + uMix * 2.6;
      float e = uMilkTop + n * w * 0.45;
      float t = smoothstep(e - w, e + w, y);
      float wisp = smoothstep(0.62, 1.0, sin(ang * 5.0 + y * 1.4 + uTime * 0.35) * 0.5 + 0.5) * uMix;
      wisp *= smoothstep(uMilkTop - 5.0 * uMix - 0.3, uMilkTop, y);
      t = max(t, wisp * 0.6);
      col = mix(col, uMatcha, t);
      col = mix(col, uFoamC, smoothstep(uTop - 0.5, uTop - 0.05, y) * uFoam);
    }
    base = col;`,
});
const liquidGeo = new THREE.CylinderGeometry(1, 1, 1, 56, 1).translate(0, 0.5, 0);
const unitPos = liquidGeo.attributes.position.array.slice();
const liquid = add(liquidGeo, liquidMat, inGlass);
liquid.frustumCulled = false;
function shapeLiquid(top) {
  const p = liquidGeo.attributes.position.array, b = G.base + 0.02;
  for (let i = 0; i < p.length; i += 3) {
    const y = b + unitPos[i + 1] * Math.max(top - b, 0.01), r = rIn(y) - 0.07;
    p[i] = unitPos[i] * r; p[i + 1] = y; p[i + 2] = unitPos[i + 2] * r;
  }
  liquidGeo.attributes.position.needsUpdate = true; liquidGeo.computeBoundingSphere();
  liquid.visible = top > b + 0.03;
}

// lid and straw (the last ritual)
const lid = add(new THREE.CylinderGeometry(4.5, 4.5, 0.45, 48).translate(0, 0.22, 0), toon('#eef6f6', { transparent: true, opacity: 0.55, gloss: 1.2 }), inGlass);
add(new THREE.CylinderGeometry(4.0, 4.3, 0.5, 48, 1, true).translate(0, 0.65, 0), toon('#eef6f6', { transparent: true, opacity: 0.5, side: THREE.DoubleSide }), lid);
lid.renderOrder = 5; noShadow(lid);
const straw = add(new THREE.CylinderGeometry(0.42, 0.42, 21, 16).translate(0, 10.5, 0), toon(PAL.espresso, { gloss: 0.8 }), inGlass);
straw.rotation.z = -0.12;

// ---------------------------------------------------------------- ice
const iceGeo = rb(2.1, 2.1, 2.1, 0.5, 2);
const iceMat = toon('#e6f4fb', {
  transparent: true, gloss: 1.6, emit: 0.06,
  body: 'float f = pow(1.0 - abs(dot(N, V)), 2.0); alpha = 0.42 + 0.45 * f;',
});
function iceCube() { const m = new THREE.Mesh(iceGeo, iceMat); m.renderOrder = 1; m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); noShadow(m); return m; }
const SLOTS = [];
for (let i = 0; i < 12; i++) {
  const layer = Math.floor(i / 3), a = (i % 3) * (Math.PI * 2 / 3) + layer * 1.05;
  SLOTS.push(V3(Math.cos(a) * 1.45, G.base + 1.15 + layer * 2.05, Math.sin(a) * 1.45));
}
const bucket = new THREE.Group(); bucket.position.set(-12.5, 0, -7); scene.add(bucket);
add(lathe([[0, 0], [4.2, 0], [4.9, 9], [5.1, 9.3], [4.75, 9.3], [4.0, 0.5], [0, 0.5]], 40), toon('#c7ccd1', { gloss: 0.9, side: THREE.DoubleSide }), bucket);
for (let i = 0; i < 9; i++) { const c = iceCube(); c.position.set(rand(-2.8, 2.8), 7.6 + rand(0, 1.5), rand(-2.8, 2.8)); bucket.add(c); }
blob(6, bucket);
// the scoop: a half-pipe, mouth toward +x, handle to the -x
const scoop = new THREE.Group(); scene.add(scoop);
{
  const steel = toon('#cfd4d8', { gloss: 1.0, side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(1.9, 1.9, 5.6, 22, 1, true, Math.PI, Math.PI).rotateZ(Math.PI / 2), steel, scoop);
  add(new THREE.CircleGeometry(1.9, 22, Math.PI, Math.PI).rotateY(Math.PI / 2).translate(-2.8, 0, 0), steel, scoop);
  add(new THREE.CylinderGeometry(0.32, 0.32, 5.5, 12).rotateZ(Math.PI / 2 + 0.35).translate(-5.4, 0.9, 0), toon('#2c2a28', { gloss: 0.4 }), scoop);
}
const SCOOP_REST = V3(-8, 16.5, 2);
const BUCKET_TOP = V3(-12.5, 9.3, -7), GLASS_TOP = V3(0, 15.3, 0);
// where a held cube would land: the finger's line of sight met at the rim's height (the cube itself rides higher, so
// judging by its own position put every cube that *looked* over the opening in front of the glass)
const ICE_OK = G.r1 + 0.6, ICE_RIM = G.r1 + 2.0;
const iceAim = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PAL.deep, transparent: true, opacity: 0.85, depthTest: false }));
iceAim.renderOrder = 6; iceAim.visible = false; scene.add(iceAim); fxList(iceAim);
/** Is the pointer within r (world cm, at that point) of a spot, measured on screen? */
function nearOnScreen(e, at, r) {
  if (!e) return false;
  const rc = gl.domElement.getBoundingClientRect(), a = at.clone().project(camera), b = at.clone().add(V3(r, 0, 0)).project(camera);
  const sx = (a.x * 0.5 + 0.5) * rc.width + rc.left, sy = (-a.y * 0.5 + 0.5) * rc.height + rc.top;
  const rp = Math.abs(b.x - a.x) * 0.5 * rc.width;
  return Math.hypot(e.clientX - sx, (e.clientY - sy) * 0.8) < rp;
}
/** Pixel distance from the pointer to a spot, and how many pixels r (cm) is there. */
function screenGap(e, at, r) {
  const rc = gl.domElement.getBoundingClientRect(), a = at.clone().project(camera), b = at.clone().add(V3(r, 0, 0)).project(camera);
  const sx = (a.x * 0.5 + 0.5) * rc.width + rc.left, sy = (-a.y * 0.5 + 0.5) * rc.height + rc.top;
  return { d: Math.hypot(e.clientX - sx, e.clientY - sy), r: Math.abs(b.x - a.x) * 0.5 * rc.width };
}
const SCOOP_SLOTS = [V3(-1.6, -0.75, 0.5), V3(0, -0.85, -0.5), V3(1.6, -0.75, 0.4), V3(-0.8, 0.5, -0.3), V3(0.8, 0.45, 0.5), V3(0, 1.4, 0)];

// ---------------------------------------------------------------- syrup pump and milk bottle
const pump = new THREE.Group(); scene.add(pump);
const pumpHead = new THREE.Group(); pump.add(pumpHead);
{
  const label = canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#FAF8F3'; x.fillRect(0, 0, w, h); x.fillStyle = '#17120F';
    x.font = '900 40px "Refillit Grotesk", sans-serif'; x.fillText('SYRUP', 20, 58); x.font = '700 22px "Refillit Grotesk", sans-serif'; x.fillText('糖漿 · CANE', 22, 96);
  });
  add(lathe([[0, 0], [2.5, 0], [2.6, 8.5], [1.8, 10.2], [1.1, 10.8], [0, 10.8]], 32), toon('#b9772f', { gloss: 1.0 }), pump);
  add(new THREE.CylinderGeometry(2.64, 2.64, 3.6, 32, 1, true).translate(0, 4.2, 0), toon('#ffffff', { map: label }), pump);
  add(new THREE.CylinderGeometry(1.15, 1.15, 1.1, 20).translate(0, 11.3, 0), toon('#2a2826'), pump);
  add(new THREE.CylinderGeometry(0.34, 0.34, 2.6, 12).translate(0, 13.1, 0), toon('#f1eee8'), pumpHead);
  add(rb(1.8, 1.1, 1.8, 0.35), toon('#f1eee8', { gloss: 0.6 }), pumpHead, V3(0, 14.8, 0));
  add(new THREE.CylinderGeometry(0.3, 0.3, 5.0, 12).rotateZ(Math.PI / 2).translate(-2.6, 14.9, 0), toon('#f1eee8'), pumpHead);
  add(new THREE.CylinderGeometry(0.3, 0.26, 0.8, 12).translate(-5.0, 14.5, 0), toon('#f1eee8'), pumpHead);
  blob(3.6, pump);
}
const PUMP_HOME = V3(26, 0, -6), PUMP_USE = V3(8.4, 0, -1.2);
pump.position.copy(PUMP_HOME);

// the milks: one bottle each, told apart by the label's colour and its big word. Lighter milks (plant milks) don't sit
// as heavily under the matcha, so the layer's slow zone is narrower: the same drink, a harder pour
const MILKS = [
  { k: '鮮奶', word: '鮮乳', en: 'FRESH MILK', c: '#f5f2ea', label: '#A8BC72', fast: 0.3, w: 5 },
  { k: '低脂鮮奶', word: '低脂', en: 'LOW FAT', c: '#f2f5f5', label: '#9cc4d8', fast: 0.26, w: 2 },
  { k: '燕麥奶', word: '燕麥', en: 'OAT', c: '#eedfc2', label: '#d9b27a', fast: 0.2, w: 3 },
];
const pickMilk = () => { let r = Math.random() * MILKS.reduce((a, m) => a + m.w, 0); return MILKS.findIndex((m) => (r -= m.w) < 0); };
// an order's milk is a list of { i, p }: one kind (p 1), or now and then a blend of two in tenths (3:7, 5:5, 7:3),
// the first listed poured first, up to the dashed line on the glass
function pickMilkOrder() {
  if (Math.random() >= 0.3) return [{ i: pickMilk(), p: 1 }];
  const a = pickMilk(); let b = pickMilk(); while (b === a) b = Math.floor(Math.random() * MILKS.length);
  const p = pick([0.3, 0.5, 0.7]);
  return [{ i: a, p }, { i: b, p: +(1 - p).toFixed(1) }];
}
const milkName = (m) => (m.length === 1 ? MILKS[m[0].i].k : m.map((x) => `${MILKS[x.i].word} ${Math.round(x.p * 10)}`).join('：'));
const BOTTLE_S = 0.7, MOUTH_Y = 13.6 * BOTTLE_S;
const BOTTLE_SPOTS = [[V3(6.6, MOUTH_Y, 4.2), V3(22, MOUTH_Y, 5)], [V3(10.4, MOUTH_Y, -0.6), V3(26, MOUTH_Y, 0)], [V3(14.2, MOUTH_Y, 4.2), V3(30, MOUTH_Y, 5)]];
const MILK_HAND = V3(7.4, MOUTH_Y + 7.4, 2.6);   // a tapped bottle comes up to here: in your hand, ready to tip
const MILK_POUR = V3(2.4, 17.2, 0.4);
const BOTTLES = MILKS.map((mk, i) => {
  const g = new THREE.Group(); scene.add(g);   // the pivot is the bottle's mouth
  const inner = new THREE.Group(); inner.position.y = -MOUTH_Y; inner.scale.setScalar(BOTTLE_S); inner.rotation.y = Math.PI; g.add(inner);
  // the label wraps the whole bottle: the word sits in the middle of the strip (squeezed back to true proportions)
  // and the bottle is turned so that middle faces the counter's front
  const label = canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = mk.label; x.fillRect(0, 0, w, h); x.fillStyle = '#17120F'; x.textAlign = 'center';
    x.save(); x.translate(w / 2, 0); x.scale(0.72, 1);
    x.font = '900 64px "Refillit Grotesk", sans-serif'; x.fillText(mk.word, 0, 74);
    x.font = '700 20px "Refillit Grotesk", sans-serif'; x.fillText(mk.en, 0, 106);
    x.restore();
  });
  add(lathe([[0, 0], [2.9, 0], [3.1, 0.5], [3.1, 8.2], [2.0, 10.6], [1.35, 12.2], [1.45, 13.6], [1.1, 13.6], [0, 13.0]], 36), toon(mk.c, { gloss: 0.9 }), inner);
  add(new THREE.CylinderGeometry(3.14, 3.14, 3.6, 36, 1, true).translate(0, 4.4, 0), toon('#ffffff', { map: label }), inner);
  add(new THREE.TorusGeometry(1.3, 0.22, 8, 24).rotateX(Math.PI / 2).translate(0, 13.5, 0), toon(mk.label, { gloss: 0.5 }), inner);   // a coloured ring at the mouth
  const [ready, home] = BOTTLE_SPOTS[i];
  g.position.copy(home);
  const sh = blob(2.9, scene); sh.position.set(home.x, 0.05, home.z);
  return { i, g, ready, home, sh, stream: null };
});

// streams: a thin cylinder from a spout straight down to a surface (colour pass only)
function stream(color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, -0.5, 0), toon(color, { emit: 0.12, gloss: 0.6 }));
  m.visible = false; scene.add(m); fxList(m);
  return { m, set(from, toY, r) { if (r < 0.03 || from.y <= toY) { m.visible = false; return; } m.visible = true; m.position.copy(from); m.scale.set(r, from.y - toY, r); } };
}
BOTTLES.forEach((b) => { b.stream = stream(MILKS[b.i].c); });
const syrupStream = stream('#d39a4c'), matchaStream = stream('#7f9e45'), waterStream = stream('#dfeef4');

// ---------------------------------------------------------------- the matcha station: scale, bowl, sifter, kettle, whisk
const B = V3(44, 0, -2);
const station = new THREE.Group(); station.position.copy(B); scene.add(station);
add(rb(13, 1.8, 13, 0.5), toon('#2e3133', { gloss: 0.3 }), station, V3(0, 0.9, 0));
add(new THREE.CylinderGeometry(5.6, 5.6, 0.3, 40).translate(0, 1.95, 0), toon('#c7ccd1', { gloss: 0.8 }), station);
add(rb(6, 0.25, 2.2, 0.1), toon('#1d2419'), station, V3(0, 1.85, 5.6));
blob(9, station);
const LCD_AT = V3(B.x, 2.0, B.z + 5.6);
// the bowl: cream glaze, a celadon lip, the unglazed foot; its pivot is the lip it pours from
const BOWL_Y = 2.1, BOWL_LIP = V3(-6.3, 6.2, 0);
const bowlPivot = new THREE.Group(); scene.add(bowlPivot);
const bowl = new THREE.Group(); bowl.position.copy(BOWL_LIP).multiplyScalar(-1); bowlPivot.add(bowl);
add(lathe([[0, 0], [2.9, 0], [3.0, 0.7], [4.6, 1.6], [5.9, 3.6], [6.5, 6.0], [6.4, 6.35], [6.1, 6.1], [5.6, 3.8], [4.3, 1.9], [2.6, 1.0], [0, 0.95]], 56),
  toon('#efe8da', { gloss: 0.7, side: THREE.DoubleSide, body: `base = mix(vec3(0.62, 0.52, 0.40), base, step(0.75, vLP.y));
    base = mix(base, vec3(0.38, 0.5, 0.33), smoothstep(5.2, 5.5, vLP.y) * step(5.95, length(vLP.xz)));` }), bowl);
const BOWL_HOME = V3(B.x, BOWL_Y, B.z).add(BOWL_LIP);
const LAYER_REST = V3(11, 0, 5).add(BOWL_LIP), LAYER_POUR = V3(2.2, 21, 0.4), FAST = 0.3;
bowlPivot.position.copy(BOWL_HOME);
const mound = add(new THREE.ConeGeometry(1, 1, 28).translate(0, 0.5, 0), toon('#7f9c3f'), bowl, V3(0, 0.98, 0));
mound.visible = false;
const BOWL_LIQ = 3.3;
const bowlU = {
  uFoam: { value: 0 }, uClump: { value: 1 },
  uDark: { value: new THREE.Color('#4f6a2a') }, uBright: { value: new THREE.Color('#9cbb55') }, uFoamC: { value: new THREE.Color('#cfe09a') },
  uTrail: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)) },   // the whisk's wake: x, z, strength
};
// a very shallow dome (the foam stands a little proud in the middle), so it shades like a surface, not a sticker
const DOME_R = 44.3;
const bowlLiquid = add(new THREE.SphereGeometry(DOME_R, 80, 8, 0, Math.PI * 2, 0, Math.asin(5.15 / DOME_R)).translate(0, 0.3 - DOME_R, 0), toon('#ffffff', {
  uniforms: bowlU, emit: 0.07, gloss: 0.35,
  decl: `uniform float uFoam, uClump; uniform vec3 uDark, uBright, uFoamC; uniform vec4 uTrail[10];
    // soft round dots: bubbles of a size set by s (cells per cm)
    float dots(vec2 p, float s, float seed, float keep) { vec2 g = p * s, i = floor(g), f = fract(g); float m = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y));
        vec2 c = o + vec2(h21(i + o + seed), h21(i + o + seed + 7.3)) * 0.8 + 0.1 - f;
        float r = 0.16 + 0.22 * h21(i + o + seed + 3.1), d = length(c);
        m = max(m, (1.0 - smoothstep(r * 0.55, r, d)) * step(h21(i + o + seed + 5.5), keep)); }
      return m; }`,
  body: `vec2 p = vLP.xz; float rr = length(p) / 5.15;
    // tea that hasn't been whisked marbles dark and light; whisking evens it out
    float mb = vnoise(p * 0.9 + vec2(uTime * 0.04, 0.0)) * 0.6 + vnoise(p * 2.3 - uTime * 0.03) * 0.4;
    vec3 col = mix(uDark, uBright, clamp(0.18 + 0.6 * uFoam + (mb - 0.5) * 0.7 * (1.0 - uFoam), 0.0, 1.0));
    // specks of powder that haven't dissolved
    float cl = smoothstep(0.76, 0.82, vnoise(p * 3.4 + 7.0)) * uClump;
    col = mix(col, uDark * 0.45, cl);
    // bubbles: a few big ones when barely whisked, then smaller and denser
    float big = dots(p + vec2(uTime * 0.06, 0.0), 1.6, 0.0, 0.3) * (1.0 - smoothstep(0.2, 0.7, uFoam)) * smoothstep(0.0, 0.08, uFoam + 0.02);
    float mid = dots(p, mix(3.0, 6.0, uFoam), 11.0, mix(0.25, 0.8, uFoam)) * smoothstep(0.15, 0.55, uFoam);
    col = mix(col, uFoamC * 1.05, big * 0.4 + mid * 0.35 * (1.0 - smoothstep(0.85, 1.0, uFoam) * 0.6));
    // the micro-foam: a pale, even cream with a fine grain
    float fine = vnoise(p * 22.0) * 0.6 + vnoise(p * 41.0 + 3.0) * 0.4;
    col = mix(col, uFoamC, smoothstep(0.3, 1.0, uFoam) * 0.75);
    col *= 1.0 + (fine - 0.5) * 0.14 * smoothstep(0.2, 1.0, uFoam);
    // the finished foam is a mat of pin-head bubbles: a faint, even sparkle
    float pin = dots(p + vec2(0.0, uTime * 0.02), 9.0, 23.0, 0.9);
    col *= 1.0 + pin * 0.1 * smoothstep(0.55, 1.0, uFoam);
    // the wake: lighter streaks where the tines just went through
    float wake = 0.0;
    for (int i = 0; i < 10; i++) { vec2 d = p - uTrail[i].xy; wake += exp(-dot(d, d) * 2.2) * uTrail[i].z; }
    col = mix(col, uFoamC * 1.12, clamp(wake, 0.0, 1.0) * 0.4);
    // the meniscus: a thin darker line where the tea meets the bowl
    col *= 1.0 - smoothstep(0.9, 1.0, rr) * 0.28;
    base = col;`,
}), bowl, V3(0, BOWL_LIQ, 0));
bowlLiquid.visible = false;
// the sifter: a fine mesh cup on a rim with a handle
const sifter = new THREE.Group(); scene.add(sifter);
{
  const steel = toon('#cfd4d8', { gloss: 1.0 });
  add(new THREE.TorusGeometry(2.8, 0.15, 8, 40).rotateX(Math.PI / 2), steel, sifter);
  add(new THREE.SphereGeometry(2.75, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon('#aeb4ba', { transparent: true, opacity: 0.55, side: THREE.DoubleSide,
    body: 'vec2 m = abs(fract(vec2(atan(vLP.z, vLP.x) * 12.0, vLP.y * 3.0)) - 0.5); alpha = mix(0.15, 0.9, step(0.38, max(m.x, m.y)));' }), sifter);
  add(new THREE.CylinderGeometry(0.28, 0.28, 7, 10).rotateZ(Math.PI / 2).translate(6.3, 0.2, 0), toon('#2c2a28'), sifter);
}
const SIFT_HOME = V3(B.x - 14, 14, B.z - 6), SIFT_USE = V3(B.x, BOWL_Y + 10.5, B.z);
sifter.position.copy(SIFT_HOME);
noShadow(sifter.children[1]);
// powder: falling points (colour pass only)
const POW_N = 180;
const powGeo = new THREE.BufferGeometry();
powGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(POW_N * 3).fill(-999), 3));
const powder = new THREE.Points(powGeo, new THREE.PointsMaterial({ color: new THREE.Color('#8fb24a'), size: 0.32, sizeAttenuation: true }));
powder.frustumCulled = false; scene.add(powder); fxList(powder);
const powP = Array.from({ length: POW_N }, () => ({ p: V3(0, -999, 0), v: V3(), live: false }));
// whisking particles (colour pass only): round sprites sized in centimetres
//   drops    tea flicked up by fast strokes, falling back in; fewer once the foam has body
//   bubbles  on the surface: big and loose at first, then small and dense; they drift with the whisk and pop
const PT_SCALE = { value: 600 };   // px per cm at depth 1: set on resize
const PT_VS = `attribute float aSize; attribute float aAlpha; attribute vec3 aCol; uniform float uScale; varying float vA; varying vec3 vC;
  void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / -mv.z; vA = aAlpha; vC = aCol; }`;
function sprites(n, fs) {
  const g = new THREE.BufferGeometry(), f = (k) => new THREE.Float32BufferAttribute(new Float32Array(n * k), k);
  g.setAttribute('position', f(3)); g.setAttribute('aSize', f(1)); g.setAttribute('aAlpha', f(1)); g.setAttribute('aCol', f(3));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uScale: PT_SCALE }, vertexShader: PT_VS, fragmentShader: fs, transparent: true, depthWrite: false }));
  pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts); fxList(pts);
  return { g, n, list: Array.from({ length: n }, () => ({ live: false, p: V3(), v: V3(), t: 0, life: 1, s: 1, c: new THREE.Color() })) };
}
const drops = sprites(140, `varying float vA; varying vec3 vC;
  void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard;
    float hl = smoothstep(0.2, 0.0, length(q - vec2(-0.13, -0.15)));
    gl_FragColor = vec4(vC * (0.92 + 0.2 * smoothstep(0.5, 0.2, d)) + hl * 0.45, smoothstep(0.5, 0.4, d) * vA); }`);
const bubbles = sprites(160, `varying float vA; varying vec3 vC;
  void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard;
    float rim = smoothstep(0.5, 0.43, d) * smoothstep(0.26, 0.43, d);
    float hl = smoothstep(0.11, 0.0, length(q - vec2(-0.15, -0.17)));
    float a = (smoothstep(0.5, 0.45, d) * 0.12 + rim * 0.5 + hl * 0.9) * vA;
    gl_FragColor = vec4(vC * (0.9 + rim * 0.25) + hl * 0.7, a); }`);
const tmpC = new THREE.Color();
// the height of the bowl's tea at (x, z), world space (the bowl sits at home while whisking)
function teaY(x, z) { const dx = x - B.x, dz = z - B.z; return BOWL_Y + bowlLiquid.position.y + bowlLiquid.scale.y * (0.3 - (dx * dx + dz * dz) / (2 * DOME_R)); }
function spawnDrop(at, v, foam) {
  const d = drops.list.find((x) => !x.live); if (!d) return;
  d.live = true; d.t = 0; d.life = rand(0.5, 0.9);
  d.p.set(at.x + rand(-0.7, 0.7), teaY(at.x, at.z) + 0.1, at.z + rand(-0.7, 0.7));
  d.v.set(v.x * rand(0.08, 0.2) + rand(-3, 3), rand(5, 11) * (1 - foam * 0.35), v.z * rand(0.08, 0.2) + rand(-3, 3));
  d.s = rand(0.18, 0.42) * (1 - foam * 0.4);
  d.c.copy(bowlU.uBright.value).lerp(bowlU.uFoamC.value, foam * 0.7);
}
function spawnBubble(x, z, spread, foam) {
  const b = bubbles.list.find((q) => !q.live); if (!b) return;
  const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * spread;
  b.p.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
  const dx = b.p.x - B.x, dz = b.p.z - B.z, rr = Math.hypot(dx, dz);
  if (rr > 4.7) { b.p.x = B.x + dx / rr * 4.7; b.p.z = B.z + dz / rr * 4.7; }
  b.live = true; b.t = 0; b.life = rand(0.35, 1.3) * (1 + foam);
  b.s = lerp(rand(0.3, 1.15), rand(0.14, 0.32), smooth(clamp(foam * 1.2, 0, 1)));
  b.v.set(rand(-0.4, 0.4), 0, rand(-0.4, 0.4));
  b.c.copy(bowlU.uBright.value).lerp(bowlU.uFoamC.value, 0.2 + 0.8 * foam).multiplyScalar(1.1);
}
function clearParticles() { [drops, bubbles].forEach((s) => s.list.forEach((p) => { p.live = false; })); }
function updateParticles(dt) {
  const foam = S ? S.foam : 0, wv = S ? S.whiskV : V3();
  // drops: a short arc under gravity; gone when they land back in the tea (or hit the bowl's wall)
  let a = drops.g.attributes;
  drops.list.forEach((d, i) => {
    if (d.live) {
      d.t += dt; d.v.y -= 42 * dt; d.p.addScaledVector(d.v, dt);
      const dx = d.p.x - B.x, dz = d.p.z - B.z, rr = Math.hypot(dx, dz);
      if (rr > 5.4) { d.v.x *= -0.3; d.v.z *= -0.3; d.p.x = B.x + dx / rr * 5.4; d.p.z = B.z + dz / rr * 5.4; }
      if ((d.v.y < 0 && d.p.y < teaY(d.p.x, d.p.z)) || d.t > d.life) {
        d.live = false;
        if (Math.random() < 0.35) spawnBubble(d.p.x, d.p.z, 0.2, foam);   // a little ring where it lands
      }
    }
    a.position.setXYZ(i, d.live ? d.p.x : 0, d.live ? d.p.y : -999, d.p.z);
    a.aSize.setX(i, d.s); a.aAlpha.setX(i, d.live ? 1 - smooth(clamp((d.t / d.life - 0.75) * 4, 0, 1)) : 0);
    a.aCol.setXYZ(i, d.c.r, d.c.g, d.c.b);
  });
  for (const k in a) a[k].needsUpdate = true;
  // bubbles: ride the surface, swept along by the whisk; at the end of their life they swell a touch and pop
  a = bubbles.g.attributes;
  bubbles.list.forEach((b, i) => {
    let s = b.s, al = 0;
    if (b.live) {
      b.t += dt;
      b.v.lerp(V3(wv.x * 0.05, 0, wv.z * 0.05), 1 - Math.exp(-dt * 3)); b.p.addScaledVector(b.v, dt);
      const dx = b.p.x - B.x, dz = b.p.z - B.z, rr = Math.hypot(dx, dz);
      if (rr > 4.8) { b.p.x = B.x + dx / rr * 4.8; b.p.z = B.z + dz / rr * 4.8; b.v.multiplyScalar(-0.2); }
      b.p.y = teaY(b.p.x, b.p.z) + 0.04;
      const k = b.t / b.life, pop = clamp((k - 0.9) * 10, 0, 1);
      s = b.s * (smooth(Math.min(1, k * 6)) * 0.6 + 0.4) * (1 + pop * 0.5);
      al = (1 - pop) * Math.min(1, k * 8);
      if (b.t > b.life) { b.live = false; if (b.s > 0.6 && Math.random() < 0.5) { spawnDrop(b.p, V3(), foam); } }
    }
    a.position.setXYZ(i, b.p.x, b.live ? b.p.y : -999, b.p.z);
    a.aSize.setX(i, s); a.aAlpha.setX(i, al); a.aCol.setXYZ(i, b.c.r, b.c.g, b.c.b);
  });
  for (const k in a) a[k].needsUpdate = true;
}
// the kettle: a gooseneck; its pivot is the spout's tip
const kettle = new THREE.Group(); scene.add(kettle);
{
  const inner = new THREE.Group(); inner.position.set(7.8, -8.8, 0); kettle.add(inner);
  const black = toon('#2b2a28', { gloss: 0.7 });
  add(lathe([[0, 0], [3.6, 0], [4.0, 0.5], [4.0, 5.8], [3.1, 7.4], [1.3, 8.0], [0, 8.1]], 36), black, inner);
  add(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 12).translate(0, 8.5, 0), toon('#c9a26a'), inner);
  const curve = new THREE.CatmullRomCurve3([V3(-3.4, 1.4, 0), V3(-5.6, 2.2, 0), V3(-7.0, 5.5, 0), V3(-7.2, 8.0, 0), V3(-7.8, 8.8, 0)]);
  add(new THREE.TubeGeometry(curve, 30, 0.38, 10), black, inner);
  add(new THREE.TorusGeometry(2.6, 0.35, 8, 24, Math.PI * 1.1).rotateZ(-Math.PI / 2 + 0.2).translate(4.4, 4.4, 0), black, inner);
}
const KETTLE_HOME = V3(B.x + 14 - 7.8, 8.8, B.z - 8), KETTLE_USE = V3(B.x + 1.5, BOWL_Y + 14, B.z + 0.5);
kettle.position.copy(KETTLE_HOME);
// the whisk (chasen): a bamboo bulb of curled tines on a handle; its origin is the tines' tip
const whisk = new THREE.Group(); scene.add(whisk);
add(lathe([[0, 0], [1.2, 0.3], [1.9, 1.5], [2.0, 2.6], [1.6, 3.6], [0.95, 4.4], [0.78, 5.0], [0.8, 10.4], [0.6, 10.7], [0, 10.75]], 40),
  toon('#e3cc98', { gloss: 0.3, body: `float a = atan(vLP.z, vLP.x);
    float tine = smoothstep(0.78, 0.95, abs(sin(a * 22.0))) * (1.0 - step(4.9, vLP.y));
    base = mix(base, base * 0.62, tine);
    base = mix(base, base * 0.7, step(7.6, vLP.y) * (1.0 - step(7.9, vLP.y)));` }), whisk);
const WHISK_HOME = V3(B.x - 13, 0, B.z + 5), WHISK_UP = V3(B.x, BOWL_Y + 14, B.z);
whisk.position.copy(WHISK_HOME);

// ---------------------------------------------------------------- the stash: hatches under the counter
// The glass, the bowl (slid off the scale first) and a whisk standing in it drop through hatches; the tools in your
// hand stay where they are. Sink groups sit at the origin, so everything inside keeps its world-space numbers.
const SINK = 22;
const bowlSink = new THREE.Group(); scene.add(bowlSink); bowlSink.add(bowlPivot);
const whiskSink = new THREE.Group(); scene.add(whiskSink); whiskSink.add(whisk);
const holeTex = canvasTex(128, 128, (x, w, h) => {
  x.clearRect(0, 0, w, h); x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 18);
  x.fillStyle = 'rgba(23,18,15,.92)'; x.fill(); x.lineWidth = 6; x.strokeStyle = 'rgba(201,206,210,.95)'; x.stroke();
});
function hatch(s) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, opacity: 0 }));
  m.position.y = 0.06; m.renderOrder = 1; m.visible = false; scene.add(m); fxList(m); return m;
}
const glassHatch = hatch(12.5), bowlHatch = hatch(14.5);
// H.a: 0 on the counter .. 1 in the stash. A drag sets it directly; otherwise it eases toward H.to
const H = { a: 0, to: 0, drag: null, cand: null, whisk: false, slide: 0 };
function applyStash(dt) {
  if (!H.drag) H.a = H.to > H.a ? Math.min(H.to, H.a + dt / 0.38) : Math.max(H.to, H.a - dt / 0.38);
  const a = H.a, down = smooth(clamp((a - 0.12) / 0.88, 0, 1)), side = smooth(clamp(a / 0.3, 0, 1));
  glassG.position.y = -SINK * smooth(a); glassG.visible = a < 0.995;
  bowlSink.position.set(0, -SINK * down, H.slide * side); bowlSink.visible = a < 0.995;
  whiskSink.position.copy(H.whisk ? bowlSink.position : V3()); whiskSink.visible = !H.whisk || a < 0.995;
  // the hatches open as things go through and shut to a faint seam behind them
  const op = smooth(clamp(a * 4, 0, 1)) * (1 - 0.72 * smooth(clamp((a - 0.9) / 0.1, 0, 1)));
  glassHatch.visible = bowlHatch.visible = op > 0.01;
  glassHatch.material.opacity = bowlHatch.material.opacity = op;
}

// ---------------------------------------------------------------- Order's scan: a cold cone of light from a drone overhead
const SCAN_R = 9, SCAN_COL = new THREE.Color('#8fdcff'), SCAN_BAD = new THREE.Color('#ff6b4a');
const scanU = { uTime: CLOCK, uCol: { value: SCAN_COL.clone() }, uAmt: { value: 0 } };
const SCAN_VS = 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const scanMat = (fs) => new THREE.ShaderMaterial({ uniforms: scanU, vertexShader: SCAN_VS, fragmentShader: `uniform vec3 uCol; uniform float uAmt, uTime; varying vec3 vL; ${fs}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const scanG = new THREE.Group(); scanG.visible = false; scene.add(scanG);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, SCAN_R, 90, 40, 1, true).translate(0, 45, 0), scanMat(`void main() {
  float h = vL.y / 90.0, a = (1.0 - h) * 0.16 * (0.7 + 0.3 * sin(vL.y * 1.3 - uTime * 14.0));
  gl_FragColor = vec4(uCol, a * uAmt); }`));
const footprint = new THREE.Mesh(new THREE.CircleGeometry(SCAN_R, 56).rotateX(-Math.PI / 2), scanMat(`void main() {
  float r = length(vL.xz) / ${SCAN_R.toFixed(1)};
  float ring = smoothstep(0.84, 0.92, r) * (1.0 - smoothstep(0.96, 1.0, r));
  float lines = step(0.55, fract(vL.z * 0.8 - uTime * 2.6)) * 0.16 * (1.0 - r);
  gl_FragColor = vec4(uCol, (ring * 0.95 + (1.0 - r * r) * 0.3 + lines) * uAmt); }`));
footprint.position.y = 0.09; beam.renderOrder = footprint.renderOrder = 2;
scanG.add(beam, footprint); fxList(beam, footprint);

// ---------------------------------------------------------------- camera views
const VIEWS = {
  glass: { t: V3(0, 10.5, 0), dir: V3(0, 0.6, 1), w: 11.5, h: 11.5 },
  milk: { t: V3(5.9, 8.5, 0), dir: V3(0, 0.62, 1), w: 13.6, h: 11 },
  milkPour: { t: V3(3.2, 10.6, 0), dir: V3(0.12, 0.3, 1), w: 8.2, h: 10 },   // a bottle in hand: low and close, the mark at eye level
  bowl: { t: V3(B.x, 4.5, B.z + 0.5), dir: V3(0, 1.35, 0.85), w: 10.5, h: 9 },
  result: { t: V3(0, 2.5, 0), dir: V3(0, 0.38, 1), w: 10, h: 15 },
};
let view = 'glass';
const camPos = V3(0, 40, 60), camT = V3(0, 9, 0), want = V3(), wantT = V3();
let orbit = 0;
function aim(dt, snap) {
  const v = VIEWS[view], tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(v.h / tf, v.w / (tf * camera.aspect)) * 1.04;
  const dir = v.dir.clone();
  if (view === 'result') { orbit += dt * 0.25; dir.set(Math.sin(orbit) * 0.7, 0.38, Math.cos(orbit) * 0.7 + 0.3); }
  wantT.copy(v.t); want.copy(v.t).addScaledVector(dir.normalize(), d);
  const k = snap ? 1 : 1 - Math.exp(-dt * 6.5);
  camPos.lerp(want, k); camT.lerp(wantT, k);
  camera.position.copy(camPos); camera.lookAt(camT);
  pipe.focus.copy(camT);
}

// ---------------------------------------------------------------- little animation helpers
const anims = [];
function anim(dur, fn, done) { const a = { t: 0, dur, fn, done }; anims.push(a); return a; }
function moveTo(o, pos, rotZ = o.rotation.z, dur = 0.32, done) {
  const p0 = o.position.clone(), r0 = o.rotation.z;
  o.userData.moving = anim(dur, (t) => { const e = smooth(t); o.position.lerpVectors(p0, pos, e); o.rotation.z = lerp(r0, rotZ, e); }, () => { o.userData.moving = null; done && done(); });
}
function runAnims(dt) {
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]; a.t = Math.min(1, a.t + dt / a.dur); a.fn(a.t);
    if (a.t >= 1) { anims.splice(i, 1); a.done && a.done(); }
  }
}

// ---------------------------------------------------------------- the drink's state
let S;
function newDrink() {
  return {
    order: { guest: pick(GUESTS), ice: pick(ICE), sweet: pick(SWEET), strength: pick(STRENGTH), milk: pickMilkOrder() },
    milkAmt: MILKS.map(() => 0), bottle: null, milkY0: null, tap: null,
    step: 0, t0: performance.now(), busy: false,
    ice: 0, spilledIce: 0, scoopCubes: [], glassCubes: [], fillT: 0, held: null, falling: 0, autoT: 0, lift: 0, trailT: 0,
    pumps: 0, syrupH: 0, press: 0, armed: true, drip: 0, ptr: null, tiltIn: 0, shakeV: 0, shakeX: 0, lastX: 0, lastT: 0,
    level: G.base, flow: 0, holding: false, spilled: false, milkPoured: false,
    grams: 0, air: [], emitT: 0,
    water: false, splashT: 1, bubT: 1, ambT: 1, foam: 0, clump: 1, whiskLast: null, whiskV: V3(), revs: [], lastDir: V3(),
    matchaLeft: 1, milkTop: null, mix: 0, dy: 0, creep: 0, lifted: false, kickT: 0, jolt: 0, pourT: 0, zoneT: 0, tilt: 0, rate: 0, dragY0: 0,
    sealed: false, cue: false, layerDone: false, fast: FAST, wrongMilk: false,
    patrol: planPatrol(), scan: null, patrolRes: null, hidT: 0, foamLost: 0,
  };
}
const iceFrac = () => Math.min(S.ice, 12) / 12;
const dispK = () => 1 + 0.45 * iceFrac();   // the ice displaces: the level rises faster over more of it

function matchaColors() {
  const c = clamp((S.grams - 2) / 2, -0.4, 1.3);
  const L = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(c, 0, 1)).multiplyScalar(c < 0 ? 1 + -c * 0.5 : 1 - Math.max(0, c - 1) * 0.4);
  liquidU.uMatcha.value.copy(L('#8fb04a', '#4a6a22'));
  liquidU.uFoamC.value.copy(L('#c4d98a', '#98b25a'));
  bowlU.uDark.value.copy(L('#5d7a31', '#3c5320')); bowlU.uBright.value.copy(L('#a8c562', '#7a9a3a')); bowlU.uFoamC.value.copy(L('#b2cf6c', '#8fac48'));
}
function floatIce() {   // ice floats: once the drink is over the pile, the pile rides up and the top cubes break the surface
  const cubes = S.glassCubes.filter((c) => c.userData.landed);
  if (!cubes.length) return;
  const top = Math.max(...cubes.map((c) => c.userData.restY));
  const lift = Math.max(0, S.level + GLASS_Y - 0.7 - top);
  for (const c of cubes) c.position.y = c.userData.restY + lift;
}
function syncLiquid() {
  floatIce();
  shapeLiquid(S.level);
  liquidU.uTop.value = S.level; liquidU.uSyrupTop.value = G.base + S.syrupH;
  const mt = S.milkAmt.reduce((a, b) => a + b, 0);
  if (mt > 0) { liquidU.uMilk.value.setRGB(0, 0, 0); S.milkAmt.forEach((a, i) => liquidU.uMilk.value.add(tmpC.set(MILKS[i].c).multiplyScalar(a / mt))); }
  else liquidU.uMilk.value.set(MILKS[S.order.milk[0].i].c);
  liquidU.uMilkTop.value = S.milkTop ?? 99; liquidU.uHasMatcha.value = S.milkTop == null ? 0 : 1;
  liquidU.uMix.value = S.mix; liquidU.uFoam.value = S.foam * 0.9;
}

// ---------------------------------------------------------------- the steps
const STEPS = [
  { id: 'ice', label: '冰塊', chip: 'ice', view: 'glass', hint: () => S.order.ice.n ? `從冰桶抓一顆冰，對準杯口放開 · 要 ${S.order.ice.n} 顆` : '這杯去冰 · 直接往左滑', next: '冰塊好了' },
  { id: 'syrup', label: '甜度', chip: 'sweet', view: 'glass', hint: () => S.order.sweet.n ? `往下拉幫浦，拉到底算一下 · 要 ${S.order.sweet.n} 下` : '這杯無糖 · 直接往左滑', next: '甜度好了' },
  { id: 'milk', label: '牛奶', chip: 'milk', view: 'milk', hint: () => { const m = S.order.milk, w = (x) => MILKS[x.i].word; return m.length === 1 ? `點「${w(m[0])}」拿起來，再往上拖倒，拖越高倒越快 · 倒到標誌上緣` : `先拿「${w(m[0])}」倒到虛線，再換「${w(m[1])}」倒到標誌上緣`; }, next: '牛奶好了' },
  { id: 'sift', label: '抹茶粉', chip: 'matcha', view: 'bowl', hint: () => `按住篩子左右甩，甩越快粉越多 · 要 ${S.order.strength.g} g`, next: '粉量好了' },
  { id: 'whisk', label: '刷茶', chip: 'matcha', view: 'bowl', hint: '在碗裡快速來回刷（畫 M 字）· 刷到 100%', next: '刷好了' },
  { id: 'layer', label: '分層', chip: null, view: 'glass', hint: '往上拖把碗拿起來 · 右邊的圓點就是碗，它會一直往上飄，往下拉把它壓在綠色區', next: null },
  { id: 'seal', label: '封杯', chip: null, view: 'glass', hint: '把蓋子往下拖，蓋上杯子', next: null },
];
const cur = () => STEPS[S.step];
const hintOf = (st) => (typeof st.hint === 'function' ? st.hint() : st.hint);

const ST = {
  ice: {
    // pick cubes straight out of the bucket and drop them into the glass, one at a time
    enter() { scoop.visible = false; if (!S.order.ice.n) toast('這杯去冰'); },
    down(e) {
      if (S.held || !nearOnScreen(e, BUCKET_TOP, 7.5)) return;
      const c = iceCube(); scene.add(c);
      c.position.copy(BUCKET_TOP).add(V3(rand(-1.5, 1.5), 0.3, rand(-1.5, 1.5)));
      S.held = c; S.ptr = e; S.holding = true; Sound.ping(rand(2400, 3200), 0.06, 0.14);
    },
    move(e) { S.ptr = e; },
    up(e) {
      S.holding = false; iceAim.visible = false; const c = S.held; if (!c) return; S.held = null;
      // where you're pointing at the rim's height decides it: the opening (a little generous), the rim (bounces off),
      // the bucket, or the counter
      const a = onPlane(S.ptr || e, GLASS_TOP.y), d = Math.hypot(a.x, a.z);
      if (d < ICE_OK) { dropCube(c, 0); return; }
      if (Math.hypot(c.position.x - BUCKET_TOP.x, c.position.z - BUCKET_TOP.z) < 4.8) {
        const p0 = c.position.clone();   // back into the bucket: no harm done
        anim(0.3, (t) => { c.position.lerpVectors(p0, BUCKET_TOP, smooth(t)); }, () => { c.removeFromParent(); Sound.ping(1800, 0.06, 0.1); });
        return;
      }
      dropToCounter(c, d < ICE_RIM);
    },
    update(dt) {
      if (!S.held || !S.ptr) return;
      const p = onPlane(S.ptr, 18); p.x = clamp(p.x, -20, 12); p.z = clamp(p.z, -12, 8);
      S.held.position.lerp(p, 1 - Math.exp(-dt * 22));
      S.held.rotation.x += dt * 1.4; S.held.rotation.z += dt * 0.9;
      // the aim ring: on the rim where it will drop, green over the opening, red over the rim or the counter
      const a = onPlane(S.ptr, GLASS_TOP.y), d = Math.hypot(a.x, a.z);
      iceAim.visible = d < 14; iceAim.position.set(a.x, GLASS_TOP.y + 0.05, a.z);
      iceAim.material.color.set(d < ICE_OK ? PAL.deep : '#e0664f');
    },
    done: () => !S.held && S.falling === 0 && S.ice >= S.order.ice.n,
    ready: () => !S.held,
    leave() { iceAim.visible = false; },
  },
  syrup: {
    // pull the pump head down: all the way down is one shot; let it come back up for the next
    enter() { moveTo(pump, PUMP_USE, 0, 0.3); if (!S.order.sweet.n) toast('這杯無糖'); },
    down(e) { if (!pump.userData.moving) { S.holding = true; S.dragY0 = e.clientY; } },
    move(e) { if (S.holding) S.press = clamp((e.clientY - S.dragY0) / 70, 0, 1); },
    up() { S.holding = false; },
    update(dt) {
      if (!S.holding) S.press = Math.max(0, S.press - dt * 7);   // the spring
      pumpHead.position.y = -1.15 * S.press;
      if (S.press >= 0.98 && S.armed) { S.armed = false; S.pumps++; S.drip = 0.4; Sound.burst(0.05, 900, 2, 0.3); }
      if (S.press < 0.35 && !S.armed) { S.armed = true; Sound.burst(0.05, 600, 1.5, 0.12); }
      const tip = V3(PUMP_USE.x - 5.0, 14.1 + pumpHead.position.y, PUMP_USE.z);
      if (S.drip > 0) { const a = Math.min(S.drip, dt) / 0.4 * 0.24; S.drip -= dt; S.syrupH += a; S.level += a; syrupStream.set(tip, inGlassTop(), 0.16); }
      else syrupStream.set(tip, 0, 0);
    },
    done: () => !S.holding && !(S.drip > 0) && S.pumps >= S.order.sweet.n,
    ready: () => !S.holding && !(S.drip > 0),
    leave() { syrupStream.set(V3(), 0, 0); moveTo(pump, PUMP_HOME, 0, 0.35); },
  },
  milk: {
    // three bottles come out. Tap one to take it in your hand (tap another to swap, tap it again to put it back), then
    // drag up anywhere to pour: the higher you drag, the further it tips. A blend is two bottles, one after the other
    enter() {
      BOTTLES.forEach((b) => { b.sh.visible = false; moveTo(b.g, b.ready, 0, 0.3 + b.i * 0.07); });
      S.bottle = null; S.flow = 0;
      if (S.milkY0 == null) S.milkY0 = S.level;   // where the milk starts: the blend's split is measured from here
      const m = S.order.milk;
      showSplit(m.length > 1 ? S.milkY0 + m[0].p * (G.mark - S.milkY0) : null);
    },
    down(e) {
      if (BOTTLES.some((b) => b.g.userData.moving)) return;
      let hit = null, best = 1e9;
      for (const b of BOTTLES) {
        const at = b.i === S.bottle ? b.g.position : b.ready;   // the one in hand is up off the counter
        for (const dy of [-8, -5, -2]) {
          const g = screenGap(e, V3(at.x, at.y + dy, at.z), 2.6);
          if (g.d < g.r && g.d / g.r < best) { best = g.d / g.r; hit = b; }
        }
      }
      if (hit && hit.i !== S.bottle) {   // take this one (putting the other back)
        if (S.flow > 0.05) return;
        if (S.bottle != null) moveTo(BOTTLES[S.bottle].g, BOTTLES[S.bottle].ready, 0, 0.26);
        S.bottle = hit.i; S.flow = 0; moveTo(hit.g, MILK_HAND, 0, 0.28); view = 'milkPour';
        Sound.ping(900, 0.05, 0.1);
        hint(`拿著「${MILKS[hit.i].word}」· 往上拖倒，拖越高倒越快 · ${S.order.milk.length > 1 ? '倒到虛線再點瓶子放回換瓶' : '倒到標誌上緣'}`);
        return;
      }
      if (S.bottle == null) return;
      S.holding = true; S.dragY0 = e.clientY; S.tiltIn = 0;
      S.tap = hit ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;   // a tap on the one in hand puts it down
    },
    move(e) { if (S.holding) S.tiltIn = clamp((S.dragY0 - e.clientY) / 160, 0, 1); },
    up(e) {
      S.holding = false;
      const t = S.tap; S.tap = null;
      if (t && S.bottle != null && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 8 && performance.now() - t.t < 350) {
        const b = BOTTLES[S.bottle]; S.bottle = null; S.flow = 0; b.stream.set(V3(), 0, 0); pourSnd.set(0);
        moveTo(b.g, b.ready, 0, 0.26); Sound.ping(700, 0.05, 0.08); hint(hintOf(cur())); view = 'milk';
      }
    },
    update(dt) {
      const b = BOTTLES[S.bottle];
      if (!b || b.g.userData.moving) return;
      const target = S.holding ? S.tiltIn : 0;
      S.flow = target > S.flow ? Math.min(target, S.flow + dt / 0.18) : Math.max(target, S.flow - dt / 0.35);
      const lift = smooth(Math.min(1, S.flow * 2.4));   // over the glass first, then it tips
      b.g.position.lerpVectors(MILK_HAND, MILK_POUR, lift); b.g.position.y += Math.sin(Math.PI * lift) * 1.2;
      b.g.rotation.z = lerp(0, 2.05, smooth(clamp((S.flow - 0.12) / 0.88, 0, 1)));
      const f = clamp((S.flow - 0.42) / 0.58, 0, 1);
      if (f > 0) {
        S.milkPoured = true;
        const add = f * 3.1 * dispK() * dt;
        S.level += add; S.milkAmt[b.i] += add;
        if (S.level > G.max) { S.level = G.max; if (!S.spilled) { S.spilled = true; toast('溢出來了！'); } }
        if (!S.order.milk.some((x) => x.i === b.i) && !S.wrongMilk) { S.wrongMilk = true; toast(`拿錯了，這杯要${milkName(S.order.milk)}`); }
      }
      b.stream.set(b.g.position.clone().add(V3(-0.3, -0.2, 0)), inGlassTop(), f > 0 ? 0.12 + f * 0.4 : 0);
      pourSnd.set(f * 0.22);
    },
    done: () => S.milkPoured && !S.holding && S.flow === 0,
    ready: () => S.flow < 0.4,
    leave() {
      pourSnd.set(0); S.flow = 0; S.holding = false; S.bottle = null; S.tap = null; showSplit(null);
      BOTTLES.forEach((b) => { b.stream.set(V3(), 0, 0); moveTo(b.g, b.home, 0, 0.35 + b.i * 0.05, () => { b.sh.visible = true; }); });
    },
  },
  sift: {
    // swipe side to side: the sifter follows, and the faster it shakes the more powder falls
    enter() { $('#lcd').hidden = false; if (matchaPoured()) { hint('抹茶已經倒進杯子了，這步不能改'); return; } moveTo(sifter, SIFT_USE, 0, 0.35); },
    down(e) {
      if (matchaPoured()) return;
      if (!nearOnScreen(e, SIFT_USE, 6.5)) return;   // start on the sifter: a swipe from elsewhere changes step
      S.holding = true; S.lastX = e.clientX; S.lastT = performance.now();
    },
    move(e) {
      if (!S.holding) return;
      const now = performance.now(), dx = e.clientX - S.lastX, dtm = Math.max(8, now - S.lastT);
      S.shakeV = lerp(S.shakeV, (Math.abs(dx) / dtm) * 1000, 0.35);
      S.shakeX = clamp(S.shakeX + dx * 0.035, -1.8, 1.8);
      S.lastX = e.clientX; S.lastT = now;
    },
    up() { S.holding = false; },
    update(dt, now) {
      if (matchaPoured()) return;
      S.shakeV *= Math.exp(-dt * 5);
      if (!S.holding) S.shakeX *= Math.exp(-dt * 8);
      if (!sifter.userData.moving) sifter.position.x = SIFT_USE.x + S.shakeX;
      const rate = S.holding && !sifter.userData.moving ? clamp((S.shakeV - 60) / 900, 0, 1) : 0;
      if (rate > 0) {
        S.air.push({ g: dt * 1.7 * rate * (0.75 + 0.5 * Math.random()), at: now + 380 });   // never quite even
        S.emitT -= dt * rate;
        while (S.emitT <= 0) { S.emitT += 1 / 90; spawnPowder(); }
      }
      powderSnd.set(rate * 0.12);
      while (S.air.length && S.air[0].at <= now) { const g = S.air.shift().g; S.grams += g; if (S.water) S.clump = Math.min(1, S.clump + g * 0.8); }   // into tea already whisked: lumps again
      mound.visible = S.grams > 0.02 && !S.water;
      const s = Math.cbrt(S.grams / 3); mound.scale.set(1.5 * s, 0.9 * s, 1.5 * s);
    },
    done: () => !S.holding && S.air.length === 0 && S.grams >= S.order.strength.g - 0.15,
    ready: () => !S.holding && S.air.length === 0,
    leave() { powderSnd.set(0); if (sifter.position.distanceTo(SIFT_HOME) > 0.1) moveTo(sifter, SIFT_HOME, 0, 0.35); setTimeout(() => { $('#lcd').hidden = true; }, 700); },
  },
  whisk: {
    enter() {
      if (matchaPoured()) { hint('抹茶已經倒進杯子了，這步不能改'); return; }
      if (S.water) {   // back again: the water's in, just pick up the whisk
        S.busy = true;
        moveTo(whisk, WHISK_UP, 0, 0.25, () => moveTo(whisk, V3(B.x, BOWL_Y + BOWL_LIQ - 0.4, B.z), 0, 0.2, () => { S.busy = false; $('#meter').hidden = false; }));
        return;
      }
      S.busy = true; hint('注入熱水……');
      moveTo(kettle, KETTLE_USE, 0.15, 0.35, () => {
        let rise = 0;
        Sound.burst(0.5, 1400, 0.8, 0.12);
        anim(0.9, (t) => {
          kettle.rotation.z = lerp(0.15, 0.62, smooth(Math.min(1, t * 3))) - (t > 0.8 ? (t - 0.8) * 2.4 : 0);
          const on = t > 0.15 && t < 0.85;
          waterStream.set(kettle.position, BOWL_Y + 1.2 + rise + B.y, on ? 0.14 : 0);
          pourSnd.set(on ? 0.12 : 0);
          if (on) {
            rise = clamp((t - 0.15) / 0.7, 0, 1) * (BOWL_LIQ - 1.0);
            bowlLiquid.visible = true; bowlLiquid.position.y = 1.0 + rise;
            bowlLiquid.scale.setScalar(clamp(0.45 + rise / (BOWL_LIQ - 1.0) * 0.55, 0, 1));
            mound.scale.multiplyScalar(0.985);
            if (Math.random() < 0.6) spawnBubble(B.x + 1.5, B.z + 0.5, 2.2, 0);
          }
        }, () => {
          waterStream.set(V3(), 0, 0); pourSnd.set(0); mound.visible = false; S.water = true;
          moveTo(kettle, KETTLE_HOME, 0, 0.5);
          moveTo(whisk, WHISK_UP, 0, 0.25, () => moveTo(whisk, V3(B.x, BOWL_Y + BOWL_LIQ - 0.4, B.z), 0, 0.2, () => {
            S.busy = false; hint(hintOf(cur())); $('#meter').hidden = false; showNext();
          }));
        });
      });
    },
    down(e) { if (matchaPoured() || !S.water || !nearOnScreen(e, V3(B.x, BOWL_Y + BOWL_LIQ, B.z), 6.8)) return; S.holding = true; S.whiskLast = null; whiskTo(e); },
    move(e) { if (S.holding) whiskTo(e); },
    up() { S.holding = false; },
    update(dt, now) {
      if (matchaPoured()) return;
      // foam comes from fast strokes that turn back on themselves (an M), not from slow stirring
      const v = S.whiskV, sp = v.length();
      S.revs = S.revs.filter((t) => now - t < 1000);
      const zig = clamp(S.revs.length / 5, 0, 1);
      if (S.holding) {
        S.foam = Math.min(1, S.foam + dt * clamp((sp - 6) / 32, 0, 1.1) * (0.25 + 0.75 * zig) * 0.45);
        S.clump = Math.max(0, S.clump - dt * sp * 0.012);
      }
      v.multiplyScalar(Math.exp(-dt * 8));
      whisk.rotation.z = clamp(-v.x * 0.006, -0.35, 0.35); whisk.rotation.x = clamp(v.z * 0.006, -0.35, 0.35);
      S.trailT -= dt;
      const tr = bowlU.uTrail.value;
      tr.forEach((t) => { t.z *= Math.exp(-dt * 2.6); });
      if (S.holding && S.trailT <= 0) { S.trailT = 0.03; const t = tr.shift(); t.set(whisk.position.x - B.x, whisk.position.z - B.z, clamp(sp / 35, 0, 1), 0); tr.push(t); }
      bowlU.uFoam.value = S.foam; bowlU.uClump.value = S.clump;
      if (!S.busy) bowlLiquid.scale.y = 1 + S.foam * 1.4;
      // fast strokes flick drops up and leave bubbles in the tines' path; the foam keeps breathing on its own
      if (S.holding && S.water && !S.busy) {
        S.splashT -= dt * clamp((sp - 12) / 30, 0, 1) * 75 * (1 - 0.6 * S.foam);
        while (S.splashT <= 0) { S.splashT += 1; spawnDrop(whisk.position, v, S.foam); }
        S.bubT -= dt * clamp((sp - 5) / 22, 0, 1) * lerp(12, 55, S.foam);
        while (S.bubT <= 0) { S.bubT += 1; spawnBubble(whisk.position.x, whisk.position.z, 1.4, S.foam); }
      }
      if (S.water && !S.busy && H.a < 0.01) { S.ambT -= dt * (2 + S.foam * 8); while (S.ambT <= 0) { S.ambT += 1; spawnBubble(B.x, B.z, 4.6, S.foam); } }
      // the tea sloshes a little against the strokes
      bowlLiquid.rotation.z = lerp(bowlLiquid.rotation.z, clamp(v.x * 0.0022, -0.05, 0.05), 1 - Math.exp(-dt * 6));
      bowlLiquid.rotation.x = lerp(bowlLiquid.rotation.x, clamp(-v.z * 0.0022, -0.05, 0.05), 1 - Math.exp(-dt * 6));
      whiskSnd.set(S.holding ? clamp((sp - 4) / 40, 0, 1) * 0.16 : 0);
      $('#meter .fill').style.width = `${Math.round(S.foam * 100)}%`; $('#meter-v').textContent = `${Math.round(S.foam * 100)}%`;
    },
    done: () => !S.busy && (S.foam >= 1 || matchaPoured()),
    ready: () => !S.busy,
    leave() { whiskSnd.set(0); bowlLiquid.rotation.set(0, 0, 0); $('#meter').hidden = true; if (whisk.position.distanceTo(WHISK_HOME) > 0.1) moveTo(whisk, WHISK_UP, 0, 0.35, () => moveTo(whisk, WHISK_HOME, 0, 0.45)); },
  },
  layer: {
    // lift the bowl (drag up), then hold the pour like recoil: a full bowl is front-heavy and keeps tipping forward,
    // with a lurch now and then, so the finger has to keep pulling down to hold the flow in the green
    enter() {
      if (S.matchaLeft <= 0.002) { hint('倒好了 · 往左滑封杯'); return; }
      if (!S.water) toast('抹茶還沒刷');
      // the milk underneath sets how gentle the pour must be (a blend sits in between); the lightest one in it is named
      const mt = S.milkAmt.reduce((a, b) => a + b, 0);
      S.fast = mt ? S.milkAmt.reduce((a, v, i) => a + MILKS[i].fast * v / mt, 0) : MILKS[S.order.milk[0].i].fast;
      const light = MILKS.map((m, i) => i).filter((i) => (mt ? S.milkAmt[i] / mt : S.order.milk[0].i === i ? 1 : 0) > 0.15).sort((a, b) => MILKS[a].fast - MILKS[b].fast)[0] ?? 0;
      // the slider: 0-30% is lifting the bowl, then the tip runs 0-1 over the rest; the green is the gentle tip
      $('#pour .zone').style.bottom = `${(30 + 70 * 0.03).toFixed(1)}%`; $('#pour .zone').style.height = `${(70 * (S.fast - 0.03)).toFixed(1)}%`;
      $('#pour .tip').innerHTML = S.fast < 0.29 ? `${MILKS[light].word}較輕<br>綠區窄` : '往下拉<br>壓住流速';
      S.busy = true; if (S.matchaLeft >= 0.999) S.milkTop = S.level; syncLiquid();
      bowlPivot.rotation.z = 0;
      moveTo(bowlPivot, LAYER_REST, 0, 0.45, () => { S.busy = false; $('#pour').hidden = false; });
    },
    down(e) { if (!S.busy && S.water && S.matchaLeft > 0.002) { S.holding = true; S.dragY0 = e.clientY; S.dy = 0; S.creep = 0; S.lifted = false; S.kickT = 0.5; } },
    move(e) { if (S.holding) S.dy = S.dragY0 - e.clientY; },
    up() { S.holding = false; S.lifted = false; },
    update(dt) {
      if (S.busy || S.layerDone) return;
      const LIFT_PX = 70, TIP_PX = 150;
      let lift = 0, tipIn = 0;
      if (S.holding) {
        if (!S.lifted) { lift = clamp(S.dy / LIFT_PX, 0, 1); if (lift >= 1) S.lifted = true; }
        if (S.lifted) {
          lift = 1;
          // the drift: steady, stronger as the bowl empties (it has to tip further), plus lurches
          S.creep += dt * (15 + 20 * (1 - S.matchaLeft));
          S.kickT -= dt;
          if (S.kickT <= 0) {
            S.kickT = rand(0.55, 1.0); const k = rand(9, 17);
            S.creep += k; S.jolt = 1;
            Sound.burst(0.1, 420, 1.6, 0.22); buzz(12, k > 13 ? 'HEAVY' : 'MEDIUM');
            $('#pour .track').classList.remove('kick'); void $('#pour .track').offsetWidth; $('#pour .track').classList.add('kick');
          }
          // pulled down past the start the bowl stays up; it just stops tipping
          tipIn = clamp((S.dy - LIFT_PX + S.creep) / TIP_PX, 0, 1);
        }
      }
      S.lift = lerp(S.lift, S.holding ? lift * 0.3 + tipIn * 0.7 : 0, 1 - Math.exp(-dt * 12));
      S.jolt = Math.max(0, (S.jolt || 0) - dt * 5);
      const up = smooth(Math.min(1, S.lift / 0.3)), tip = clamp((S.lift - 0.3) / 0.7, 0, 1);
      bowlPivot.position.lerpVectors(LAYER_REST, LAYER_POUR, up);
      bowlPivot.rotation.z = up * 0.3 + tip * (0.8 + (1 - S.matchaLeft) * 0.5) + S.jolt * 0.07 * Math.sin(S.jolt * 30);
      const flow = up > 0.97 ? tip : 0;
      if (flow > 0) {
        const TOTAL = 4.1 * dispK();
        const add = Math.min(flow * 3.6 * dispK() * dt, S.matchaLeft * TOTAL);
        S.matchaLeft -= add / TOTAL; S.level += add;
        if (S.level > G.max) { S.level = G.max; if (!S.spilled) { S.spilled = true; toast('溢出來了！'); } }
        // a fast pour punches through and clouds the milk; the ice breaks the fall
        S.mix = Math.min(1, S.mix + dt * (Math.max(0, flow - S.fast) * 2.2 * (1 - 0.55 * iceFrac()) + flow * 0.02));
        S.pourT += dt; if (flow > 0.03 && flow <= S.fast) S.zoneT += dt;
        bowlLiquid.scale.setScalar(Math.max(0.2, Math.sqrt(S.matchaLeft)));
        bowlLiquid.position.y = 1.0 + (BOWL_LIQ - 1.0) * S.matchaLeft;
      }
      // the knob is the bowl: the bottom stretch is lifting it, above that is the tip; keep it in the green
      const knob = $('#pour .knob'), kz = S.holding || S.lift > 0.02 ? S.lift : 0;
      knob.style.bottom = `${(kz * 100).toFixed(1)}%`;
      knob.className = `knob${!S.holding ? '' : up < 0.97 ? ' lift' : flow > S.fast ? ' fast' : flow > 0.03 ? ' ok' : ''}`;
      matchaStream.set(bowlPivot.position.clone().add(V3(-0.2, -0.3, 0)), inGlassTop(), flow > 0 ? 0.18 + flow * 0.32 : 0);
      pourSnd.set(flow * 0.18);
      if (S.matchaLeft <= 0.002) {
        S.busy = true; S.layerDone = true; S.holding = false; pourSnd.set(0); matchaStream.set(V3(), 0, 0);
        bowlLiquid.visible = false;
        moveTo(bowlPivot, BOWL_HOME, 0, 0.6, () => { S.busy = false; });
        $('#pour').hidden = true; hint('倒好了 · 往左滑封杯');
      }
    },
    done: () => !S.busy && S.matchaLeft <= 0.002,
    gate: () => (S.matchaLeft > 0.002 ? '抹茶還沒倒完' : null),
    ready: () => !S.holding,
    leave() {
      $('#pour').hidden = true; pourSnd.set(0); matchaStream.set(V3(), 0, 0); S.lift = 0;
      if (bowlPivot.position.distanceTo(BOWL_HOME) > 0.1) moveTo(bowlPivot, BOWL_HOME, 0, 0.45);
    },
  },
  seal: {
    // drag the lid down onto the glass; let go early and it floats back up
    enter() { lid.visible = true; lid.position.y = 21; straw.visible = false; S.press = 0; },
    down(e) { if (!S.sealed) { S.holding = true; S.dragY0 = e.clientY; } },
    move(e) { if (S.holding && !S.sealed) S.press = clamp((e.clientY - S.dragY0) / 90, 0, 1); },
    up() { S.holding = false; },
    update(dt) {
      if (S.sealed) return;
      if (!S.holding) S.press = Math.max(0, S.press - dt * 4);
      lid.position.y = lerp(21, G.rim + 0.05, smooth(S.press));
      if (S.press >= 1) {
        S.sealed = true; S.holding = false;
        Sound.burst(0.06, 1800, 2, 0.3);
        straw.visible = true;
        anim(0.32, (t) => { straw.position.y = lerp(26, 2.2, t * t); }, () => { Sound.ping(900, 0.08, 0.12); setTimeout(finish, 350); });
      }
    },
    ready: () => !S.sealed,
    leave() { if (!S.sealed) lid.visible = false; },
  },
};
const matchaPoured = () => S.matchaLeft < 0.999;
const inGlassTop = () => S.level + GLASS_Y;

function dropCube(c, i) {
  S.falling++;
  const from = V3(); c.getWorldPosition(from); scene.attach(c);
  let to, inside = S.ice < SLOTS.length;
  if (inside) { to = SLOTS[S.ice].clone(); to.y += GLASS_Y; c.userData.restY = to.y; S.ice++; S.glassCubes.push(c); }
  else { const a = rand(0, Math.PI * 2); to = V3(Math.cos(a) * rand(6, 8), 1.05, Math.sin(a) * rand(5, 7)); S.spilledIce++; if (S.spilledIce === 1) toast('冰塊滿出來了'); }
  const r0 = c.rotation.clone(), spin = V3(rand(-3, 3), rand(-3, 3), rand(-3, 3));
  setTimeout(() => anim(0.34, (t) => {
    c.position.set(lerp(from.x, to.x, smooth(t)), lerp(from.y, to.y, t * t), lerp(from.z, to.z, smooth(t)));
    c.rotation.set(r0.x + spin.x * t, r0.y + spin.y * t, r0.z + spin.z * t);
  }, () => { S.falling--; c.userData.landed = true; if (inside) glassG.attach(c); Sound.ping(inside ? rand(1500, 2200) - S.ice * 40 : 1200, 0.1, 0.2); }), i * 70);
}
// a missed cube: straight down onto the counter, or off the rim and out; it stays there, wasted
function dropToCounter(c, rim) {
  S.falling++; S.spilledIce++;
  if (S.spilledIce === 1) toast('冰塊掉到桌上了');
  const from = c.position.clone(), out = V3(from.x, 0, from.z);
  if (out.lengthSq() < 0.01) out.set(1, 0, 0);
  let mid = null, to;
  if (rim) {   // clips the rim, kicks outward
    mid = V3(from.x, GLASS_Y + G.rim + 0.8, from.z);
    to = out.clone().setLength(G.r1 + rand(3, 6)); to.y = 1.05;
  } else to = V3(from.x + rand(-0.6, 0.6), 1.05, from.z + rand(-0.6, 0.6));
  const r0 = c.rotation.clone(), r1 = V3(Math.round(r0.x / (Math.PI / 2)) * Math.PI / 2, r0.y + rand(-2, 2), Math.round(r0.z / (Math.PI / 2)) * Math.PI / 2);
  const land = () => {
    Sound.burst(0.07, 650, 1.4, 0.28); Sound.ping(1150, 0.07, 0.12);
    const hop = to.clone().add(V3(rand(-0.8, 0.8), 0, rand(-0.8, 0.8)));   // a little bounce and skid
    anim(0.22, (t) => { c.position.lerpVectors(to, hop, t); c.position.y = 1.05 + Math.sin(Math.PI * t) * 0.9; c.rotation.y += 0.05; },
      () => { S.falling--; c.userData.landed = true; });
  };
  const fall = (a, b, dur, done) => anim(dur, (t) => {
    c.position.set(lerp(a.x, b.x, t), lerp(a.y, b.y, t * t), lerp(a.z, b.z, t));
    c.rotation.set(lerp(r0.x, r1.x, t), lerp(r0.y, r1.y, t), lerp(r0.z, r1.z, t));
  }, done);
  if (mid) fall(from, mid, 0.14, () => { Sound.ping(2600, 0.05, 0.12); fall(mid, to, 0.36, land); });
  else fall(from, to, 0.4, land);
}
function spawnPowder() {
  const p = powP.find((x) => !x.live); if (!p) return;
  const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 2.2;
  p.p.set(sifter.position.x + Math.cos(a) * r, sifter.position.y - 2.3, sifter.position.z + Math.sin(a) * r);
  p.v.set(rand(-0.6, 0.6), rand(-6, -3), rand(-0.6, 0.6)); p.live = true;
}
function updatePowder(dt) {
  const arr = powGeo.attributes.position.array, floor = BOWL_Y + 1.1;
  powP.forEach((p, i) => {
    if (p.live) { p.v.y -= 30 * dt; p.p.addScaledVector(p.v, dt); if (p.p.y < floor) { p.live = false; p.p.y = -999; } }
    arr[i * 3] = p.p.x; arr[i * 3 + 1] = p.p.y; arr[i * 3 + 2] = p.p.z;
  });
  powGeo.attributes.position.needsUpdate = true;
}
// the whisk follows the finger over the bowl's surface
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function onPlane(e, y) {
  const r = gl.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const t = (y - ray.ray.origin.y) / ray.ray.direction.y;
  return ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
}
function whiskTo(e) {
  if (!S.water || S.busy) return;
  const now = performance.now();
  const p = onPlane(e, BOWL_Y + BOWL_LIQ); p.sub(B); p.y = 0;
  if (p.length() > 4.1) p.setLength(4.1);
  p.add(B); p.y = BOWL_Y + BOWL_LIQ - 0.4;
  if (S.whiskLast) {
    const dt = Math.max(0.008, (now - S.whiskLast.t) / 1000);
    const v = p.clone().sub(S.whiskLast.p).divideScalar(dt);
    S.whiskV.lerp(v, 0.5);
    const sp = v.length();
    if (sp > 8) {
      const d = v.clone().normalize();
      if (S.lastDir.lengthSq() > 0 && d.dot(S.lastDir) < -0.2) { S.revs.push(now); Sound.burst(0.07, 2600 + rand(-300, 300), 1, 0.12); }
      S.lastDir.copy(d);
    }
  }
  S.whiskLast = { p: p.clone(), t: now };
  whisk.position.copy(p);
}

// ---------------------------------------------------------------- the patrol (CORE_DIRECTION.md 四之二 藏碗)
// At most one sweep a drink, about every 3-4 drinks while suspicion is mid or higher. The first drink never has one
// (learn the stations), the second always does (see it once). Suspicion lives across drinks: a catch adds, time takes.
const SWEEP = q.get('sweep');
const PATROL_W = [1, 1, 1.5, 1, 2.5, 2.5];   // which step it lands on: ice, syrup, milk, sift, whisk, layer (never the seal)
function planPatrol() {
  if (SWEEP === '0') return null;
  let go;
  if (SWEEP === '1') go = true;
  else if (stats.n === 0) go = false;
  else if (!stats.sweeps) go = true;
  else if (stats.sus < 30 || stats.since < 2) go = false;
  else go = stats.since >= 4 || Math.random() < 0.3 + (stats.sus - 40) / 150;
  if (!go) return null;
  let r = Math.random() * PATROL_W.reduce((a, b) => a + b, 0);
  return { step: PATROL_W.findIndex((w) => (r -= w) < 0), wait: rand(2.5, 6), t: 0, fired: false };
}
// what the light would find: anything hand-made under way (a glass with something in it, a bowl with matcha in it)
function spots() {
  const out = [];
  if (S.ice > 0 || S.pumps > 0 || S.level > G.base + 0.05) out.push({ k: '杯子', x: 0, z: 0, r: 5.6 });
  if ((S.grams > 0.05 || S.water) && S.matchaLeft > 0.002) {
    const c = bowlPivot.position.clone().sub(BOWL_LIP).add(bowlSink.position);
    out.push({ k: '茶碗', x: c.x, z: c.z, r: 6.5 });
  }
  return out;
}
const SCAN_WARN = 3, scanAt = V3();
const scanActive = () => !!(S && S.scan && !S.scan.clear);
function startScan() {
  S.scan = { t: 0, x: -75, z: 1, clear: false, caught: false, hid: false };
  stats.sweeps = (stats.sweeps || 0) + 1;
  scanG.visible = true; scanU.uCol.value.copy(SCAN_COL); scanU.uAmt.value = 0;
  $('#scan').hidden = false; $('#scan').className = 'ui';
  const tape = $('#tape'); tape.hidden = false; tape.classList.remove('on'); void tape.offsetWidth; tape.classList.add('on');
  Sound.ping(1760, 0.12, 0.16); setTimeout(() => Sound.ping(1320, 0.18, 0.16), 150); buzz(25, 'HEAVY');
}
function caughtBy(s) {
  const sc = S.scan; sc.caught = true;
  stats.caught = (stats.caught || 0) + 1; stats.sus = Math.min(100, stats.sus + 15); setSus();
  scanU.uCol.value.copy(SCAN_BAD); $('#scan').classList.add('bad');
  Sound.burst(0.5, 320, 0.8, 0.4); Sound.ping(220, 0.4, 0.2); buzz(60, 'HEAVY');
  toast(`被掃到了：${s.k}`);
}
function endScan() {
  const sc = S.scan; if (!sc) return;
  S.patrolRes = { caught: sc.caught, hid: sc.hid, hidT: S.hidT, foamLost: S.foamLost };
  if (!sc.caught) stats.dodged = (stats.dodged || 0) + 1;
  S.scan = null; scanG.visible = false; droneSnd.set(0);
  $('#scan').hidden = true; $('#scanglow').style.opacity = 0; $('#ghost-v').className = 'ui';
  hint(hintOf(cur()));
}
const crt = { k: '' };
function runScan(dt) {
  const sc = S.scan; sc.t += dt;
  // creeps in during the warning (just off the left of the glass when it ends), then sweeps briskly to the right
  sc.x = sc.t < SCAN_WARN ? -75 + 20 * sc.t : -15 + 34 * (sc.t - SCAN_WARN);
  sc.z = 1 + Math.sin(sc.t * 1.3) * 1.5;
  scanG.position.set(sc.x, 0, sc.z);
  scanU.uAmt.value = clamp(sc.t / 0.6, 0, 1) * clamp((125 - sc.x) / 20, 0, 1);
  const on = spots();
  if (H.a >= 0.9) sc.hid = true;
  if (!sc.caught && !sc.clear) for (const s of on) {
    if (Math.hypot(sc.x - s.x, sc.z - s.z) < SCAN_R + s.r * 0.6 && H.a < 0.9) { caughtBy(s); break; }
  }
  const lastX = on.length ? Math.max(...on.map((s) => s.x + s.r)) + SCAN_R : -99;
  if (!sc.clear && sc.t > SCAN_WARN && sc.x > lastX) { sc.clear = true; if (!sc.caught) { $('#scan').classList.add('ok'); Sound.ping(2200, 0.1, 0.12); } }
  // the rotors: loudest when it's over what you're looking at
  droneSnd.set(scanU.uAmt.value * (0.05 + 0.15 * clamp(1 - Math.abs(sc.x - VIEWS[view].t.x) / 70, 0, 1)));
  // while it's off screen, the light shows at the edge it's coming from (or leaving by)
  scanAt.set(sc.x, 2, sc.z).project(camera);
  const sx = (scanAt.x * 0.5 + 0.5) * innerWidth, off = sx < 0 ? -sx : sx - innerWidth;
  const glow = $('#scanglow'), c = sc.caught ? '255,107,74' : '143,220,255';
  glow.style.opacity = off > 0 ? (clamp(1 - off / (innerWidth * 1.6), 0, 1) * scanU.uAmt.value).toFixed(2) : 0;
  glow.style.background = `linear-gradient(to ${sx < 0 ? 'right' : 'left'}, rgba(${c},.6), rgba(${c},0) 40%)`;
  // the CRT
  const left = Math.ceil(SCAN_WARN - sc.t);
  const [big, small] = sc.caught ? ['DETECTED', '異常：手工飲品 · 可疑度 +15'] : sc.clear ? ['CLEAR', H.a > 0.5 ? '光過去了 · 往上拖拿出來' : '巡邏走了'] : sc.t < SCAN_WARN ? [`SCAN ${left}`, '秩序巡邏 · 掃描光接近中'] : ['掃描中 ▸▸▸', H.a >= 0.9 ? '藏好了，別動' : '還在櫃台上！'];
  if (crt.k !== big + small) { crt.k = big + small; $('#scan').innerHTML = `${big}<small>${small}</small>`; if (sc.t < SCAN_WARN && left > 0) Sound.ping(1100, 0.05, 0.08); }
  // the hint bar says what to do about it
  const want = H.a > 0.5 ? (sc.clear ? '光過去了 · 往上拖，把東西拿出來' : '藏好了 · 等 CRT 跳 CLEAR 再往上拖拿出來')
    : sc.clear ? hintOf(cur())
    : sc.caught ? '被掃到了……這杯照樣做完'
    : S.holding || S.held ? '巡邏要來了！放開手，再往下拖把東西藏進櫃台下'
    : '巡邏要來了！往下拖，把杯子和茶碗藏進櫃台下';
  if ($('#hint-text').textContent !== want) hint(want);
  const gv = $('#ghost-v'), gk = H.drag || swipe ? '' : H.a > 0.5 && sc.clear ? 'up on' : H.a < 0.5 && !sc.clear && !sc.caught && !S.holding && !S.held ? 'down on' : '';
  if (gv.className !== `ui ${gk}`.trim()) gv.className = `ui ${gk}`.trim();
  if (sc.clear && sc.x > 125 && H.a === 0 && !H.drag) endScan();
}
function patrolTick(dt) {
  const p = S.patrol;
  if (p && !p.fired && !S.busy && S.step >= p.step && S.step < STEPS.length - 1) {
    p.t += dt;
    if (p.t >= p.wait && spots().length) { p.fired = true; startScan(); }
  }
  if (S.scan) runScan(dt);
  applyStash(dt);
  if (H.a > 0.5) {
    S.hidT += dt;
    // tea sitting in the dark loses its foam: hide too long and it needs whisking again
    if (S.water && S.matchaLeft > 0.002 && S.foam > 0) { const f = Math.min(S.foam, dt * 0.07); S.foam -= f; S.foamLost += f; bowlU.uFoam.value = S.foam; }
  }
}
// the gestures. While the light is coming (or things are hidden) a NEW touch is held back until its first 10 px say
// what it is: mostly down = into the stash, mostly up while hidden = back out, anything else goes to the station as if
// it had just started. A finger already working when the warning starts keeps working.
const stashNeed = () => Math.max(80, innerHeight * 0.1);
const stashing = () => H.a > 0.02 || (scanActive() && !S.holding && !S.held);
function stashDecide(e) {
  const c = H.cand, dx = e.clientX - c.x, dy = e.clientY - c.y;
  if (Math.hypot(dx, dy) < 10) return;
  H.cand = null;
  const hidden = H.a > 0.5;
  const grab = () => { if (swipe && swipe.id === e.pointerId) swipe.grabbed = true; };
  if (!hidden && dy > 0 && Math.abs(dx) < dy * 0.9) {
    if (S.busy) { toast('等一下，還在動'); return; }
    if (cur().id === 'layer' && S.lift > 0.05) { toast('先把碗放回桌上'); return; }
    const home = bowlPivot.position.distanceTo(BOWL_HOME) < 1;
    H.slide = home ? 9 : bowlPivot.position.distanceTo(LAYER_REST) < 1 ? 4 : 0;   // off the scale first; beside the glass, a little forward
    H.whisk = home && whisk.position.distanceTo(V3(B.x, BOWL_Y + BOWL_LIQ - 0.4, B.z)) < 3;
    H.drag = { id: e.pointerId, y0: c.y, from: H.a, dir: 1 }; grab();
    Sound.burst(0.08, 900, 1.2, 0.12);
  } else if (hidden && dy < 0 && Math.abs(dx) < -dy * 0.9) {
    H.drag = { id: e.pointerId, y0: c.y, from: H.a, dir: -1 }; grab();
  } else if (!hidden && !S.busy) {
    const st = ST[cur().id]; st.down && st.down(c.e); st.move && st.move(e);
    if (swipe && swipe.id === e.pointerId) swipe.grabbed = !!S.held || (['sift', 'whisk'].includes(cur().id) && S.holding);
  }
}
function stashDrag(e) {
  const d = H.drag, k = clamp(((e.clientY - d.y0) * d.dir) / stashNeed(), 0, 1);
  if (d.dir > 0) {
    H.a = Math.max(d.from, k * 0.7);
    if (k >= 1) {   // in: it drops the rest of the way and the hatches shut
      H.drag = null; H.to = 1; S.holding = false; clearParticles(); whiskSnd.set(0); pourSnd.set(0);
      Sound.burst(0.14, 520, 1.4, 0.35); setTimeout(() => Sound.ping(420, 0.12, 0.16), 260); buzz(18);
    }
  } else {
    H.a = Math.min(d.from, 1 - k * 0.7);
    if (k >= 1) {
      H.drag = null; H.to = 0; Sound.burst(0.1, 760, 1.4, 0.25); buzz(12);
      if (S.foamLost > 0.03 && S.matchaLeft > 0.002) toast(`泡沫消了 ${Math.round(S.foamLost * 100)}%${S.step === 4 ? '，再刷一下' : ''}`);
    }
  }
}
function stashRelease(e) {   // true when the touch was the stash's
  if (H.drag && H.drag.id === e.pointerId) { H.to = H.drag.dir > 0 ? 0 : 1; H.drag = null; return true; }   // not far enough: springs back
  if (H.cand && H.cand.id === e.pointerId) {
    const c = H.cand; H.cand = null;
    if (H.a < 0.02 && !S.busy) { const st = ST[cur().id]; st.down && st.down(c.e); st.up && st.up(e); }   // a tap: the station's
    return true;
  }
  return H.a > 0.02;
}
function resetStash() {
  H.a = H.to = 0; H.drag = H.cand = null; H.whisk = false; H.slide = 0; applyStash(0);
  scanG.visible = false; droneSnd.set(0);
  $('#scan').hidden = true; $('#tape').hidden = true; $('#scanglow').style.opacity = 0; $('#ghost-v').className = 'ui';
}
function setSus() {
  const n = Math.ceil(stats.sus / 20);
  $('#tk-sus').innerHTML = `可疑 ${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(5 - n)}`;
  $('#tk-sus').classList.toggle('hot', n >= 4);
}

// ---------------------------------------------------------------- scoring
function milkShares() {
  const mt = S.milkAmt.reduce((a, b) => a + b, 0), got = S.milkAmt.map((a) => (mt ? a / mt : 0));
  const want = MILKS.map((_, i) => S.order.milk.find((x) => x.i === i)?.p ?? 0);
  return { mt, got, err: mt ? got.reduce((a, g, i) => a + Math.abs(g - want[i]), 0) / 2 : 1 };
}
function scoreDrink() {
  const o = S.order, items = [];
  const band = (d, full, zero) => clamp(1 - (d - full) / (zero - full), 0, 1);
  const iceD = Math.abs(S.ice - o.ice.n);
  const iceS = (iceD === 0 ? 1 : iceD === 1 ? 0.7 : iceD === 2 ? 0.4 : 0.1) - Math.min(0.3, S.spilledIce * 0.1);   // cubes on the counter: a mess
  items.push({ k: '冰塊', s: Math.max(0, iceS), v: `${S.ice} 顆 / ${o.ice.n}${S.spilledIce ? ` · 掉了 ${S.spilledIce} 顆` : ''}` });
  const sw = Math.abs(S.pumps - o.sweet.n);
  items.push({ k: '甜度', s: sw === 0 ? 1 : sw === 1 ? 0.5 : 0, v: `${S.pumps} 下 / ${o.sweet.n}` });
  const md = (S.milkTop ?? S.level) - G.mark;
  items.push({ k: '牛奶', s: S.spilled ? 0.2 : band(Math.abs(md), 0.25, 1.8), v: S.spilled ? '溢出' : Math.abs(md) <= 0.25 ? '剛好' : md > 0 ? '多了' : '少了' });
  // the milk: how far the poured shares are from the ticket's (half the summed difference: 0 = exact, 1 = all wrong)
  const { got, err, mt } = milkShares(), blend = o.milk.length > 1, tol = blend ? 0.06 : 0.03;
  const wrongI = S.milkAmt.findIndex((a, i) => !o.milk.some((x) => x.i === i) && a > 0.05);
  items.push({ k: '奶種', s: !mt ? 0 : err <= tol ? 1 : clamp(0.75 - err * 1.8, 0, 0.75),
    v: !mt ? '沒倒' : wrongI >= 0 ? `拿錯：${MILKS[wrongI].k}` : blend ? `${o.milk.map((x) => `${MILKS[x.i].word} ${Math.round(got[x.i] * 100)}%`).join('・')} / ${o.milk.map((x) => Math.round(x.p * 10)).join('：')}` : MILKS[o.milk[0].i].k });
  const gd = Math.abs(S.grams - o.strength.g);
  items.push({ k: '抹茶粉', s: band(gd, 0.2, 1.2), v: `${S.grams.toFixed(1)} g / ${o.strength.g}` });
  items.push({ k: '刷茶', s: clamp(S.foam * 1.08 - S.clump * 0.3, 0, 1), v: `泡沫 ${Math.round(S.foam * 100)}%` });
  items.push({ k: '分層', s: clamp(1 - S.mix * 1.15, 0, 1), v: `${S.mix < 0.12 ? '乾淨' : S.mix < 0.4 ? '有點暈' : '糊掉'} · 綠區 ${S.pourT ? Math.round(S.zoneT / S.pourT * 100) : 0}%` });
  const total = items.reduce((a, b) => a + b.s, 0) / items.length;
  return { items, total, sec: (performance.now() - S.t0) / 1000 };
}
const LINES = {
  S: ['……這個顏色，跟我記憶裡的一樣。', '我好像，第一次知道什麼叫好喝。', '每一個細節都對。謝謝你。'],
  A: ['好喝！明天還要來。', '就是這個味道。', '層次好漂亮，捨不得喝。'],
  冰塊: ['冰塊……好像跟我說的不太一樣。', '冰的量有點不對耶。'],
  甜度: ['甜度跟我點的不一樣。', '嗯……這甜度不是我的。'],
  奶種: ['這個奶……不是我點的那種。', '奶好像拿錯了耶。', '兩種奶的比例好像不太對。'],
  牛奶: ['奶的比例怪怪的。', '牛奶好像倒太多（還是太少？）了。'],
  抹茶粉: ['抹茶味跟我想的不太一樣。', '這濃度……不是我點的。'],
  刷茶: ['喝起來有點顆粒感。', '抹茶好像沒刷開。'],
  分層: ['味道對了，只是層次糊掉了。', '下次慢慢倒，會更漂亮。'],
};

// ---------------------------------------------------------------- UI
const STATS_KEY = 'refillit.matchaProto';
const stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{"n":0,"sum":0,"best":0,"secs":0}');
// the patrol's numbers: suspicion 0-100 (starts mid: 40), drinks since the last sweep, sweeps / dodged / caught
stats.sus ??= 40; stats.since ??= 0; stats.sweeps ??= 0; stats.dodged ??= 0; stats.caught ??= 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 1300); }
function hint(t) { $('#hint-text').textContent = t; }
function showNext() {
  const first = S.step === 0, last = S.step >= STEPS.length - 1;
  $('#prev').classList.toggle('off', first); $('#next').classList.toggle('off', last);
  // the screen's edges name the neighbouring steps: swipe toward them
  $('#edge-prev').classList.toggle('off', first); $('#edge-next').classList.toggle('off', last);
  if (!first) $('#edge-prev span').textContent = STEPS[S.step - 1].label;
  if (!last) $('#edge-next span').textContent = STEPS[S.step + 1].label;
}
function setTicket() {
  const o = S.order;
  $('#tk-no').textContent = `ORDER No.${String(stats.n + 1).padStart(3, '0')}`;
  $('#tk-who').textContent = `${o.guest.who} · ${o.guest.tag}`;
  $('#tk-line').textContent = `「${o.guest.line}」`;
  tkCache = ''; updateTicket();
}
// the ticket says what to aim for and shows how far you are: pips for counts, the live grams for the powder
const pips = (got, want) => { let h = ''; for (let i = 0; i < Math.max(got, want); i++) h += `<i class="${i >= want ? 'over' : i < got ? 'on' : ''}"></i>`; return h; };
let tkCache = '';
function updateTicket() {
  const o = S.order;
  const ice = `${o.ice.k} <b>${o.ice.n}</b><em class="pips">${pips(S.ice, o.ice.n)}</em>`;
  const sweet = `${o.sweet.k} <b>${o.sweet.n}</b><em class="pips">${pips(S.pumps, o.sweet.n)}</em>`;
  const gd = S.grams - o.strength.g;
  const mat = `${o.strength.k} <b>${o.strength.g}g</b>${S.step >= 3 ? `<em class="live ${Math.abs(gd) <= 0.2 ? 'ok' : gd > 0.2 ? 'over' : ''}">${S.grams.toFixed(1)}</em>` : ''}`;
  let mk = o.milk.length === 1 ? `<b>${MILKS[o.milk[0].i].k}</b>` : o.milk.map((x) => `${MILKS[x.i].word} <b>${Math.round(x.p * 10)}</b>`).join('：');
  if (S.wrongMilk) mk += '<em class="live over">拿錯</em>';
  else if (o.milk.length > 1) {   // a blend shows the live split, in the ticket's tenths
    const { got, err, mt } = milkShares();
    if (mt > 0.05) mk += `<em class="live ${err <= 0.06 && S.level >= G.mark - 0.3 ? 'ok' : ''}">${o.milk.map((x) => (got[x.i] * 10).toFixed(1)).join('：')}</em>`;
  }
  const key = ice + sweet + mat + mk;
  if (key === tkCache) return; tkCache = key;
  $('#chip-milk span').innerHTML = mk;
  $('#chip-ice span').innerHTML = ice; $('#chip-sweet span').innerHTML = sweet; $('#chip-matcha span').innerHTML = mat;
}
function renderSteps() {
  $('#steps').innerHTML = STEPS.map((s, i) => `<i class="${i < S.step ? 'done' : i === S.step ? 'now' : ''}"></i>`).join('');
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('now', c.id === `chip-${cur().chip}`));
  $('#hint-step').innerHTML = `STEP ${S.step + 1}/${STEPS.length} · ${cur().label}${S.cue ? ' · <em>好了，往左滑 ›</em>' : ''}`;
}
function goStep(i) {
  if (S.step < STEPS.length && ST[cur().id].leave && i !== S.step) ST[cur().id].leave();
  S.step = i; S.holding = false; S.busy = false; S.cue = false; $('#next').classList.remove('go'); $('#edge-next').classList.remove('go'); $('#ghost').classList.remove('on');
  const st = cur(); view = st.view;
  renderSteps(); hint(hintOf(st)); showNext();
  ST[st.id].enter && ST[st.id].enter();
}
function finish() {
  if (S.scan) endScan();
  const pr = S.patrolRes;
  stats.sus = Math.max(0, stats.sus - 4); stats.since = S.patrol?.fired ? 0 : stats.since + 1;   // time passes: suspicion cools
  const r = scoreDrink();
  const grade = r.total >= 0.92 ? 'S' : r.total >= 0.8 ? 'A' : r.total >= 0.65 ? 'B' : r.total >= 0.45 ? 'C' : 'D';
  const worst = r.items.reduce((a, b) => (b.s < a.s ? b : a));
  const line = grade === 'S' ? pick(LINES.S) : worst.s >= 0.85 ? pick(LINES.A) : pick(LINES[worst.k]);
  stats.n++; stats.sum += r.total; stats.best = Math.max(stats.best, r.total); stats.secs += r.sec;
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  view = 'result'; orbit = 0;
  $('#rs-grade').textContent = grade; $('#rs-grade').classList.toggle('low', grade === 'C' || grade === 'D');
  $('#rs-who').textContent = `${S.order.guest.who} · ${Math.round(r.sec)} 秒`;
  $('#rs-line').textContent = line;
  $('#rs-list').innerHTML = r.items.map((it) => `<li><span>${it.k} <small>${it.v}</small></span><span class="${it.s >= 0.85 ? 'ok' : it.s >= 0.5 ? 'mid' : 'bad'}">${it.s >= 0.85 ? '✓' : it.s >= 0.5 ? '△' : '✗'}</span></li>`).join('');
  $('#rs-stats').textContent = `已做 ${stats.n} 杯 · 平均 ${Math.round((stats.sum / stats.n) * 100)} 分 · 最佳 ${Math.round(stats.best * 100)} 分 · 平均 ${Math.round(stats.secs / stats.n)} 秒${stats.sweeps ? ` · 巡邏躲過 ${stats.dodged}/${stats.sweeps}` : ''}`;
  // the patrol is told apart from the grade: a catch never costs the drink
  const rp = $('#rs-patrol'); rp.hidden = !pr;
  if (pr) rp.innerHTML = pr.caught ? `<b class="bad">巡邏 · 被掃到了</b>可疑度 +15，這杯照樣算分`
    : `<b class="ok">巡邏 · 躲過了</b>${pr.hid ? `藏了 ${pr.hidT.toFixed(1)} 秒` : '沒被掃到'}${pr.foamLost > 0.02 ? ` · 泡沫少了 ${Math.round(pr.foamLost * 100)}%` : ''}`;
  setSus();
  $('#result').hidden = false; $('#bar').hidden = true; $('#steps').hidden = true;
  Sound.ping(grade === 'S' || grade === 'A' ? 1320 : 660, 0.25, 0.15);
  window.__mt.last = { grade, ...r };
}
function resetScene() {
  S?.glassCubes.forEach((c) => c.removeFromParent());
  scene.children.filter((c) => c.geometry === iceGeo).forEach((c) => c.removeFromParent());   // spilled ones
  S = newDrink(); resetStash(); setSus();
  lid.visible = false; straw.visible = false; straw.position.y = 2.2;
  BOTTLES.forEach((b) => { b.g.position.copy(b.home); b.g.rotation.set(0, 0, 0); b.sh.visible = true; b.stream.set(V3(), 0, 0); }); showSplit(null);
  mound.visible = false; bowlLiquid.visible = false; bowlLiquid.scale.setScalar(1); bowlLiquid.position.y = BOWL_LIQ;
  clearParticles(); bowlLiquid.rotation.set(0, 0, 0); bowlU.uFoam.value = 0; bowlU.uClump.value = 1; bowlU.uTrail.value.forEach((t) => t.set(0, 0, 0, 0));
  bowlPivot.position.copy(BOWL_HOME); bowlPivot.rotation.z = 0;
  whisk.position.copy(WHISK_HOME); whisk.rotation.set(0, 0, 0);
  scoop.position.set(-26, 22, -2); scoop.visible = false;
  matchaColors(); syncLiquid(); setTicket();
  $('#result').hidden = true; $('#bar').hidden = false; $('#steps').hidden = false;
  goStep(0);
}

// ---------------------------------------------------------------- input
const canvas = gl.domElement;
canvas.addEventListener('pointerdown', (e) => {
  Sound.init(); if (Sound.ctx?.state === 'suspended') Sound.ctx.resume();
  if (!S || !$('#result').hidden) return;
  if (stashing()) {   // the patrol: hold this touch back until it shows whether it's a drag into (or out of) the stash
    if (H.cand || H.drag) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    H.cand = { id: e.pointerId, x: e.clientX, y: e.clientY, e };
    return;
  }
  if (S.busy) return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
  const st = ST[cur().id]; st.down && st.down(e);
  // a station that took hold of something sideways (a cube, the sifter, the whisk) owns this gesture
  if (swipe && swipe.id === e.pointerId) swipe.grabbed = !!S.held || (['sift', 'whisk'].includes(cur().id) && S.holding);
});
canvas.addEventListener('pointermove', (e) => {
  if (!S) return;
  if (H.cand && H.cand.id === e.pointerId) { stashDecide(e); return; }   // (a station it hands over to has had this move)
  if (H.drag) { if (H.drag.id === e.pointerId) stashDrag(e); return; }
  if (H.a > 0.02) return;   // hidden: the stations wait
  if (!S.busy) { const st = ST[cur().id]; st.move && st.move(e); }
});
const release = (e) => { if (S) { if (stashRelease(e)) return; const st = ST[cur().id]; st.up && st.up(e); } };
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
// steps: swipe left for the next, right to go back (anywhere a station isn't holding something sideways; the bar always)
function navigate(d) {
  if (!S || !$('#result').hidden || !$('#start').hidden || !$('#recipe').hidden) return;
  const i = S.step + d, st = ST[cur().id];
  if (i < 0 || i >= STEPS.length) return;
  if (H.a > 0.02 || H.drag) { toast('東西還在暗格裡，先往上拖拿出來'); return; }
  if (d > 0 && scanActive() && STEPS[i].id === 'seal') { toast('巡邏中，等光過去再封杯'); return; }
  if (S.busy || S.holding || (st.ready && !st.ready())) { toast('等一下，還在動'); return; }
  if (d > 0 && st.gate) { const g = st.gate(); if (g) { toast(g); return; } }
  goStep(i);
  const bar = $('#bar'); bar.classList.remove('in-next', 'in-prev'); void bar.offsetWidth; bar.classList.add(d > 0 ? 'in-next' : 'in-prev');
  Sound.burst(0.06, d > 0 ? 1700 : 1300, 1.2, 0.1);
}
let swipe = null;
document.addEventListener('pointerdown', (e) => {
  swipe = e.target.closest('button, #recipe, #result, #start') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), grabbed: false };
}, true);
// while a free swipe is under way, the edge it heads for leans in (fully in at the distance that changes step)
const swipeMin = () => Math.max(60, innerWidth * 0.16);
function edgeLean(dx) {
  const n = $('#edge-next'), p = $('#edge-prev'), k = clamp(Math.abs(dx) / swipeMin(), 0, 1);
  n.style.setProperty('--lean', dx < 0 ? k : 0); p.style.setProperty('--lean', dx > 0 ? k : 0);
}
document.addEventListener('pointermove', (e) => {
  const s = swipe; if (!s || s.id !== e.pointerId) return;
  const dx = e.clientX - s.x, dy = e.clientY - s.y;
  edgeLean(!s.grabbed && Math.abs(dx) > Math.abs(dy) * 1.6 ? dx : 0);
});
document.addEventListener('pointerup', (e) => {
  edgeLean(0);
  const s = swipe; swipe = null;
  if (!s || s.id !== e.pointerId || s.grabbed) return;
  const dx = e.clientX - s.x, dy = e.clientY - s.y;
  if (Math.abs(dx) >= swipeMin() && Math.abs(dx) > Math.abs(dy) * 1.6 && performance.now() - s.t < 650) navigate(dx < 0 ? 1 : -1);
});
$('#next').addEventListener('click', () => navigate(1));
$('#prev').addEventListener('click', () => navigate(-1));
addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') navigate(1); else if (e.key === 'ArrowLeft') navigate(-1); });
$('#rs-next').addEventListener('click', resetScene);
$('#btn-recipe').addEventListener('click', () => { $('#recipe').hidden = false; });
$('#recipe').addEventListener('click', () => { $('#recipe').hidden = true; });
$('#btn-sound').addEventListener('click', () => { Sound.on = !Sound.on; $('#btn-sound').style.opacity = Sound.on ? 1 : 0.45; pourSnd.set(0); powderSnd.set(0); });
$('#go').addEventListener('click', () => { Sound.init(); Sound.ctx?.resume(); $('#start').hidden = true; });

// ---------------------------------------------------------------- loop
function resize() {
  const w = innerWidth, h = innerHeight;
  gl.setSize(w, h); pipe.setSize(w, h, DPR);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  PT_SCALE.value = h * DPR / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
addEventListener('resize', resize); resize();
const lcd = $('#lcd'), tmp = V3();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  CLOCK.value = now / 1000;
  runAnims(dt);
  if (S && $('#result').hidden) {
    const st = ST[cur().id]; st.update && st.update(dt, now);
    patrolTick(dt);
    // done with this one (the ticket's target reached, hands off): the › pulses and the step line says so; the player swipes on
    const ok = !S.busy && !S.holding && H.a < 0.01 && !scanActive() && !!(st.done && st.done()) && S.step < STEPS.length - 1;
    if (ok !== S.cue) { S.cue = ok; $('#next').classList.toggle('go', ok); $('#edge-next').classList.toggle('go', ok); renderSteps(); }
    $('#ghost').classList.toggle('on', S.cue && !swipe);   // the swipe demo, out of the way while a finger is down
  }
  updatePowder(dt); updateParticles(dt);
  if (S) { syncLiquid(); updateTicket(); }
  aim(dt);
  if (!lcd.hidden) {
    tmp.copy(LCD_AT).project(camera);
    lcd.style.left = `${(tmp.x * 0.5 + 0.5) * innerWidth}px`; lcd.style.top = `${(-tmp.y * 0.5 + 0.5) * innerHeight}px`;
    lcd.innerHTML = `${S.grams.toFixed(1)}<small>g</small>`;
  }
  const meter = $('#meter');
  if (!meter.hidden) { tmp.copy(B).add(V3(0, BOWL_Y + 9, 0)).project(camera); meter.style.top = `${(-tmp.y * 0.5 + 0.5) * innerHeight - 30}px`; }
  pipe.render(camT);
  requestAnimationFrame(frame);
}
window.__mt = { get S() { return S; }, goStep, ST, finish, scene, pipe, camera, VIEWS, setView: (v) => { view = v; }, H, stats,
  patrol: () => { if (S && !S.scan) { if (S.patrol) S.patrol.fired = true; startScan(); } } };
resetScene();
aim(0, true);
if (q.has('skip')) $('#start').hidden = true;
requestAnimationFrame(frame);
