// Toon (三渲二) pipeline for the vertex-attribute buildings (trial, 2026-12-07). Techniques from the AI 十项全能
// harbour scenes (github.com/Wendystar0628/AI-High-Pressure-Challenge, MIT; see design/research/):
//   own shadow map, read with a 3x3 PCF and then sharpened to a toon edge;
//   toon light: a narrow terminator, a cool shade colour, a warm band along the terminator, sky fill, rim;
//   drifting cloud shadows;
//   a normal + depth pass -> thin COLOURED outlines (the surface colour darkened toward slate, never black);
//   bloom of what is brighter than white; a high-key grade, a soft cool vignette, paper grain; sky gradient behind.
// The PC look first: phone tiers would drop the normal pass to depth only and the shadow map to 1-2k.
// v3 adds a PIXEL mode (from the isometric pixel street corner, BV1N6Jy6pE7K): colour and normals rendered at a
// fraction of the screen without MSAA and shown with nearest filtering, a 1-texel ink outline on the near side of
// every depth step (linear depth under an orthographic camera: flat faces have no second derivative), a soft
// palette posterise with an ordered dither. Cheaper than the toon mode, so it is also the phone-friendly look.
// v5 (atmosphere): a half-res volumetric pass marches the air inside the diorama box through the sun's shadow map
// (shafts cut by the scaffolds and stairs, a low ground mist) and adds the night light pools as glowing haloes;
// a tilt-shift depth of field (scatter-as-gather, near-over-far aware) on the orbit target; a per-time grade.
import * as THREE from 'three';
import { VB_U, decalAtlas, VERT_DECL, VERT_BODY, FRAG_DECL, FRAG_BODY } from './vbuild.js';

export const TU = {
  uSunDir: { value: new THREE.Vector3(-0.45, 0.75, 0.5).normalize() },
  uSunCol: { value: new THREE.Color(1.22, 1.12, 0.98) },
  uShadeCol: { value: new THREE.Color(0.47, 0.54, 0.66) },
  uSkyCol: { value: new THREE.Color(0.62, 0.74, 0.84) },
  uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowTexel: { value: 1 / 4096 },
  uCloud: { value: 0.35 },   // how deep the drifting cloud shadows go
  // night light pools (xyz, reach in metres) and their colours: no shadows, one loop, they come up after dusk
  uLP: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0.01)) },
  uLC: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
  uClipX: { value: 1e4 },   // the diorama's cut: anything past |x| (cars driving off) is not drawn
  uWet: { value: 0 },       // rain: darker, glossier ground with puddles
  // the awake field (drink-shop spec): full colour inside a rounded rectangle (centre x/z, half sizes), fading to
  // uAwake2.y saturation over uAwake2.z metres past its rounded edge of radius uAwake2.x; uAwake2.w = 0 turns it off
  uAwake: { value: new THREE.Vector4(0, 0, 0, 0) }, uAwake2: { value: new THREE.Vector4(0, 0.25, 2.5, 0) },
};
/** The air: density (per metre), how fast it thins with height, sun / sky / lamp in-scatter, the haze colour. */
export const AU = {
  uDen: { value: 0.012 }, uHFall: { value: 0.12 }, uSunK: { value: 1.0 }, uAmbK: { value: 0.6 }, uLampK: { value: 1.0 },
  uHaze: { value: new THREE.Color(0.8, 0.86, 0.92) },
  uBoxMin: { value: new THREE.Vector3(-15.2, -0.3, -8.2) }, uBoxMax: { value: new THREE.Vector3(15.2, 24, 14.6) },
};
// leaves (LEAF) sway in the wind; shared by the colour and the outline passes so their ink stays on them
const SWAY = `vec3 sway(vec3 p, vec4 s, float t) {
  if (floor(s.x + 0.001) == 9.0) { float k = t * 1.7 + p.x * 0.8 + p.z * 0.6; p.x += sin(k) * 0.035; p.z += cos(k * 0.83) * 0.025; p.y += sin(k * 1.3) * 0.01; }
  return p;
}
`;
/** Set the night light pools: [[x, y, z, reach, [r, g, b]], ...] (at most 6). */
export function setLightPools(list) {
  TU.uLP.value.forEach((v, i) => { const l = list[i]; if (l) v.set(l[0], l[1], l[2], l[3]); else v.set(0, -99, 0, 0.01); });
  TU.uLC.value.forEach((v, i) => { const l = list[i]; if (l) v.set(...l[4]); else v.set(0, 0, 0); });
}

