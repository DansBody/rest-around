// Vertex-attribute materials (trial, 2026-12-07; idea from the AI 十项全能 harbour scenes, design/research/).
// A building is merged from plain boxes into ONE mesh with ONE material. Each vertex carries its colour and a
// `surf` attribute (type, a, b, glow); the fragment shader paints the detail from the type in the mesh's own
// coordinates: facade panels with tone variation and seams, windows with a lit-or-dark interior per pane, louvres
// and roll-up shutters as perturbed normals, paving joints, hazard stripes, and decals (big storey numbers, "+"
// marks, data labels) cut out of a small canvas atlas. No image files, no UV unwrapping, one draw call.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/three/addons/utils/BufferGeometryUtils.js';

/** Surface types (the `surf.x` of a vertex). a/b are per-type parameters, glow adds light of its own. */
export const S = { PLAIN: 0, PANEL: 1, CONC: 2, WIN: 3, STEEL: 4, LOUVRE: 5, SHUTTER: 6, PAVE: 7, HAZARD: 8, LEAF: 9, DECAL: 10, LAMP: 11, PAINT: 12,
  // 2026-12-08, the drink shop's hand-made surfaces (all in world metres, so any geometry can take them)
  WOOD: 13, TILE: 14, CANVAS: 15, PEG: 16, PLASTER: 17, TERRAZZO: 18, ASPHALT: 19 };

/** Shared by every vertex-material mesh: the renderer sets uNight (0 day .. 1 night) from its clock. */
export const VB_U = { uNight: { value: 0 }, uTime: { value: 0 } };

const GRID = new Set([S.PANEL, S.WIN, S.PAVE]);

/**
 * A box w x h x d whose edges are rounded with radius r in s steps (s = 1: a chamfer). Every vertex of a subdivided box
 * is pulled onto the rounded shape round the inner box; its normal is the analytic one, so a chamfer still shades
 * soft and the edges catch a thin line of light instead of a hard crease. Returns the non-indexed geometry and, per
 * vertex, the face (BoxGeometry order: ±x, ±y, ±z) and the face uv in metres from its corner (for the grid types).
 */
export function roundBox(w, h, d, r, s = 1) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  r = Math.min(r, 0.999 * Math.min(hx, hy, hz));
  const axis = (hh) => { const a = []; for (let k = 0; k <= s; k++) a.push(-hh + (r * k) / s); for (let k = 0; k <= s; k++) a.push(hh - r + (r * k) / s); return a; };
  const AX = [axis(hx), axis(hy), axis(hz)], H = [hx, hy, hz];
  // face: fixed axis, its sign, the (u, v) axes; uvM(p) gives metres in BoxGeometry's orientation
  const F = [
    [0, 1, 2, 1, (p) => [hz - p[2], p[1] + hy]], [0, -1, 2, 1, (p) => [p[2] + hz, p[1] + hy]],
    [1, 1, 0, 2, (p) => [p[0] + hx, hz - p[2]]], [1, -1, 0, 2, (p) => [p[0] + hx, p[2] + hz]],
    [2, 1, 0, 1, (p) => [p[0] + hx, p[1] + hy]], [2, -1, 0, 1, (p) => [hx - p[0], p[1] + hy]],
  ];
  const pos = [], nor = [], uvm = [], face = [];
  const vert = (p, f) => {
    const q = p.map((x, i) => Math.max(-(H[i] - r), Math.min(H[i] - r, x)));
    let dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    pos.push(q[0] + dx * r, q[1] + dy * r, q[2] + dz * r); nor.push(dx, dy, dz);
    uvm.push(...F[f][4](p)); face.push(f);
  };
  F.forEach(([a, sg, ua, va], f) => {
    const U = AX[ua], Vv = AX[va];
    const P = (i, j) => { const p = [0, 0, 0]; p[a] = sg * H[a]; p[ua] = U[i]; p[va] = Vv[j]; return p; };
    // winding: (u x v) must point along the face's outward normal
    const cr = [0, 0, 0]; cr[3 - ua - va] = 1; const flip = (ua + 1) % 3 === va ? sg < 0 : sg > 0;
    for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < Vv.length - 1; j++) {
      if (U[i + 1] - U[i] < 1e-6 || Vv[j + 1] - Vv[j] < 1e-6) continue;
      const a0 = P(i, j), a1 = P(i + 1, j), a2 = P(i + 1, j + 1), a3 = P(i, j + 1);
      for (const p of flip ? [a0, a2, a1, a0, a3, a2] : [a0, a1, a2, a0, a2, a3]) vert(p, f);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvm.map((x, i) => x / dims[face[i >> 1]][i & 1]), 2));   // 0..1 per face
  return { g, uvm, face };
}
/** The bevel a box gets unless o.r says otherwise: thin parts stay sharp, masses get up to 20 cm. o.round: a soft prop. */
export const VB_OPT = { bevel: true };   // false: the old hard boxes (for comparison)
function bevelOf(w, h, d, o) {
  if (!VB_OPT.bevel) return [0, 1];
  if (o.uv || o.t === S.DECAL || o.t === S.PAINT) return [0, 1];
  const m = Math.min(w, h, d);
  if (o.round) return [Math.min(o.round, m * 0.45), 3];
  if (o.r !== undefined) return [Math.min(o.r, m * 0.45), o.rs ?? (o.r > 0.15 ? 2 : 1)];
  if (m < 0.07) return [0, 1];
  const r = Math.min(0.2, m * 0.17);
  return [r, r > 0.1 ? 2 : 1];   // masses get a real rounded corner, small parts a chamfer
}
const _c = new THREE.Color();
const _m = new THREE.Matrix4();

/** Geometry builder: boxes (or any geometry) with colour + surface attributes, merged at the end. Local frame: y up. */
export class VB {
  constructor() { this.geos = []; this.stack = []; this.base = new THREE.Matrix4(); this.tris = 0; }
  push(m) { this.stack.push(this.base.clone()); this.base.multiply(m); return this; }
  pop() { this.base = this.stack.pop(); return this; }

