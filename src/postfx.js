// High-quality look (prototype, ?fx=1): the scene goes to an HDR render target, then a few small full-screen passes
// add what the reference night-market look is made of — bloom round anything brighter than white (lanterns, neon,
// lit windows), a tilt-shift blur above and below a sharp band (the miniature look), a colour grade (cool shadows,
// warm highlights, a touch of saturation) and a vignette. Bloom and the tilt blur run on a dual-Kawase chain at
// 1/2 … 1/32 resolution, so the cost stays a handful of cheap passes.
import { THREE } from './models.js';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// dual-Kawase down: centre ×4 plus four diagonal taps half a texel out; optional soft-knee threshold (bloom's first step)
const DOWN = `
uniform sampler2D tSrc; uniform vec2 texel; uniform float threshold, knee;
varying vec2 vUv;
vec3 pick(vec2 uv) {
  vec3 c = texture2D(tSrc, uv).rgb;
  if (threshold <= 0.0) return c;
  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee);
  rq = rq * rq / (4.0 * knee + 1e-4);
  return c * max(rq, br - threshold) / max(br, 1e-4);
}
void main() {
  vec2 h = texel * 0.5;
  vec3 s = pick(vUv) * 4.0 + pick(vUv - h) + pick(vUv + h) + pick(vUv + vec2(h.x, -h.y)) + pick(vUv - vec2(h.x, -h.y));
  gl_FragColor = vec4(min(s / 8.0, vec3(64.0)), 1.0);
}`;
// dual-Kawase up: a tent over the smaller level, added to this level's own downsample
const UP = `
uniform sampler2D tSrc, tAdd; uniform vec2 texel; uniform float addK;
varying vec2 vUv;
void main() {
  vec2 h = texel;
  vec3 s = texture2D(tSrc, vUv + vec2(-h.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(h.x * 2.0, 0.0)).rgb
         + texture2D(tSrc, vUv + vec2(0.0, -h.y * 2.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, h.y * 2.0)).rgb
         + (texture2D(tSrc, vUv + vec2(-h.x, h.y)).rgb + texture2D(tSrc, vUv + vec2(h.x, h.y)).rgb
          + texture2D(tSrc, vUv + vec2(-h.x, -h.y)).rgb + texture2D(tSrc, vUv + vec2(h.x, -h.y)).rgb) * 2.0;
  gl_FragColor = vec4(s / 12.0 + texture2D(tAdd, vUv).rgb * addK, 1.0);
}`;
const COMPOSITE = `
uniform sampler2D tScene, tSoft, tBloom;
uniform float uBloom, uTiltY, uTiltBand, uTiltSoft, uTilt, uVig, uSat, uAspect, uCon;
uniform vec3 uLift, uGain;
varying vec2 vUv;
void main() {
  vec3 sharp = texture2D(tScene, vUv).rgb;
  vec3 soft = texture2D(tSoft, vUv).rgb;
  float k = smoothstep(uTiltBand, uTiltBand + uTiltSoft, abs(vUv.y - uTiltY)) * uTilt;
  vec3 c = mix(sharp, soft, k) + texture2D(tBloom, vUv).rgb * uBloom;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  vec3 g = gl_FragColor.rgb;
  float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
  g = max(mix(vec3(l), g, uSat), 0.0);
  g = clamp((g - 0.5) * uCon + 0.5, 0.0, 1.0);        // a little contrast
  g = g * uGain + uLift * (1.0 - g);                 // lift tints the shadows, gain the highlights
  vec2 p = vUv - 0.5; p.x *= uAspect;
  g *= mix(1.0 - uVig, 1.0, smoothstep(0.95, 0.3, length(p)));
  gl_FragColor.rgb = g;
  #include <colorspace_fragment>
}`;

const LEVELS = 5;