const TOON_VERT = VERT_DECL + `uniform float uTime;
varying vec3 vCol; varying vec2 vUv; varying vec3 vNV;
${SWAY}
void main() {
  vCol = color; vUv = uv;
  vNV = normalize(normalMatrix * normal);
  ${VERT_BODY}
  vec3 sp = sway(position, surf, uTime);
  vWP = (modelMatrix * vec4(sp, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWP, 1.0);
}`;

const TOON_FRAG = FRAG_DECL + `
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uShadeCol; uniform vec3 uSkyCol;
uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowTexel; uniform float uCloud;
uniform vec4 uLP[6]; uniform vec3 uLC[6]; uniform float uClipX; uniform float uWet;
uniform vec4 uAwake; uniform vec4 uAwake2;
varying vec3 vCol; varying vec2 vUv; varying vec3 vNV;
float shadowAt(vec3 wp, vec3 N, float ndl) {
  vec4 sc = uShadowMat * vec4(wp + N * 0.04 + uSunDir * 0.02, 1.0);
  vec3 c = sc.xyz / sc.w;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float bias = 0.0003 + 0.001 * (1.0 - clamp(ndl, 0.0, 1.0)), s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
    s += step(c.z - bias, texture2D(uShadowMap, c.xy + vec2(float(i), float(j)) * uShadowTexel * 1.25).r);
  return smoothstep(0.3, 0.7, s / 9.0);   // PCF, then sharpened: a toon edge with a little anti-aliasing
}
float cloudAt(vec2 p) {
  float n = fbm(p * 0.035 + vec2(uTime * 0.012, uTime * 0.005));
  return 1.0 - uCloud * smoothstep(0.52, 0.66, n);
}
void main() {
  if (abs(vWP.x) > uClipX) discard;
  vec4 diffuseColor = vec4(vCol, 1.0);
  vec3 normal = normalize(vNV) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 totalEmissiveRadiance = vec3(0.0);
  ${FRAG_BODY}
  vec3 base = diffuseColor.rgb;
  vec3 N = normalize((vec4(normal, 0.0) * viewMatrix).xyz);   // view -> world (the view matrix is orthonormal)
  vec3 V = normalize(cameraPosition - vWP);
  float ndl = dot(N, uSunDir);
  float sh = shadowAt(vWP, N, ndl);
  float lit = smoothstep(-0.02, 0.06, ndl) * sh * cloudAt(vWP.xz);
  vec3 c = mix(base * uShadeCol, base * uSunCol, lit);
  float term = smoothstep(-0.02, 0.06, ndl) * (1.0 - smoothstep(0.06, 0.3, ndl)) * sh;
  c += base * vec3(0.07, 0.035, -0.01) * term;                  // warm band along the terminator
  c += base * uSkyCol * (0.06 + 0.08 * max(N.y, 0.0));           // sky fill from above
  c += base * vec3(0.05, 0.06, 0.07) * max(-N.y, 0.0);           // bounce under soffits
  float rim = smoothstep(0.72, 0.88, 1.0 - max(dot(N, V), 0.0)) * smoothstep(-0.2, 0.4, N.y);
  c += uSkyCol * rim * 0.06;
  float nk = smoothstep(0.3, 1.0, uNight);
  // rain: tops go dark and glossy; puddles mirror the sky; light pools read twice as bright on the wet ground
  float top = smoothstep(0.7, 0.95, N.y) * uWet;
  float puddle = smoothstep(0.52, 0.6, fbm(vWP.xz * 0.45 + 3.1)) * top;
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  c = mix(c, c * 0.62, top);
  c += uSkyCol * (0.12 * top + 0.35 * puddle) * (0.4 + fres);
  nk *= 1.0 + top + puddle * 1.5;
  for (int i = 0; i < 6; i++) {   // light pools: a soft squared falloff, a little wrap so walls facing away still catch some
    vec3 d = uLP[i].xyz - vWP; float dl = length(d);
    float f = 1.0 - smoothstep(0.0, uLP[i].w, dl);
    c += base * uLC[i] * f * f * (0.3 + 0.7 * max(dot(N, d / max(dl, 1e-3)), 0.0)) * nk;
  }
  c += totalEmissiveRadiance;
  if (uAwake2.w > 0.5) {   // outside the awake field the world loses its colour (a cool grey, not a dead one)
    vec2 e = abs(vWP.xz - uAwake.xy) - uAwake.zw;
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - uAwake2.x;
    float k = smoothstep(0.0, uAwake2.z, d);
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, mix(vec3(l), c, uAwake2.y) * vec3(0.96, 0.99, 1.05), k);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

/** The toon material for a VB mesh (replaces vbMaterial's Lambert). */
export function vbToonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...VB_U, ...TU, uLift: { value: 0 }, tDecal: { value: decalAtlas() } },
    vertexShader: TOON_VERT, fragmentShader: TOON_FRAG, vertexColors: true,
    defines: { USE_UV: '' },
  });
}

/** The toon light for a textured (skinned) character, so it shares the buildings' sun, shade, shadow, pools and the
 *  awake field. The base colour comes from `map` (flat palette colours). The drawn face is its own small mesh with
 *  this material, a transparent face sheet as `map` and opt.transparent; uUvT (scale xy, offset zw) picks the cell. */
export function charToonMaterial(map, opt = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...TU, uNight: VB_U.uNight, uTime: VB_U.uTime, map: { value: map }, uGlow: { value: opt.glow ?? 0.04 },
      uAlpha: { value: opt.alphaTest ?? 0 }, uUvT: { value: new THREE.Vector4(1, 1, 0, 0) } },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      uniform vec4 uUvT; varying vec2 vUv; varying vec3 vNV; varying vec3 vWP;
      void main(){
        vUv = uv * uUvT.xy + uUvT.zw;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vNV = normalize(normalMatrix * objectNormal);
        vec4 wp = modelMatrix * vec4(transformed, 1.0); vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uShadeCol; uniform vec3 uSkyCol;
      uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowTexel; uniform float uCloud, uTime, uNight;
      uniform vec4 uLP[6]; uniform vec3 uLC[6]; uniform float uClipX; uniform vec4 uAwake; uniform vec4 uAwake2;
      uniform sampler2D map; uniform float uGlow, uAlpha;
      varying vec2 vUv; varying vec3 vNV; varying vec3 vWP;
      float shadowAt(vec3 wp, vec3 N, float ndl) {
        vec4 sc = uShadowMat * vec4(wp + N * 0.03 + uSunDir * 0.02, 1.0);
        vec3 c = sc.xyz / sc.w;
        if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
        float bias = 0.0003 + 0.001 * (1.0 - clamp(ndl, 0.0, 1.0)), s = 0.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
          s += step(c.z - bias, texture2D(uShadowMap, c.xy + vec2(float(i), float(j)) * uShadowTexel * 1.25).r);
        return smoothstep(0.3, 0.7, s / 9.0);
      }
      void main(){
        if (abs(vWP.x) > uClipX) discard;
        vec4 tex = texture2D(map, vUv);
        if (tex.a < uAlpha) discard;
        vec3 base = tex.rgb;
        vec3 normal = normalize(vNV) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 N = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        vec3 V = normalize(cameraPosition - vWP);
        float ndl = dot(N, uSunDir);
        float sh = shadowAt(vWP, N, ndl);
        // a character's terminator sits a little further round than a wall's, so a round head keeps a lit half
        float lit = smoothstep(-0.12, -0.02, ndl) * sh;
        vec3 c = mix(base * uShadeCol, base * uSunCol, lit);
        c += base * uSkyCol * (0.08 + 0.08 * max(N.y, 0.0));
        float rim = smoothstep(0.62, 0.85, 1.0 - max(dot(N, V), 0.0));
        c += base * uSkyCol * rim * 0.18;
        float nk = smoothstep(0.3, 1.0, uNight);
        for (int i = 0; i < 6; i++) {
          vec3 d = uLP[i].xyz - vWP; float dl = length(d);
          float f = 1.0 - smoothstep(0.0, uLP[i].w, dl);
          c += base * uLC[i] * f * f * (0.3 + 0.7 * max(dot(N, d / max(dl, 1e-3)), 0.0)) * nk;
        }
        c += base * uGlow;   // the house self-glow: the shaded side never sinks into the room
        if (uAwake2.w > 0.5) {
          vec2 e = abs(vWP.xz - uAwake.xy) - uAwake.zw;
          float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - uAwake2.x;
          float k = smoothstep(0.0, uAwake2.z, d);
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(c, mix(vec3(l), c, uAwake2.y) * vec3(0.96, 0.99, 1.05), k);
        }
        gl_FragColor = vec4(c, ${opt.transparent ? 'tex.a' : '1.0'});
      }`,
    side: opt.side ?? THREE.FrontSide, transparent: !!opt.transparent, depthWrite: !opt.transparent,
  });
}

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class ToonPipeline {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera });
    const S = 4096;
    this.shadowRT = new THREE.WebGLRenderTarget(S, S);
    this.shadowRT.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType);
    TU.uShadowTexel.value = 1 / S;
    this.shadowCam = new THREE.OrthographicCamera(-28, 28, 28, -28, 1, 160);
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.BackSide });   // back faces cast: no self-acne on the lit faces
    this.mainRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.normalRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const NN = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.mainPix = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...NN });
    this.normalPix = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, ...NN });
    this.pix = 0;   // pixel size in CSS px; 0 = the smooth toon mode
    this.size = [1, 1, 1];
    this.bloomA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.bloomB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.normalMat = new THREE.ShaderMaterial({   // skinned (walkers pose right), swayed leaves, the same cut
      uniforms: { uTime: VB_U.uTime, uClipX: TU.uClipX },
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        attribute vec4 surf; uniform float uTime; varying vec3 vN; varying float vD; varying float vX;
        ${SWAY}
        void main(){
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vN = normalize(normalMatrix * objectNormal);
          vec4 wp = modelMatrix * vec4(sway(transformed, surf, uTime), 1.0); vX = wp.x;
          vec4 mv = viewMatrix * wp; vD = -mv.z; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: 'uniform float uClipX; varying vec3 vN; varying float vD; varying float vX; void main(){ if (abs(vX) > uClipX) discard; vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); gl_FragColor = vec4(n.xy, vD, 1.0); }',
      side: THREE.DoubleSide,
    });
    this.fx = [];   // effects (rain, steam): colour pass only, no shadow, no outline
    this.noShadow = [];   // outlined but casting no shadow (glass, ice)
    this.focus = new THREE.Vector3();   // what the depth of field keeps sharp (the page sets the orbit target)
    this.dof = true; this.air = true;
    this.volA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.volB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.compRT = new THREE.WebGLRenderTarget(4, 4);
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.fsScene.add(this.quad);
    this.res = new THREE.Vector2(1, 1);
    const fs = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.bright = fs(`uniform sampler2D tColor; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tColor, vUv).rgb; float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(0.85, 1.0, l) * 0.3 + c * smoothstep(1.0, 1.5, l), 1.0); }`, { tColor: { value: null } });
    this.blur = fs(`uniform sampler2D tColor; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 s = texture2D(tColor, vUv).rgb * 0.227;
        s += (texture2D(tColor, vUv + uDir * 1.385).rgb + texture2D(tColor, vUv - uDir * 1.385).rgb) * 0.316;
        s += (texture2D(tColor, vUv + uDir * 3.23).rgb + texture2D(tColor, vUv - uDir * 3.23).rgb) * 0.07;
        gl_FragColor = vec4(s, 1.0); }`, { tColor: { value: null }, uDir: { value: new THREE.Vector2() } });
    // the air: march the camera ray through the diorama box, sun visibility from the shadow map, the light pools
    this.vol = fs(`uniform sampler2D tNormal, uShadowMap; uniform mat4 uShadowMat, uInvProj, uCamWorld;
      uniform vec3 uSunDir, uSunCol, uSkyCol, uHaze, uBoxMin, uBoxMax; uniform vec4 uLP[6]; uniform vec3 uLC[6];
      uniform float uDen, uHFall, uSunK, uAmbK, uLampK, uNight; uniform vec2 uRes; varying vec2 vUv;
      vec3 unp(vec2 n, float z){ vec4 v = uInvProj * vec4(n, z, 1.0); return v.xyz / v.w; }
      void main(){
        vec2 nd = vUv * 2.0 - 1.0;
        vec3 vn = unp(nd, -1.0), vf = unp(nd, 1.0);
        vec3 o = (uCamWorld * vec4(vn, 1.0)).xyz, fw = (uCamWorld * vec4(vf, 1.0)).xyz, dir = normalize(fw - o);
        vec4 n0 = texture2D(tNormal, vUv);
        float maxL = 1e5;
        if (n0.a > 0.5) { float tz = (n0.b + vn.z) / (vn.z - vf.z); maxL = distance(o, mix(o, fw, tz)); }
        vec3 inv = 1.0 / dir, a = (uBoxMin - o) * inv, b = (uBoxMax - o) * inv;
        vec3 lo = min(a, b), hi = max(a, b);
        float t0 = max(max(max(lo.x, lo.y), lo.z), 0.0), t1 = min(min(min(hi.x, hi.y), hi.z), maxL);
        if (t1 <= t0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        const int N = 40; float dt = (t1 - t0) / float(N);
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // interleaved gradient noise
        float cs = dot(dir, uSunDir), ph = 0.45 + 3.2 * pow(max(cs, 0.0), 3.0) + 0.2 * max(-cs, 0.0);   // a strong forward lobe: beams show looking into the sun
        float nk = smoothstep(0.3, 1.0, uNight);
        vec3 S = vec3(0.0); float T = 1.0;
        for (int i = 0; i < N; i++) {
          vec3 p = o + dir * (t0 + (float(i) + j) * dt);
          vec3 e3 = min(p - uBoxMin, uBoxMax - p);   // thin out toward the box walls: no visible box edge
          float den = uDen * exp(-max(p.y, 0.0) * uHFall) * smoothstep(0.0, 3.5, min(e3.x, e3.z)) * smoothstep(0.0, 6.0, e3.y + 2.0);
          vec4 sc = uShadowMat * vec4(p, 1.0); vec3 c = sc.xyz / sc.w;
          float vis = (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0 && c.z < 1.0) ? step(c.z - 0.0006, texture2D(uShadowMap, c.xy).r) : 1.0;
          vec3 L = uSunCol * vis * ph * uSunK + uSkyCol * uHaze * uAmbK;
          for (int k = 0; k < 6; k++) {
            vec3 d = uLP[k].xyz - p; float dl = length(d), f = 1.0 - smoothstep(0.0, uLP[k].w * 0.9, dl);
            L += uLC[k] * f * f * (p.y < uLP[k].y + 0.2 ? 1.0 : 0.35) * nk * uLampK * 2.2;
          }
          S += T * den * dt * L; T *= exp(-den * dt);
        }
        gl_FragColor = vec4(S, T);
      }`, {
      tNormal: { value: null }, uShadowMap: TU.uShadowMap, uShadowMat: TU.uShadowMat, uSunDir: TU.uSunDir, uSunCol: TU.uSunCol, uSkyCol: TU.uSkyCol,
      uLP: TU.uLP, uLC: TU.uLC, uNight: VB_U.uNight, ...AU, uRes: { value: new THREE.Vector2() },
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
    });
    // tilt-shift depth of field: a golden-angle disc; a sample spreads only as far as its own blur, and what lies
    // behind the pixel may not spill over it beyond the pixel's own blur (sharp edges stay clean)
    this.dofMat = fs(`uniform sampler2D tColor, tNormal; uniform vec2 uRes, uPixRes; uniform float uFocus, uK, uMaxR, uOrtho, uPix;
      varying vec2 vUv;
      float dOf(vec2 uv){ vec4 n = texture2D(tNormal, uv); return n.a < 0.5 ? 1e5 : n.b; }
      float coc(float d){ float c = uOrtho > 0.5 ? abs(d - uFocus) / 34.0 : abs(d - uFocus) / d; return clamp((c * uK - 0.07) / 0.93, 0.0, 1.0); }
      void main(){
        vec2 uv = vUv, step1 = 1.0 / uRes;
        if (uPix > 0.5) { uv = (floor(vUv * uPixRes) + 0.5) / uPixRes; step1 = 1.0 / uPixRes; }   // whole pixels blur, the grid stays
        float d0 = dOf(uv), c0 = coc(d0), R = uPix > 0.5 ? uMaxR * 0.3 : uMaxR;
        vec3 acc = texture2D(tColor, uv).rgb; float wsum = 1.0;
        const int N = 48;
        for (int i = 0; i < N; i++) {
          float r = sqrt((float(i) + 0.5) / float(N)) * R, a = float(i) * 2.39996;
          vec2 o = vec2(cos(a), sin(a)) * r;
          if (uPix > 0.5) o = floor(o + 0.5);
          vec2 su = uv + o * step1;
          float ds = dOf(su), cs = coc(ds);
          float w = clamp(cs * R - r + 1.0, 0.0, 1.0);
          if (ds > d0) w = min(w, clamp(c0 * R - r + 1.0, 0.0, 1.0));
          acc += texture2D(tColor, su).rgb * w; wsum += w;
        }
        gl_FragColor = vec4(acc / wsum, 1.0);
      }`, {
      tColor: { value: null }, tNormal: { value: null }, uRes: { value: this.res }, uPixRes: { value: new THREE.Vector2(1, 1) },
      uFocus: { value: 40 }, uK: { value: 2.0 }, uMaxR: { value: 9 }, uOrtho: { value: 0 }, uPix: { value: 0 },
    });
    this.comp = fs(`uniform sampler2D tColor, tNormal, tBloom, tVol; uniform float uAir; uniform vec3 uLift, uGain; uniform float uCon, uVig; uniform vec2 uRes; uniform float uLine, uLineOn, uNight, uPix, uOrtho;
      uniform vec3 uSkyTop, uSkyBot; varying vec2 vUv;
      float dOf(vec4 n){ return n.a < 0.5 ? 1e5 : n.b; }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
      float bayer4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
      vec3 toSRGB(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        vec4 n0 = texture2D(tNormal, vUv);
        vec3 col = texture2D(tColor, vUv).rgb;
        vec2 su = uPix > 0.5 ? (floor(vUv * uRes) + 0.5) / uRes : vUv;   // soft inputs read once per (pixel-mode) pixel
        if (n0.a < 0.5) col = mix(uSkyBot, uSkyTop, smoothstep(0.25, 1.0, vUv.y));   // sky behind the model
        vec2 px = uLine / uRes;
        float d0 = dOf(n0), e = 0.0;
        if (n0.a > 0.5 && uLineOn > 0.5) {
          vec4 nx1 = texture2D(tNormal, vUv + vec2(px.x, 0.0)), nx2 = texture2D(tNormal, vUv - vec2(px.x, 0.0));
          vec4 ny1 = texture2D(tNormal, vUv + vec2(0.0, px.y)), ny2 = texture2D(tNormal, vUv - vec2(0.0, px.y));
          float de;
          if (uOrtho > 0.5) {   // linear depth: a near-side step has a positive second derivative, flat faces none
            float lx = dOf(nx1) + dOf(nx2) - 2.0 * d0, ly = dOf(ny1) + dOf(ny2) - 2.0 * d0;
            de = smoothstep(0.18, 0.45, max(lx, ly));
          } else {
            float i0 = 1.0 / d0;
            float lx = (1.0 / dOf(nx1) + 1.0 / dOf(nx2) - 2.0 * i0) * d0;
            float ly = (1.0 / dOf(ny1) + 1.0 / dOf(ny2) - 2.0 * i0) * d0;
            de = smoothstep(0.03, 0.08, max(-lx, -ly));
          }
          if (uPix < 0.5) {
            vec2 p2 = px * 2.0;   // thicker outer silhouettes: look 2 px away for big depth jumps
            float far = max(max(dOf(texture2D(tNormal, vUv + vec2(p2.x, 0.0))), dOf(texture2D(tNormal, vUv - vec2(p2.x, 0.0)))),
                            max(dOf(texture2D(tNormal, vUv + vec2(0.0, p2.y))), dOf(texture2D(tNormal, vUv - vec2(0.0, p2.y)))));
            de = max(de, smoothstep(0.15, 0.35, (far - d0) / d0) * 0.9);
          }
          float dn1 = length(n0.rg - nx1.rg) * step(abs(dOf(nx1) - d0) / d0, 0.06) * step(0.5, nx1.a);
          float dn2 = length(n0.rg - ny1.rg) * step(abs(dOf(ny1) - d0) / d0, 0.06) * step(0.5, ny1.a);
          float ne = smoothstep(0.3, 0.5, max(dn1, dn2)) * 0.7;   // creases a little lighter than silhouettes
          e = max(de, ne);
        }
        col = mix(col, col * mix(vec3(0.30, 0.38, 0.46), vec3(0.24, 0.21, 0.34), uPix), clamp(e, 0.0, 1.0) * mix(0.85, 1.0, uPix));   // coloured ink: the surface darkened (slate; violet in pixel mode)
        if (uAir > 0.5) { vec4 v = texture2D(tVol, su); col = col * v.a + v.rgb; }   // the air: in-scatter over what it hides
        col += texture2D(tBloom, su).rgb * vec3(1.0, 0.92, 0.78) * mix(0.45, 0.9, uNight);
        col = col / (1.0 + max(col - 0.9, 0.0) * 0.9);   // high-key: roll the top off softly
        col = toSRGB(col);
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(l), col, mix(1.06, 1.2, uPix));   // pixel mode: the clean saturated palette
        col = col * 0.94 + uLift;   // lifted blacks, tinted per time of day
        col = mix(col, col * col * (3.0 - 2.0 * col), uCon);   // a gentle S-curve
        col *= mix(vec3(1.0), uGain, smoothstep(0.35, 0.9, dot(col, vec3(0.299, 0.587, 0.114))));   // highlight tint
        vec2 q = vUv - 0.5;
        col = mix(col * (1.0 - uVig) * vec3(0.92, 0.95, 1.0), col, smoothstep(0.9, 0.28, length(q * vec2(1.0, 0.85))));
        col += (hash(floor(vUv * uRes)) - 0.5) * mix(0.014, 0.006, uPix);   // paper grain
        if (uPix > 0.5) col = floor(col * 28.0 + bayer4(floor(vUv * uRes))) / 28.0;   // a soft palette, dithered
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`, {
      tColor: { value: null }, tNormal: { value: null }, tBloom: { value: null }, uRes: { value: this.res },
      uLine: { value: 1 }, uLineOn: { value: 1 }, uNight: VB_U.uNight, uPix: { value: 0 }, uOrtho: { value: 0 },
      uSkyTop: { value: new THREE.Color('#9fc9de') }, uSkyBot: { value: new THREE.Color('#e9f1ee') },
      tVol: { value: null }, uAir: { value: 1 }, uLift: { value: new THREE.Vector3(0.04, 0.05, 0.055) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      uCon: { value: 0.06 }, uVig: { value: 0.1 },
    });
  }

  setSize(w, h, dpr) {
    this.size = [w, h, dpr];
    const W = Math.floor(w * dpr), H = Math.floor(h * dpr);
    this.res.set(W, H);
    this.mainRT.setSize(W, H); this.normalRT.setSize(W, H);
    if (this.pix) { const pw = Math.ceil(w / this.pix), ph = Math.ceil(h / this.pix); this.mainPix.setSize(pw, ph); this.normalPix.setSize(pw, ph); }
    this.bloomA.setSize(W >> 2, H >> 2); this.bloomB.setSize(W >> 2, H >> 2);
    this.volA.setSize(W >> 1, H >> 1); this.volB.setSize(W >> 1, H >> 1); this.compRT.setSize(W, H);
    this.dofMat.uniforms.uMaxR.value = 9 * dpr;
    this.comp.uniforms.uLine.value = Math.max(1, dpr * 0.9);
  }

  fs(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.fsScene, this.fsCam); }

  /** Pixel size in CSS px (0: the smooth toon mode). */
  setPixel(p) { this.pix = p; this.setSize(...this.size); }

  render(center = new THREE.Vector3()) {
    const r = this.renderer, scene = this.scene, cam = this.camera;
    const pix = this.pix > 0, mainRT = pix ? this.mainPix : this.mainRT, normalRT = pix ? this.normalPix : this.normalRT;
    const u = this.comp.uniforms;
    u.uPix.value = pix ? 1 : 0; u.uOrtho.value = cam.isOrthographicCamera ? 1 : 0;
    u.uRes.value = pix ? new THREE.Vector2(mainRT.width, mainRT.height) : this.res;
    const line = u.uLine.value; if (pix) u.uLine.value = 1;
    const bg = scene.background; scene.background = null;
    // 1. shadow depth from the sun
    const sc = this.shadowCam;
    sc.position.copy(TU.uSunDir.value).multiplyScalar(70).add(center);
    sc.lookAt(center); sc.updateMatrixWorld(); sc.updateProjectionMatrix();
    TU.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);
    for (const o of this.fx) o.userData.vis = o.visible, o.visible = false;
    const cx = TU.uClipX.value;
    this.depthMat.clippingPlanes = cx < 1e3 ? [new THREE.Plane(new THREE.Vector3(1, 0, 0), cx), new THREE.Plane(new THREE.Vector3(-1, 0, 0), cx)] : null;
    scene.overrideMaterial = this.depthMat;
    TU.uShadowMap.value = null;
    for (const o of this.noShadow) o.userData.vis2 = o.visible, o.visible = false;
    r.setRenderTarget(this.shadowRT); r.clear();
    r.render(scene, sc);
    for (const o of this.noShadow) o.visible = o.userData.vis2;
    TU.uShadowMap.value = this.shadowRT.depthTexture;
    // 2. normals + depth (the outline's input)
    scene.overrideMaterial = this.normalMat;
    r.setRenderTarget(normalRT); r.setClearColor(0x000000, 0); r.clear();
    r.render(scene, cam);
    scene.overrideMaterial = null;
    for (const o of this.fx) o.visible = o.userData.vis;
    // 3. colour (HDR)
    r.setRenderTarget(mainRT); r.setClearColor(0x000000, 1); r.clear();
    r.render(scene, cam);
    scene.background = bg;
    // 4. bloom at a quarter size
    this.bright.uniforms.tColor.value = mainRT.texture;
    this.fs(this.bright, this.bloomA);
    for (let i = 0; i < 3; i++) {
      this.blur.uniforms.tColor.value = this.bloomA.texture; this.blur.uniforms.uDir.value.set((1 + i) / this.bloomA.width, 0); this.fs(this.blur, this.bloomB);
      this.blur.uniforms.tColor.value = this.bloomB.texture; this.blur.uniforms.uDir.value.set(0, (1 + i) / this.bloomA.height); this.fs(this.blur, this.bloomA);
    }
    // 5. the air at half size, blurred once to hide the march's noise
    u.uAir.value = this.air ? 1 : 0;
    if (this.air) {
      const vu = this.vol.uniforms;
      cam.updateMatrixWorld(); vu.uInvProj.value.copy(cam.projectionMatrixInverse); vu.uCamWorld.value.copy(cam.matrixWorld);
      vu.tNormal.value = normalRT.texture;
      this.fs(this.vol, this.volA);
      this.blur.uniforms.tColor.value = this.volA.texture; this.blur.uniforms.uDir.value.set(1 / this.volA.width, 0); this.fs(this.blur, this.volB);
      this.blur.uniforms.tColor.value = this.volB.texture; this.blur.uniforms.uDir.value.set(0, 1 / this.volA.height); this.fs(this.blur, this.volA);
      u.tVol.value = this.volA.texture;
    }
    // 6. composite (to the screen, or through the depth of field)
    u.tColor.value = mainRT.texture; u.tNormal.value = normalRT.texture; u.tBloom.value = this.bloomA.texture;
    if (this.dof) {
      this.fs(this.comp, this.compRT);
      const du = this.dofMat.uniforms;
      du.tColor.value = this.compRT.texture; du.tNormal.value = normalRT.texture;
      du.uFocus.value = -this.focus.clone().applyMatrix4(cam.matrixWorldInverse).z;
      du.uOrtho.value = cam.isOrthographicCamera ? 1 : 0; du.uPix.value = pix ? 1 : 0;
      du.uPixRes.value.set(mainRT.width, mainRT.height);
      this.fs(this.dofMat, null);
    } else this.fs(this.comp, null);
    u.uLine.value = line;
  }
}