  /** o: { c colour, t type, a, b, g glow, uv: [u0, v0, u1, v1] atlas rect for the faces (decals) } */
  add(geo, o = {}, m = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (geo !== g) geo.dispose();
    _m.copy(this.base); if (m) _m.multiply(m);
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3), surf = new Float32Array(n * 4);
    const seed = (Math.floor(((this.geos.length * 0.6180339887) % 1) * 50) + 6) / 64;   // per part, on the 1/64 grid the shader reads back (windows, panel tones)
    _c.set(o.c ?? '#ffffff').convertSRGBToLinear();
    for (let i = 0; i < n; i++) {
      col.set([_c.r, _c.g, _c.b], i * 3);
      surf.set([(o.t ?? 0) + seed, o._ab ? o._ab[i * 2] : o.a ?? 0, o._ab ? o._ab[i * 2 + 1] : o.b ?? 0, o.g ?? 0], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('surf', new THREE.BufferAttribute(surf, 4));
    if (o.uv) {   // remap the 0..1 face uvs into the atlas rect
      const uv = g.attributes.uv, [u0, v0, u1, v1] = o.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    this.tris += n / 3;
    this.geos.push(g);
    return this;
  }
  /**
   * A box w x h x d. For the grid types (panels, windows, paving) every face's uv is set in metres from its corner
   * and its cell size a x b is stretched a little so a whole number of cells fills the face (0: one cell).
   */
  _box(w, h, d, o) {
    const [r, rs] = bevelOf(w, h, d, o);
    if (r > 0.004) {
      const { g, uvm, face } = roundBox(w, h, d, r, rs);
      if (!GRID.has(o.t)) return [g, o];
      const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      const uv = g.attributes.uv, ab = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) {
        const [fw, fh] = dims[face[i]];
        uv.setXY(i, uvm[i * 2], uvm[i * 2 + 1]);
        ab[i * 2] = o.a ? fw / Math.max(1, Math.round(fw / o.a)) : fw;
        ab[i * 2 + 1] = o.b ? fh / Math.max(1, Math.round(fh / o.b)) : fh;
      }
      return [g, { ...o, _ab: ab }];
    }
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (!GRID.has(o.t)) return [g, o];
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // BoxGeometry's face order: ±x, ±y, ±z
    const uv = g.attributes.uv, ab = new Float32Array(uv.count * 2);
    for (let i = 0; i < uv.count; i++) {
      const [fw, fh] = dims[Math.floor(i / 6)];
      uv.setXY(i, uv.getX(i) * fw, uv.getY(i) * fh);
      ab[i * 2] = o.a ? fw / Math.max(1, Math.round(fw / o.a)) : fw;
      ab[i * 2 + 1] = o.b ? fh / Math.max(1, Math.round(fh / o.b)) : fh;
    }
    return [g, { ...o, _ab: ab }];
  }
  /** A box from its min/max corners. */
  bx(x0, x1, y0, y1, z0, z1, o) {
    const [g, oo] = this._box(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(g, oo);
  }
  /** A box turned about y round its centre. */
  rbox(x, y, z, w, h, d, ry, o) {
    const [g, oo] = this._box(w, h, d, o);
    return this.add(g, oo, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
  }
  cyl(x, y0, y1, z, r, o, seg = 10) {
    const g = new THREE.CylinderGeometry(r, r, y1 - y0, Math.max(seg, r > 0.12 ? 16 : r > 0.035 ? 10 : seg), 1);   // big round things stay round
    g.translate(x, (y0 + y1) / 2, z);
    return this.add(g, o);
  }
  /** A flat decal facing +z in its own frame (m places it), showing atlas rect `uv`. */
  decal(w, h, m, o) { return this.add(new THREE.PlaneGeometry(w, h), { ...o, t: S.DECAL }, m); }
  /** A full-colour sign from the atlas's lower half (transparent pixels cut out). */
  paint(w, h, m, o) { return this.add(new THREE.PlaneGeometry(w, h), { c: '#ffffff', ...o, t: S.PAINT }, m); }

  build() {
    const g = mergeGeometries(this.geos, false);
    for (const x of this.geos) x.dispose();
    this.geos = [];
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------ decal atlas (drawn once, white on clear)
const GLYPHS = {};
let atlas = null;
/** The decal atlas texture; GLYPHS[name] = [u0, v0, u1, v1]. */
export function decalAtlas() {
  if (atlas) return atlas;
  const W = 1024, H = 1536, c = document.createElement('canvas');   // y 0..512: white marks; 512..1536: full-colour signs
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.strokeStyle = '#fff';
  const FONT = '"Bahnschrift", "DIN Condensed", "Arial Narrow", "Roboto Condensed", sans-serif';
  const cell = (name, px, py, pw, ph, draw) => {
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); draw(px, py, pw, ph); x.restore();
    GLYPHS[name] = [px / W, 1 - (py + ph) / H, (px + pw) / W, 1 - py / H];
  };
  const big = (s) => (px, py, pw, ph) => {
    x.font = `600 ${ph * 1.18}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillText(s, px + pw / 2, py + ph * 0.995);
  };
  for (let i = 0; i <= 9; i++) cell('n' + i, i * 64, 0, 64, 128, big(String(i)));   // digits 64x128 each
  cell('chev', 640, 0, 64, 128, (px, py, pw, ph) => {   // ">" chevron
    x.lineWidth = 15; x.lineJoin = 'miter';
    x.beginPath(); x.moveTo(px + 12, py + 22); x.lineTo(px + pw - 12, py + ph / 2); x.lineTo(px + 12, py + ph - 22); x.stroke();
  });
  cell('plus', 704, 0, 64, 64, (px, py) => { x.fillRect(px + 29, py + 6, 6, 52); x.fillRect(px + 6, py + 29, 52, 6); });
  cell('arrow', 768, 0, 128, 64, (px, py) => {   // floor arrow
    x.beginPath(); x.moveTo(px + 8, py + 24); x.lineTo(px + 78, py + 24); x.lineTo(px + 78, py + 8); x.lineTo(px + 120, py + 32);
    x.lineTo(px + 78, py + 56); x.lineTo(px + 78, py + 40); x.lineTo(px + 8, py + 40); x.fill();
  });
  const label = (name, s, py) => cell(name, 0, py, 512, 64, (px, y0, pw, ph) => {
    x.font = `500 ${ph * 0.72}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText(s, px + 4, y0 + ph / 2 + 2);
  });
  label('lab1', 'S-384x / UNIT 05', 128);
  label('lab2', 'AVAILABLE 158', 192);
  label('lab3', 'F-03  LOAD 2.4t', 256);
  label('lab4', 'NO PARKING  0-24', 320);
  cell('bar', 512, 128, 256, 32, (px, py, pw, ph) => x.fillRect(px, py, pw, ph));
  cell('cup', 896, 128, 128, 128, (px, py) => {   // coffee cup with steam (the café sign)
    x.beginPath(); x.moveTo(px + 22, py + 62); x.lineTo(px + 92, py + 62); x.lineTo(px + 84, py + 108); x.lineTo(px + 30, py + 108); x.closePath(); x.fill();
    x.lineWidth = 9; x.beginPath(); x.arc(px + 94, py + 80, 12, -1.4, 1.4); x.stroke();
    x.fillRect(px + 16, py + 112, 82, 7);
    x.lineWidth = 6; x.lineCap = 'round';
    for (const sx of [42, 58, 74]) { x.beginPath(); x.moveTo(px + sx, py + 52); x.bezierCurveTo(px + sx - 9, py + 40, px + sx + 9, py + 30, px + sx, py + 14); x.stroke(); }
  });
  label('lab5', 'CAFE  OPEN 08-24', 384);
  cell('n7b', 512, 192, 128, 256, big('7'));
  cell('stripe', 640, 192, 128, 32, (px, py, pw, ph) => { for (let k = 0; k < pw; k += 32) x.fillRect(px + k, py, 18, ph); });
  cell('hatch', 768, 128, 128, 128, (px, py, pw, ph) => {   // diagonal hatch block
    x.lineWidth = 10;
    for (let k = -ph; k < pw; k += 26) { x.beginPath(); x.moveTo(px + k, py + ph); x.lineTo(px + k + ph, py); x.stroke(); }
  });
  paintSigns(x, cell, FONT);
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;   // the signs are colour; the marks only use alpha
  atlas.anisotropy = 4;
  return atlas;
}
export { GLYPHS };

// Full-colour signs in the atlas's lower half (y 512..1024): the street's clutter of vending fronts, capsule
// machines, posters, shop boards and stickers. Opaque where the sign is, clear where it is cut out (graffiti, van band).
const CJK = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Hiragino Sans", sans-serif';
function paintSigns(x, cell, FONT) {
  const R = (px, py, w, h, col, r = 0) => { x.fillStyle = col; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
  const T = (s, cx, cy, size, col, w = 700, font = CJK, align = 'center') => {
    x.font = `${w} ${size}px ${font}`; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, cx, cy);
  };
  const O = (cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
  const vert = (chars, cx, y0, step, size, col) => [...chars].forEach((ch, i) => T(ch, cx, y0 + i * step, size, col, 800));
  const BOTTLES = ['#E8473C', '#F2C230', '#3B8FD9', '#5FB86A', '#F29BB8', '#FFFFFF', '#8A5A3C', '#B9A7E0', '#F07A2A'];
  let k = 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);

  // vending fronts 128 x 256: a header, four shelves of bottles with price tags, the brand bar, coin slot, hatch
  const vend = (name, px, body, head, headText, brand) => cell(name, px, 512, 128, 256, () => {
    const y = 512;
    R(px, y, 128, 256, body);
    R(px + 6, y + 6, 116, 30, head, 4); T(headText, px + 64, y + 22, 15, body === '#FFFFFF' ? '#fff' : '#fff', 800, FONT);
    R(px + 8, y + 42, 112, 136, '#EEF2F4', 3);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const bx = px + 13 + c * 18, by = y + 48 + r * 33, col = BOTTLES[Math.floor(rnd() * BOTTLES.length)];
      R(bx + 2, by, 8, 4, '#cfd5d8', 1); R(bx, by + 4, 12, 18, col, 3);
      R(bx + 1, by + 10, 10, 5, rnd() > 0.5 ? '#ffffff' : '#2C2F33');
      R(bx, by + 25, 12, 4, rnd() > 0.8 ? '#E8473C' : '#2C2F33');
    }
    R(px + 8, y + 184, 112, 22, '#2C2F33', 3); T(brand, px + 64, y + 195, 14, '#fff', 800, CJK);
    R(px + 92, y + 212, 18, 24, '#C9CED2', 2); R(px + 99, y + 216, 4, 14, '#2C2F33');
    R(px + 12, y + 222, 70, 22, '#1E2124', 4);
  });
  vend('sgVend', 0, '#E0453A', '#B8322A', 'COLD  DRINK', '冷飲 120');
  vend('sgVend2', 128, '#F4F4F0', '#3B6FD9', 'REFILL WATER', '抹茶・咖啡');

  // capsule machines 96 x 128: a pastel body, a clear dome full of two-tone capsules, a price label, a knob
  const gacha = (name, px, py, body) => cell(name, px, py, 96, 128, () => {
    R(px, py, 96, 128, body);
    O(px + 48, py + 46, 36, '#ffffff'); O(px + 48, py + 46, 32, '#EAF4F8');
    for (let i = 0; i < 11; i++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 22, cx = px + 48 + Math.cos(a) * d, cy = py + 52 + Math.abs(Math.sin(a)) * d * 0.7;
      O(cx, cy, 8, BOTTLES[Math.floor(rnd() * BOTTLES.length)]);
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, 8, Math.PI, 0); x.fill();
    }
    R(px + 10, py + 86, 76, 14, '#ffffff', 2); T('¥200', px + 48, py + 93, 11, '#2C2F33', 800, FONT);
    O(px + 48, py + 113, 10, '#E9E9E4'); R(px + 38, py + 111, 20, 4, '#9A9C99', 1);
  });
  gacha('sgGachaA', 256, 512, '#F6A5C0'); gacha('sgGachaB', 352, 512, '#9FD3E6');
  gacha('sgGachaC', 256, 640, '#FFD86B'); gacha('sgGachaD', 352, 640, '#B9A7E0');

  // the café's vertical board 64 x 256
  cell('sgCafe', 448, 512, 64, 256, (px, py) => {
    R(px, py, 64, 256, '#A8BC72'); R(px + 5, py + 5, 54, 214, '#FAFAF5', 4);
    vert('咖啡・抹茶', px + 32, py + 32, 40, 32, '#2C2F33');
    R(px + 5, py + 224, 54, 27, '#2C2F33', 4); T('OPEN', px + 32, py + 238, 15, '#F2C230', 800, FONT);
  });
  // chalkboard A-frame 128 x 192
  cell('sgMenu', 512, 512, 128, 192, (px, py) => {
    R(px, py, 128, 192, '#B08D62'); R(px + 7, py + 7, 114, 178, '#2F4A3A', 3);
    T('今日推薦', px + 64, py + 30, 19, '#FAFAF5', 800);
    x.strokeStyle = '#FAFAF5'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 22, py + 46); x.lineTo(px + 106, py + 46); x.stroke();
    [['抹茶拿鐵', '85'], ['手沖單品', '120'], ['燕麥可頌', '60']].forEach(([a, b], i) => {
      T(a, px + 16, py + 66 + i * 24, 14, '#FAFAF5', 700, CJK, 'left'); T(b, px + 112, py + 66 + i * 24, 14, '#F2C230', 800, FONT, 'right');
    });
    x.lineWidth = 3; x.strokeStyle = '#F29BB8';   // a doodled cup
    x.beginPath(); x.moveTo(px + 44, py + 140); x.lineTo(px + 76, py + 140); x.lineTo(px + 72, py + 168); x.lineTo(px + 48, py + 168); x.closePath(); x.stroke();
    x.beginPath(); x.arc(px + 79, py + 150, 6, -1.3, 1.3); x.stroke();
    x.strokeStyle = '#9FD3E6'; for (const sx of [54, 64]) { x.beginPath(); x.moveTo(px + sx, py + 134); x.quadraticCurveTo(px + sx - 6, py + 126, px + sx, py + 118); x.stroke(); }
  });
  // posters 96 x 128
  cell('sgPosterA', 640, 512, 96, 128, (px, py) => {
    R(px, py, 96, 128, '#E8473C'); T('大特價', px + 48, py + 26, 24, '#ffffff', 900);
    T('50%', px + 48, py + 68, 36, '#FFE45C', 900, FONT); R(px, py + 98, 96, 30, '#ffffff'); T('OFF', px + 48, py + 113, 20, '#E8473C', 900, FONT);
  });
  cell('sgPosterB', 736, 512, 96, 128, (px, py) => {
    R(px, py, 96, 128, '#F4F1E8'); R(px, py, 96, 38, '#3B6FD9'); T('求人', px + 48, py + 20, 24, '#ffffff', 900);
    T('店員募集', px + 48, py + 54, 15, '#2C2F33', 800); T('時給 190', px + 48, py + 76, 14, '#E8473C', 800);
    x.fillStyle = '#9A9C99'; for (let i = 1; i < 6; i++) x.fillRect(px + i * 16, py + 96, 1.5, 32);
  });
  cell('sgPosterC', 832, 512, 96, 128, (px, py) => {
    R(px, py, 96, 128, '#F2C230');
    x.fillStyle = '#1E2124'; x.beginPath(); x.moveTo(px + 48, py + 14); x.lineTo(px + 84, py + 76); x.lineTo(px + 12, py + 76); x.closePath(); x.fill();
    T('!', px + 48, py + 54, 34, '#F2C230', 900, FONT); T('注意', px + 48, py + 102, 24, '#1E2124', 900);
  });
  cell('sgPosterD', 928, 512, 96, 128, (px, py) => {
    const g = x.createLinearGradient(px, py, px, py + 128); g.addColorStop(0, '#F29BB8'); g.addColorStop(1, '#7A4FD6');
    x.fillStyle = g; x.fillRect(px, py, 96, 128);
    O(px + 48, py + 52, 24, '#FFE45C'); T('LIVE', px + 48, py + 26, 24, '#ffffff', 900, FONT); T('12.24', px + 48, py + 100, 18, '#ffffff', 800, FONT);
  });
  // closed-lot boards
  cell('sgRent', 640, 640, 256, 96, (px, py) => {
    R(px, py, 256, 96, '#E8473C'); R(px + 5, py + 5, 246, 86, '#ffffff', 3);
    T('招租', px + 58, py + 48, 42, '#E8473C', 900);
    T('TENANT WANTED', px + 172, py + 32, 17, '#2C2F33', 700, FONT); T('0800-128-128', px + 172, py + 64, 20, '#2C2F33', 800, FONT);
  });
  cell('sgGraffiti', 896, 640, 128, 96, (px, py) => {   // clear background: the tag sits on the shutter
    x.font = `900 52px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#7A4FD6'; x.strokeText('RFL', px + 64, py + 46);
    x.fillStyle = '#F29BB8'; x.fillText('RFL', px + 64, py + 46);
    x.fillStyle = '#7A4FD6'; for (const [dx, h] of [[34, 22], [58, 34], [92, 16]]) x.fillRect(px + dx, py + 66, 4, h);
    O(px + 112, py + 18, 7, '#5FB86A');
  });
  cell('sgShopL', 0, 768, 384, 96, (px, py) => {
    R(px, py, 384, 96, '#F1ECDF'); R(px + 4, py + 4, 376, 88, '#F6F2E8', 2);
    O(px + 50, py + 48, 30, '#C8423A'); O(px + 50, py + 48, 20, '#F6F2E8'); T('青', px + 50, py + 49, 22, '#C8423A', 900);
    T('青葉電器行', px + 222, py + 42, 46, '#C8423A', 900);
    T('AOBA ELECTRIC  ·  SINCE 1987', px + 222, py + 79, 13, '#5A5D62', 700, FONT);
  });
  cell('sgAwn', 384, 768, 256, 48, (px, py) => {
    R(px, py, 256, 48, '#8FA25E'); T('REFILLIT  ·  COFFEE & MATCHA', px + 128, py + 25, 17, '#FAFAF5', 800, FONT);
  });
  // vertical pole boards 48 x 192
  cell('sgStreet', 640, 736, 48, 192, (px, py) => {
    R(px, py, 48, 192, '#2F5FB8'); x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.strokeRect(px + 4, py + 4, 40, 184);
    vert('抹茶通', px + 24, py + 34, 38, 30, '#ffffff'); T('3-7', px + 24, py + 166, 16, '#ffffff', 800, FONT);
  });
  cell('sgClinic', 688, 736, 48, 192, (px, py) => {
    R(px, py, 48, 192, '#3E9A5C'); R(px + 4, py + 4, 40, 22, '#ffffff', 2); T('✚', px + 24, py + 15, 15, '#3E9A5C', 900);
    vert('綠葉牙科', px + 24, py + 46, 32, 26, '#ffffff');
    R(px + 4, py + 166, 40, 22, '#E8473C', 2); T('→80m', px + 24, py + 177, 11, '#ffffff', 800, FONT);
  });
  cell('sgRecycle', 736, 736, 128, 64, (px, py) => {
    R(px, py, 64, 64, '#3B6FD9'); R(px + 64, py, 64, 64, '#F2C230');
    O(px + 32, py + 22, 11, '#1E2124'); O(px + 96, py + 22, 11, '#1E2124');
    T('瓶罐', px + 32, py + 48, 15, '#ffffff', 800); T('寶特瓶', px + 96, py + 48, 13, '#1E2124', 800);
  });
  cell('sgBoard', 864, 736, 128, 96, (px, py) => {   // corkboard with pinned notes
    R(px, py, 128, 96, '#8A6A44'); R(px + 5, py + 5, 118, 86, '#C99A5B', 2);
    [['#FFFFFF', 12, 12, 34, 44], ['#FFE45C', 52, 10, 30, 30], ['#9FD3E6', 88, 16, 30, 40], ['#F29BB8', 50, 48, 36, 36], ['#FFFFFF', 14, 60, 30, 26]]
      .forEach(([c, a, b, w, h]) => { R(px + a, py + b, w, h, c); O(px + a + w / 2, py + b + 3, 3, '#E8473C'); x.fillStyle = '#9A9C99'; for (let l = 10; l < h - 4; l += 6) x.fillRect(px + a + 4, py + b + l, w - 8, 1.5); });
  });
  // the café's delivery van band 256 x 96 (clear above and below the band), neon, plate, crate
  cell('sgVan', 0, 864, 256, 96, (px, py) => {
    R(px, py + 22, 256, 52, '#FAFAF5', 6);
    T('Refillit', px + 108, py + 44, 30, '#5E7330', 900, FONT); T('COFFEE  DELIVERY', px + 108, py + 66, 11, '#2C2F33', 800, FONT);
    O(px + 214, py + 48, 18, '#A8BC72'); R(px + 205, py + 42, 18, 14, '#FAFAF5', 2);
  });
  cell('sgOpen', 256, 864, 128, 64, (px, py) => {
    R(px, py, 128, 64, '#1E2124', 8);
    x.shadowColor = '#FF6FA8'; x.shadowBlur = 10; T('OPEN', px + 64, py + 33, 38, '#FF8DBB', 900, FONT); x.shadowBlur = 0;
  });
  cell('sgPlate', 384, 864, 96, 48, (px, py) => {
    R(px, py, 96, 48, '#2E6B3A'); R(px + 3, py + 3, 90, 42, '#FAFAF5', 3); T('抹 12-34', px + 48, py + 25, 20, '#2E6B3A', 900);
  });
  cell('sgBill', 512, 928, 512, 96, (px, py) => {   // the rooftop banner
    R(px, py, 512, 96, '#FAFAF5'); R(px, py, 512, 10, '#8FA25E'); R(px, py + 86, 512, 10, '#8FA25E');
    R(px + 14, py + 20, 92, 56, '#E8473C', 6); T('期間限定', px + 60, py + 48, 22, '#ffffff', 900);
    T('抹茶季', px + 196, py + 48, 50, '#5E7330', 900); T('MATCHA SEASON', px + 376, py + 36, 26, '#2C2F33', 900, FONT);
    T('Refillit · 85 起', px + 376, py + 66, 18, '#8FA25E', 800);
    O(px + 482, py + 48, 22, '#A8BC72'); R(px + 471, py + 40, 22, 18, '#FAFAF5', 3);
  });
  cell('sgCrate', 480, 864, 64, 48, (px, py) => {
    R(px, py, 64, 48, '#C8423A'); R(px + 20, py + 6, 24, 8, '#3a1512', 3); T('REFILL', px + 32, py + 32, 13, '#ffffff', 900, FONT);
  });

  // ---- second batch (y 1024..1536): the denser corner -----------------------------------------------------------
  cell('sgTenant', 0, 1024, 64, 256, (px, py) => {   // a building's tenant board, one plate per floor
    R(px, py, 64, 256, '#3a3d42');
    [['5F', '牙材行', '#F4F1E8', '#2C2F33'], ['4F', '瑜伽', '#B9A7E0', '#2C2F33'], ['3F', '補習班', '#3B6FD9', '#fff'],
      ['2F', '美甲', '#F6A5C0', '#2C2F33'], ['1F', 'Refillit', '#A8BC72', '#2C2F33']].forEach(([f, n, bg, fg], i) => {
      const y = py + 4 + i * 50;
      R(px + 4, y, 56, 46, bg, 2); T(f, px + 32, y + 13, 12, fg, 800, FONT); T(n, px + 32, y + 32, n.length > 4 ? 10 : 13, fg, 900);
    });
  });
  cell('sgSlow', 64, 1024, 128, 128, (px, py) => {   // road paint, clear around the glyph
    x.font = `900 118px ${CJK}`; x.fillStyle = '#F2F2EC'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('慢', px + 64, py + 68);
  });
  cell('sgBusStop', 192, 1024, 64, 128, (px, py) => {
    O(px + 32, py + 32, 30, '#ffffff'); O(px + 32, py + 32, 26, '#3B6FD9');
    R(px + 18, py + 18, 28, 22, '#ffffff', 4); R(px + 21, py + 22, 22, 8, '#3B6FD9', 1); O(px + 24, py + 42, 3.5, '#ffffff'); O(px + 40, py + 42, 3.5, '#ffffff');
    R(px + 4, py + 68, 56, 56, '#ffffff', 3); T('公車', px + 32, py + 80, 13, '#3B6FD9', 900);
    T('21  307', px + 32, py + 98, 12, '#2C2F33', 800, FONT); T('抹茶通', px + 32, py + 114, 11, '#2C2F33', 800);
  });
  cell('sgAdBus', 256, 1024, 128, 192, (px, py) => {   // the shelter's back-lit ad
    const g = x.createLinearGradient(px, py, px, py + 192); g.addColorStop(0, '#FFD3E0'); g.addColorStop(1, '#F6A5C0'); x.fillStyle = g; x.fillRect(px, py, 128, 192);
    T('新品', px + 64, py + 24, 18, '#E8473C', 900); T('草莓拿鐵', px + 64, py + 50, 22, '#7A2E4A', 900);
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(px + 38, py + 78); x.lineTo(px + 90, py + 78); x.lineTo(px + 82, py + 150); x.lineTo(px + 46, py + 150); x.closePath(); x.fill();
    R(px + 42, py + 106, 44, 40, '#F29BB8'); O(px + 64, py + 78, 26, '#ffffff'); O(px + 64, py + 70, 9, '#E8473C');
    T('Refillit', px + 64, py + 172, 16, '#7A2E4A', 900, FONT);
  });
  cell('sgCabinet', 384, 1024, 96, 128, (px, py) => {   // utility cabinet door with its warning and stuck flyers
    R(px, py, 96, 128, '#B9BDB8'); x.strokeStyle = '#8E928E'; x.lineWidth = 2; x.strokeRect(px + 6, py + 6, 84, 116);
    x.fillStyle = '#F2C230'; x.beginPath(); x.moveTo(px + 48, py + 14); x.lineTo(px + 66, py + 44); x.lineTo(px + 30, py + 44); x.closePath(); x.fill();
    T('⚡', px + 48, py + 34, 14, '#1E2124', 900); T('高壓危險', px + 48, py + 56, 12, '#1E2124', 900);
    R(px + 12, py + 70, 30, 36, '#FFFFFF'); R(px + 50, py + 76, 34, 26, '#FFE45C'); R(px + 20, py + 108, 54, 10, '#E8473C');
    x.fillStyle = '#9A9C99'; for (let l = 76; l < 102; l += 5) x.fillRect(px + 15, py + l, 24, 1.5);
  });
  cell('sgShop7', 480, 1024, 384, 48, (px, py) => {
    R(px, py, 384, 48, '#2F6FD0'); O(px + 26, py + 24, 16, '#ffffff'); O(px + 26, py + 24, 10, '#2F6FD0'); O(px + 26, py + 24, 5, '#9FD3E6');
    T('小島自助洗衣', px + 148, py + 25, 28, '#ffffff', 900); T('COIN LAUNDRY 24H', px + 300, py + 25, 15, '#FFE45C', 900, FONT);
  });
  cell('sgTraffic', 864, 1024, 64, 128, (px, py) => {   // pedestrian signal head: red man lit, green dark
    R(px, py, 64, 128, '#1E2124', 4); R(px + 6, py + 6, 52, 54, '#2a1514', 3); R(px + 6, py + 68, 52, 54, '#13201a', 3);
    x.fillStyle = '#FF4A3D'; O(px + 32, py + 16, 6, '#FF4A3D'); x.fillStyle = '#FF4A3D'; x.fillRect(px + 26, py + 24, 12, 18); x.fillRect(px + 26, py + 42, 5, 14); x.fillRect(px + 33, py + 42, 5, 14);
    O(px + 32, py + 78, 6, '#2f5a43'); x.fillStyle = '#2f5a43'; x.fillRect(px + 26, py + 86, 12, 16); x.fillRect(px + 22, py + 102, 6, 14); x.fillRect(px + 36, py + 102, 6, 14);
  });
  cell('sgPush', 928, 1024, 48, 96, (px, py) => {
    R(px, py, 48, 96, '#F2C230', 4); O(px + 24, py + 22, 10, '#E8473C'); O(px + 24, py + 22, 6, '#ff8a80');
    vert('按鈕式', px + 24, py + 46, 16, 13, '#1E2124');
  });
  cell('sgFlyers', 0, 1280, 192, 128, (px, py) => {   // a cluster of stuck flyers and stickers, clear between them
    [['#FFFFFF', 4, 8, 50, 66, '-8°'], ['#FFE45C', 48, 30, 44, 54, 0], ['#9FD3E6', 96, 6, 46, 62, 0], ['#F29BB8', 136, 40, 50, 60, 0], ['#FFFFFF', 70, 70, 40, 52, 0]]
      .forEach(([c, a, b, w, h]) => { R(px + a, py + b, w, h, c, 1); x.fillStyle = '#5A5D62'; for (let l = 10; l < h - 6; l += 7) x.fillRect(px + a + 5, py + b + l, w - 10, 2); });
    T('急售', px + 29, py + 20, 14, '#E8473C', 900); T('家教', px + 70, py + 42, 13, '#2C2F33', 900); T('租屋', px + 119, py + 18, 13, '#2C2F33', 900);
    O(px + 170, py + 110, 14, '#5FB86A'); T('☺', px + 170, py + 111, 18, '#ffffff', 900);
  });
  cell('sgWashers', 192, 1280, 256, 96, (px, py) => {   // the laundry seen through its glass: two rows of round doors
    R(px, py, 256, 96, '#DDE5EA');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
      const cx = px + 26 + i * 51, cy = py + 24 + j * 48;
      R(cx - 22, cy - 22, 44, 44, '#F4F6F8', 3); O(cx, cy + 2, 15, '#7E8B94'); O(cx, cy + 2, 11, ['#9FD3E6', '#F6A5C0', '#FFD86B', '#B9A7E0', '#5FB86A'][(i + j * 2) % 5]);
      R(cx - 16, cy - 19, 18, 4, '#2C2F33', 1);
    }
  });
  cell('sgNews', 448, 1280, 96, 96, (px, py) => {   // free-paper box
    R(px, py, 96, 96, '#E8473C'); R(px + 8, py + 8, 80, 30, '#ffffff', 2); T('免費刊物', px + 48, py + 23, 15, '#E8473C', 900);
    R(px + 10, py + 46, 76, 40, '#FFE45C', 2); T('TAKE ONE', px + 48, py + 66, 14, '#2C2F33', 900, FONT);
  });
  cell('sgParking', 544, 1280, 64, 128, (px, py) => {
    R(px, py, 64, 128, '#ffffff', 4); R(px + 4, py + 4, 56, 64, '#2F5FB8', 3); T('P', px + 32, py + 38, 50, '#ffffff', 900, FONT);
    T('收費', px + 32, py + 84, 16, '#2F5FB8', 900); T('8-20', px + 32, py + 108, 15, '#2C2F33', 800, FONT);
  });
}

// ------------------------------------------------------------------ the material
export const VERT_DECL = `attribute vec4 surf;
varying vec4 vSurf; varying vec3 vLP; varying vec3 vLN; varying vec3 vUpV; varying vec3 vWP;
`;
export const VERT_BODY = `
  vSurf = surf; vLP = position; vLN = normal;
  vUpV = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
  vWP = (modelMatrix * vec4(position, 1.0)).xyz;
`;
export const FRAG_DECL = `uniform float uNight; uniform float uTime; uniform float uLift; uniform sampler2D tDecal;
varying vec4 vSurf; varying vec3 vLP; varying vec3 vLN; varying vec3 vUpV; varying vec3 vWP;
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), u.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ return vn(p) * 0.55 + vn(p * 2.1 + 7.3) * 0.3 + vn(p * 4.3 + 1.7) * 0.15; }
// distance (in metres) to the nearest edge of a w x h grid cell, and the cell id
vec2 cellOf(vec2 p, vec2 sz, out vec2 id){ id = floor(p / sz); vec2 f = fract(p / sz) * sz; return min(f, sz - f); }
`;
// runs after emissivemap_fragment: diffuseColor holds the vertex colour, normal is in view space
export const FRAG_BODY = `
{
  float T = floor(vSurf.x + 0.001), seed = floor(fract(vSurf.x + 0.001) * 64.0) / 64.0;   // quantised: the hashes below amplify interpolation jitter into speckle
  vec3 N = normalize(vLN);
  bool side = abs(N.y) < 0.5;
  // 2D coordinates on the face: (along, up) on walls, (x, z) on tops
  vec2 q = side ? vec2(abs(N.x) > abs(N.z) ? vLP.z * sign(N.x) * -1.0 : vLP.x * sign(N.z), vLP.y) : vLP.xz;
  float faceId = dot(floor(N + 1.5), vec3(1.0, 3.0, 9.0));   // N is -1, 0 or 1 per axis: +1.5 keeps floor() off the edge
  vec3 base = diffuseColor.rgb;
  float glow = vSurf.w;
  float grime = side ? mix(0.8, 1.0, smoothstep(0.0, 1.4, vWP.y)) : 1.0;   // contact darkening along the ground
  if (T == 1.0) {          // PANEL: facade panels, a x b metres, each its own tone, thin grooves, faint streaks
    vec2 id; vec2 e = cellOf(vUv, vSurf.yz, id);
    float seam = 1.0 - smoothstep(0.012, 0.035, min(e.x, e.y));
    float tone = h12(id + faceId * 7.1 + seed * 53.1);
    base *= 0.93 + 0.11 * tone;
    float dirt = smoothstep(0.55, 0.8, fbm(vec2(q.x * 1.7, q.y * 0.35))) * 0.06;   // long vertical weather streaks
    base *= 1.0 - dirt;
    base = mix(base, base * 0.62, seam * (side ? 1.0 : 0.6));
  } else if (T == 2.0) {   // CONC: rough concrete
    float n = vn(q * 6.0) * 0.06 + vn(q * 1.6) * 0.07 - 0.06;
    base *= 1.0 + n;
    base *= 1.0 - step(0.93, h12(floor(q * 14.0))) * 0.07;
  } else if (T == 3.0) {   // WIN: panes a x b; each pane lit (warm room) or dark glass with the sky in it
    vec2 id; vec2 e = cellOf(vUv, vSurf.yz, id);
    vec2 f = fract(vUv / vSurf.yz);
    float frame = 1.0 - smoothstep(0.03, 0.05, min(e.x, e.y));
    float era = floor(uTime / 140.0 + h12(id + seed * 13.0) * 7.0);   // now and then a room's light goes on or off
    float r = h12(id + faceId * 3.7 + seed * 91.7 + era * 0.37);
    float lit = max(step(mix(0.62, 0.38, uNight), r), step(0.5, glow));   // glow >= 0.5: always lit (shopfronts)
    glow = 0.0;
    // dark glass: sky gradient + a diagonal glint
    vec3 glass = mix(vec3(0.03, 0.045, 0.06), vec3(0.20, 0.27, 0.32), smoothstep(0.0, 1.0, f.y));
    glass += vec3(0.18) * step(0.86, fract((q.x + q.y) * 0.45)) * (1.0 - uNight);
    // a lit room: warm, brighter low (the floor's bounce), a blind pulled down a random way
    float blind = 0.55 + 0.4 * h12(id + 9.0);
    vec3 room = mix(vec3(1.0, 0.70, 0.38), vec3(1.0, 0.83, 0.58), smoothstep(0.0, 0.7, f.y));
    room = mix(room, vec3(0.96, 0.9, 0.78), step(blind, f.y) * 0.85);
    room *= 0.85 + 0.15 * step(0.5, fract(f.x * 2.0 + h12(id) ));
    base = mix(glass, room * 0.55, lit);
    glow += lit * mix(0.35, 1.25, uNight);
    base = mix(base, vec3(0.06, 0.065, 0.07), frame);
    glow *= 1.0 - frame;
  } else if (T == 4.0) {   // STEEL: brushed, a little lighter on the top edges
    base *= 0.94 + 0.08 * vn(vec2(q.x * 40.0, q.y * 2.0));
  } else if (T == 5.0 || T == 6.0) {   // LOUVRE (a: slat pitch) / SHUTTER (fine ribs): horizontal ribs in the normal
    float pitch = T == 5.0 ? max(vSurf.y, 0.05) : 0.09;
    float ph = fract(q.y / pitch);
    normal = normalize(normal + vUpV * (ph - 0.5) * (T == 5.0 ? 1.6 : 0.9));
    base *= T == 5.0 ? (0.75 + 0.35 * smoothstep(0.1, 0.9, ph)) : (0.9 + 0.1 * smoothstep(0.0, 0.5, abs(ph - 0.5)));
    if (T == 6.0) {   // rust creeping up from the bottom rail, a few dents
      float rust = smoothstep(0.55, 0.75, fbm(vec2(q.x * 2.0, q.y * 5.0))) * (1.0 - smoothstep(0.0, 0.9, vWP.y));
      base = mix(base, vec3(0.42, 0.27, 0.18), rust * 0.5);
    }
  } else if (T == 7.0) {   // PAVE: slabs a x b with joints, each a little different
    vec2 id; vec2 e = cellOf(vUv, vSurf.yz, id);
    base *= 0.95 + 0.07 * h12(id) + vn(q * 7.0) * 0.04;
    float ppx = max(max(fwidth(vUv.x), fwidth(vUv.y)), 1e-4), jw = max(0.012, ppx * 0.6);   // joints never thinner than a pixel
    base = mix(base, base * 0.72, 1.0 - smoothstep(jw, jw + max(0.018, ppx), min(e.x, e.y)));
  } else if (T == 8.0) {   // HAZARD: diagonal yellow / black, worn
    float s = step(0.5, fract((q.x + q.y) * 1.6));
    vec3 c = mix(vec3(0.93, 0.72, 0.08), vec3(0.05, 0.05, 0.055), s);
    float wear = smoothstep(0.62, 0.72, fbm(q * vec2(3.0, 9.0)));
    base = mix(c, c * 0.6 + 0.25, wear * 0.6);
  } else if (T == 9.0) {   // LEAF: clumped tone
    base *= 0.8 + 0.4 * vn(vLP.xy * 5.0 + vLP.z * 3.0);
  } else if (T == 10.0) {  // DECAL: ink colour where the atlas has a mark
    float a = texture2D(tDecal, vUv).a;
    if (a < 0.5) discard;
  } else if (T == 12.0) {  // PAINT: a full-colour sign; its glow (neon, back-lit boxes) comes up after dusk
    vec4 t = texture2D(tDecal, vUv);
    if (t.a < 0.5) discard;
    base *= t.rgb;
    glow *= mix(0.12, 1.0, uNight);
    if (glow > 1.0) {   // neon: a steady hum with the odd stutter
      float st = step(0.94, h12(vec2(floor(uTime * 9.0), seed * 37.0))) * step(0.6, h12(vec2(floor(uTime * 0.7), seed)));
      glow *= (0.92 + 0.08 * sin(uTime * 31.0)) * (1.0 - 0.85 * st);
    }
  }
  else if (T >= 13.0 && T <= 18.0) {
  // the hand-made surfaces read at any distance: lines are never thinner than one pixel (px: metres per pixel),
  // fine grain fades out before it turns to noise, and the broad tones get stronger as the view pulls back
  float px = max(max(fwidth(q.x), fwidth(q.y)), 1e-4), far = smoothstep(0.008, 0.035, px), fine = 1.0 - smoothstep(0.006, 0.02, px);
  #define LINE(e, w) (1.0 - smoothstep(max(w, px * 0.6), max(w, px * 0.6) + px, e))
  if (T == 13.0) {   // WOOD: grain along the plank, a seam every a metres across it (b = 1: the grain runs up the face)
    vec2 g = vSurf.z > 0.5 ? q.yx : q;
    float pw = vSurf.y, pid = pw > 0.0 ? floor(g.y / pw) : 0.0, off = h12(vec2(pid, seed * 17.0)) * 9.0;
    float grain = vn(vec2(g.x * 1.6 + off, g.y * 34.0 + off)) * 0.65 + vn(vec2(g.x * 0.5 + off, g.y * 80.0)) * 0.35;
    float figure = smoothstep(0.4, 0.5, fract(grain * 2.6 + g.y * 3.0 + vn(g * 0.8) * 1.5));
    float tone = h12(vec2(pid, seed * 3.1 + 1.0));
    base *= 0.9 + mix(0.12, 0.26, far) * (tone - 0.35) + ((grain - 0.5) * 0.18 - figure * 0.06) * mix(0.35, 1.0, fine);
    base *= 1.0 + far * 0.08 * (vn(vec2(g.x * 0.9 + off, pid)) - 0.5) * 2.0;   // long streaks down each plank
    if (pw > 0.0) {
      float e = min(fract(g.y / pw), 1.0 - fract(g.y / pw)) * pw;
      float u = fract((g.x + off * 0.31) / 1.8), j = min(u, 1.0 - u) * 1.8;   // butt joints, staggered per plank
      base = mix(base, base * 0.55, max(LINE(e, 0.004), LINE(j, 0.003) * 0.8));
    }
  } else if (T == 14.0) {   // TILE: glazed a x b tiles in running bond, pale grout, a glint on the glaze
    vec2 sz = vec2(max(vSurf.y, 0.04), max(vSurf.z, 0.03)), p = q;
    p.x += mod(floor(p.y / sz.y), 2.0) * sz.x * 0.5;
    vec2 id; vec2 e = cellOf(p, sz, id); float ed = min(e.x, e.y);
    base *= 0.93 + mix(0.09, 0.16, far) * h12(id + seed * 9.0);
    base += base * 0.12 * (1.0 - smoothstep(0.004, 0.02, ed)) * fine;
    base += vec3(0.07) * step(0.9, fract((q.x - q.y * 0.6) * 0.7));
    base = mix(base, vec3(0.74, 0.74, 0.71), LINE(ed, 0.0025) * mix(1.0, 0.75, far));
  } else if (T == 15.0) {   // CANVAS: a coarse weave up close, faded patches from afar
    base *= 0.96 + 0.04 * sin(q.x * 150.0) * sin(q.y * 150.0) * fine + (vn(q * 2.5) - 0.5) * mix(0.1, 0.18, far);
  } else if (T == 16.0) {   // PEG: pegboard, a hole every a metres (from afar: a dotted tone)
    float sp = max(vSurf.y, 0.03); vec2 f = fract(q / sp) - 0.5;
    float hole = 1.0 - smoothstep(0.16, 0.24 + px / sp, length(f));
    base = mix(base * (0.96 + 0.06 * vn(q * 8.0)), base * 0.3, mix(hole, 0.16, far));
  } else if (T == 17.0) {   // PLASTER: hand-trowelled swirls, warm patches, a hairline crack now and then
    float sw = fbm(q * 1.4 + vec2(fbm(q * 2.6), fbm(q * 2.6 + 4.0)) * 1.6);
    base *= 0.9 + mix(0.12, 0.2, far) * sw;
    base *= 1.0 + far * 0.1 * (vn(q * 0.6 + 2.0) - 0.5);   // big damp patches
    float cr = abs(vn(q * vec2(2.2, 3.4) + 11.0) - 0.5) / 3.0;
    base *= 1.0 - LINE(cr, 0.0035) * 0.22 * step(0.6, vn(q * 0.7 + 3.0));
  } else {   // TERRAZZO: chips of matcha, berry, coffee and foam set in a pale ground (bigger chips from afar)
    float sc = mix(24.0, 13.0, far);
    vec2 c = floor(q * sc), f = fract(q * sc) - 0.5 + (vec2(h12(c + 1.3), h12(c + 7.7)) - 0.5) * 0.5;
    float r = h12(c + seed * 5.0), chip = step(0.7, r) * (1.0 - smoothstep(0.16, 0.26, length(f * vec2(1.0, 0.7 + 0.6 * h12(c)))));
    vec3 cc = r > 0.93 ? vec3(0.42, 0.55, 0.2) : r > 0.86 ? vec3(0.8, 0.32, 0.36) : r > 0.78 ? vec3(0.3, 0.17, 0.1) : vec3(0.95, 0.93, 0.88);
    base = mix(base * (0.95 + 0.07 * vn(q * 9.0)), cc, chip);
  }
  #undef LINE
  } else if (T == 19.0) {   // ASPHALT: aggregate, patched squares, tar snakes, an oil stain or two
    float px = max(max(fwidth(q.x), fwidth(q.y)), 1e-4), far = smoothstep(0.008, 0.035, px);
    base *= 0.9 + 0.08 * h12(floor(q * mix(55.0, 18.0, far))) + vn(q * 3.5) * mix(0.07, 0.12, far);
    base *= 1.0 - step(0.8, h12(floor(q / 1.9) + 4.0)) * mix(0.09, 0.15, far);
    float tw = max(0.012, px * 0.25);   // tar snakes stay at least a pixel wide
    base *= 1.0 - (1.0 - smoothstep(tw, tw + px * 0.25, abs(vn(q * 0.8 + 5.0) - 0.5))) * 0.4;
    base *= 1.0 - smoothstep(0.78, 0.92, vn(q * 0.55 + 21.0)) * 0.3;
  }
  if (T == 0.0 && glow > 1.4) glow *= 0.72 + 0.28 * sin(uTime * 2.2 + h12(floor(vWP.xz * 4.0)) * 6.28);   // string bulbs twinkle
  base *= grime;
  diffuseColor.rgb = base;
  // the café's sun stands behind the lots: lift every face by a share of its own colour, plus its own glow
  totalEmissiveRadiance += base * uLift * (1.0 - 0.7 * uNight) + base * glow;   // the lift fades at night, so the lit panes carry it
}
`;

/** One material for a whole building. `lift`: emissive share of the colour (the lots face away from the sun). */
export function vbMaterial({ lift = 0.4 } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: null });
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, VB_U, { uLift: { value: lift }, tDecal: { value: decalAtlas() } });
    sh.vertexShader = VERT_DECL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY);
    sh.fragmentShader = FRAG_DECL + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + FRAG_BODY);
  };
  m.customProgramCacheKey = () => 'vbuild1';
  return m;
}