export class PostFX {
  constructor(gl) {
    this.gl = gl;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = mk(DOWN, { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 0 }, knee: { value: 0.5 } });
    this.up = mk(UP, { tSrc: { value: null }, tAdd: { value: null }, texel: { value: new THREE.Vector2() }, addK: { value: 1 } });
    this.comp = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: COMPOSITE, depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, tSoft: { value: null }, tBloom: { value: null },
        uBloom: { value: 0.6 }, uTiltY: { value: 0.5 }, uTiltBand: { value: 0.1 }, uTiltSoft: { value: 0.32 }, uTilt: { value: 1 },
        uVig: { value: 0.4 }, uSat: { value: 1.12 }, uAspect: { value: 1 }, uCon: { value: 1.06 },
        uLift: { value: new THREE.Color('#0c1a2a') }, uGain: { value: new THREE.Color('#fff4e6') },
      },
    });
    // the look, tuned per time of day by the renderer
    this.p = { threshold: 1.8, knee: 0.6, bloom: 0.5, tilt: 1 };
    this.w = 0; this.h = 0;
  }

  setSize(w, h) {
    if (w === this.w && h === this.h) return;
    this.dispose();
    this.w = w; this.h = h;
    const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.bloomD = []; this.bloomU = []; this.softD = [];
    for (let i = 0; i < LEVELS; i++) {
      const lw = Math.max(1, w >> (i + 1)), lh = Math.max(1, h >> (i + 1));
      this.bloomD.push(new THREE.WebGLRenderTarget(lw, lh, hdr));
      this.bloomU.push(new THREE.WebGLRenderTarget(lw, lh, hdr));
      if (i < 3) this.softD.push(new THREE.WebGLRenderTarget(lw, lh, hdr));
    }
    this.softU = new THREE.WebGLRenderTarget(this.softD[1].width, this.softD[1].height, hdr);
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.gl.setRenderTarget(target);
    this.gl.render(this.scene, this.cam);
  }
  downTo(src, dst, threshold = 0) {
    const u = this.down.uniforms;
    u.tSrc.value = src.texture; u.texel.value.set(1 / src.width, 1 / src.height);
    u.threshold.value = threshold; u.knee.value = this.p.knee;
    this.pass(this.down, dst);
  }
  upTo(src, add, dst, addK = 1) {
    const u = this.up.uniforms;
    u.tSrc.value = src.texture; u.tAdd.value = add.texture; u.texel.value.set(1 / src.width, 1 / src.height); u.addK.value = addK;
    this.pass(this.up, dst);
  }

  render(scene, cam) {
    const gl = this.gl, size = gl.getDrawingBufferSize(new THREE.Vector2());
    this.setSize(size.x, size.y);
    gl.setRenderTarget(this.main);
    gl.render(scene, cam);
    // bloom: threshold on the way down, tents on the way up
    this.downTo(this.main, this.bloomD[0], this.p.threshold);
    for (let i = 1; i < LEVELS; i++) this.downTo(this.bloomD[i - 1], this.bloomD[i]);
    let src = this.bloomD[LEVELS - 1];
    for (let i = LEVELS - 2; i >= 0; i--) { this.upTo(src, this.bloomD[i], this.bloomU[i]); src = this.bloomU[i]; }
    // the tilt-shift's soft copy: down to 1/8, back up to 1/4
    this.downTo(this.main, this.softD[0]);
    this.downTo(this.softD[0], this.softD[1]);
    this.downTo(this.softD[1], this.softD[2]);
    this.upTo(this.softD[2], this.softD[1], this.softU, 0);
    const u = this.comp.uniforms;
    u.tScene.value = this.main.texture; u.tSoft.value = this.softU.texture; u.tBloom.value = this.bloomU[0].texture;
    u.uBloom.value = this.p.bloom / LEVELS; u.uTilt.value = this.p.tilt; u.uAspect.value = size.x / Math.max(1, size.y);
    this.pass(this.comp, null);
  }

  dispose() {
    for (const rt of [this.main, this.softU, ...(this.bloomD || []), ...(this.bloomU || []), ...(this.softD || [])]) if (rt) rt.dispose();
  }
}
