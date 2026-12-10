// Street life for the trial diorama (v3, 2026-12-07). The second B站 reference (BV1N6Jy6pE7K, the isometric pixel
// street corner) showed the gap: not the shading but the DENSITY and COLOUR of small told things. So: the café's
// awning, vertical board, neon and chalk A-frame; a red vending machine and a stack of capsule machines with a cat
// asleep on top; crates of bottles, boxes, an extinguisher, cones, a bike, recycling bins; posters, a shop board, a
// tenant sign and a tag on the closed lot; boards on the pole and its hazard sleeve; tactile paving; string lights;
// the café's delivery van at the kerb. All in the same one mesh; the colour comes from the atlas's sign half.
import * as THREE from 'three';
import { S, GLYPHS, roundBox } from './vbuild.js';

const C = {
  dark: '#2C2F33', steel: '#4A4F55', red: '#D9483B', orange: '#F07A2A', white: '#F4F1E8', kraft: '#C9A06A',
  matcha: '#A8BC72', matchaDk: '#8FA25E', cream: '#F1EBDD', teal: '#4FB3A9', leaf: '#5E8C3A', leafB: '#79A64A',
  terracotta: '#C6764A', lav: '#B9A7E0', wood: '#B08D62', bulb: '#FFE2A8',
};
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
const M = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s);
const local = (m, x, y, z) => m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));

/** Adds the props into an open VB `v` for the lot Lw x Ld (the frame of buildFunctionalShop / buildDiorama). */
export function addStreetLife(v, Lw, Ld) {
  const FH = 3.2, G = GLYPHS, W = Lw / 2, zf = Ld / 2 - 3.5, zA = zf - 0.6, zR = Ld / 2, sk = zR - 0.7;
  const paint = (name, w, h, m, g = 0) => v.paint(w, h, m, { uv: G[name], g });
  const box = (x0, x1, y0, y1, z0, z1, c, t = 0, o = {}) => v.bx(x0, x1, y0, y1, z0, z1, { c, t, ...o });
  const geo = (g, c, m, o = {}) => v.add(g, { c, ...o }, m);
  const rod = (a, b, r, c, seg = 5) => {   // a cylinder from point a to point b
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    v.add(g, { c, t: S.STEEL }, new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, _s));
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const RB = (w, h, d, r, s = 2) => roundBox(w, h, d, r, s).g;   // a soft box for loose props
  const steel = { c: C.steel, t: S.STEEL };

  // ---- the café front -------------------------------------------------------------------------------------------
  // striped awning over the matcha entrance, with its lettered valance
  const ax0 = 1.1, ax1 = 3.8, n = 6, tilt = 0.38;
  // the canvas bellies: four pieces down the slope, each a little steeper, every stripe a touch different
  let vz = zf + 0.5 - 0.55 * Math.cos(tilt), vy = 2.56 + 0.55 * Math.sin(tilt);
  for (let k = 0; k < 4; k++) {
    const L = 1.1 / 4, a = tilt - 0.13 + 0.09 * k, cz = vz + Math.cos(a) * L / 2, cy = vy - Math.sin(a) * L / 2;
    for (let i = 0; i < n; i++) {
      const w = (ax1 - ax0) / n, x = ax0 + w * (i + 0.5), dip = Math.sin(((i + 0.5) / n) * Math.PI) * 0.015 * k;
      geo(new THREE.BoxGeometry(w, 0.05, L + 0.01), i % 2 ? C.white : C.matcha, M(x, cy - dip, cz, 0, a));
    }
    vz += Math.cos(a) * L; vy -= Math.sin(a) * L;
  }
  box(ax0, ax1, vy - 0.32, vy, vz - 0.02, vz, C.matchaDk);
  paint('sgAwn', ax1 - ax0, 0.3, M((ax0 + ax1) / 2, vy - 0.16, vz + 0.004));
  for (const x of [ax0 + 0.05, ax1 - 0.05]) rod(V(x, 2.95, zf), V(x, vy, vz - 0.05), 0.02, C.steel);
  // a blade board standing out of the white mass's front corner, back-lit at night
  box(-4.98, -4.86, 3.55, 6.15, zA + 0.05, zA + 0.72, C.matcha);
  for (const s of [1, -1]) paint('sgCafe', 0.6, 2.4, M(-4.92 + s * 0.065, 4.85, zA + 0.385, s * Math.PI / 2), 0.9);
  for (const y of [3.75, 5.95]) box(-4.95, -4.89, y - 0.04, y + 0.04, zA, zA + 0.1, C.steel);
  // neon in the shop glass, the chalk A-frame on the walk
  paint('sgOpen', 0.86, 0.43, M(-1.0, 1.85, zA - 1.18), 1.6);
  for (const s of [1, -1]) {
    const m = M(0.9, 0.5, zf + 1.1 + s * 0.12, s > 0 ? 0 : Math.PI, -0.2);
    geo(new THREE.BoxGeometry(0.66, 1.0, 0.04), C.wood, m);
    paint('sgMenu', 0.6, 0.9, local(m, 0, 0, 0.022));
  }
  // a fig in a terracotta pot by the door, an extinguisher by the column
  v.cyl(0.55, 0, 0.5, zA - 0.7, 0.24, { c: C.terracotta, t: S.CONC }, 12);
  v.cyl(0.55, 0.5, 1.2, zA - 0.7, 0.03, { c: '#6B4E36' }, 5);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(0.26 - i * 0.015, 0); g.scale(1, 0.8, 1); g.rotateY(i * 1.7);
    geo(g, i % 2 ? C.leaf : C.leafB, M(0.55 + Math.cos(i * 2.1) * 0.18, 0.95 + i * 0.16, zA - 0.7 + Math.sin(i * 2.1) * 0.18), { t: S.LEAF });
  }
  v.cyl(-4.3, 0, 0.55, zA + 0.25, 0.09, { c: C.red }, 10);
  v.cyl(-4.3, 0.55, 0.64, zA + 0.25, 0.04, { c: C.dark }, 6);

  // AC units hung on the white front with their pipes, the rooftop banner on the steel frame
  for (const y of [FH + 0.25, 2 * FH + 0.25]) {
    box(-1.78, -0.98, y, y + 0.58, zA, zA + 0.34, '#E4E4DE', S.CONC, { round: 0.07 });
    geo(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 14).rotateX(Math.PI / 2), '#3a3d42', M(-1.42, y + 0.29, zA + 0.345));
    box(-1.0, -0.95, y + 0.08, y + 0.14, zA + 0.05, zA + 0.15, C.steel);
    v.cyl(-0.9, 0.2, y + 0.12, zA + 0.08, 0.035, { c: '#E4E4DE' }, 6);
  }
  box(-4.86, 0.86, 11.15, 12.3, zA - 0.12, zA - 0.08, C.white);
  paint('sgBill', 5.6, 1.05, M(-2.0, 11.72, zA - 0.075), 0.6);

  // ---- vending corner by the closed lot -----------------------------------------------------------------------
  // the old white machine gets its colour front, boxes on its top
  paint('sgVend2', 0.84, 1.68, M(-6.4, 0.93, zf - 0.4 + 0.025), 0.6);
  v.rbox(-6.45, 2.08, zf - 0.75, 0.72, 0.46, 0.56, 0.18, { c: C.kraft });
  v.rbox(-6.25, 2.45, zf - 0.8, 0.42, 0.28, 0.4, -0.35, { c: '#D8B47E' });
  // capsule machines, two by two, with a cat asleep on top
  const gz0 = zf - 0.55, gz1 = zf - 0.1;
  box(-5.86, -4.74, 0, 0.14, gz0 - 0.02, gz1 + 0.02, C.dark);
  [['sgGachaA', -5.57, 0.14, '#F6A5C0'], ['sgGachaB', -5.03, 0.14, '#9FD3E6'], ['sgGachaC', -5.57, 0.88, '#FFD86B'], ['sgGachaD', -5.03, 0.88, C.lav]]
    .forEach(([name, x, y, c]) => { box(x - 0.26, x + 0.26, y, y + 0.72, gz0, gz1, c, 0, { round: 0.07 }); paint(name, 0.5, 0.66, M(x, y + 0.36, gz1 + 0.004)); });
  const cat = '#26272B';
  { const g = new THREE.SphereGeometry(0.2, 10, 6); g.scale(1.35, 0.68, 1); geo(g, cat, M(-5.32, 1.74, (gz0 + gz1) / 2)); }
  geo(new THREE.SphereGeometry(0.12, 8, 6), cat, M(-5.06, 1.8, (gz0 + gz1) / 2 + 0.06));
  for (const s of [-1, 1]) geo(new THREE.ConeGeometry(0.045, 0.09, 4), cat, M(-5.03 + s * 0.03, 1.93, (gz0 + gz1) / 2 + 0.06 + s * 0.05));
  { const g = new THREE.TorusGeometry(0.12, 0.03, 4, 10, Math.PI); geo(g, cat, M(-5.58, 1.66, (gz0 + gz1) / 2 + 0.12, 0, -Math.PI / 2)); }
  // crates of bottles in front of the old machine
  for (const [x, y, ry] of [[-6.75, 0, 0.05], [-6.75, 0.33, -0.06], [-6.12, 0, 0.12]]) {
    const m = M(x, y + 0.16, zf + 0.25, ry);
    geo(RB(0.6, 0.32, 0.45, 0.045), '#C8423A', m);
    paint('sgCrate', 0.5, 0.26, local(m, 0, 0, 0.227));
  }
  for (let i = 0; i < 6; i++) v.cyl(-6.95 + (i % 3) * 0.2, 0.65, 0.95, zf + 0.15 + Math.floor(i / 3) * 0.2, 0.045, { c: i % 2 ? '#3E7A4A' : '#7A4A2A' }, 6);

  // ---- the gap to the "7" block: a red vending machine and the recycling bins -------------------------------------
  box(5.6, 6.6, 0, 1.85, zf - 1.0, zf - 0.2, C.red, 0, { round: 0.09 });
  box(5.56, 6.64, 1.85, 1.95, zf - 1.04, zf - 0.16, C.dark, 0, { round: 0.045 });
  paint('sgVend', 0.88, 1.76, M(6.1, 0.93, zf - 0.195), 0.7);
  box(6.7, 7.35, 0, 0.82, zf - 0.75, zf - 0.25, C.lav, 0, { round: 0.11 });
  paint('sgRecycle', 0.62, 0.31, M(7.025, 0.6, zf - 0.245));

  // ---- the closed lot: its old shop board, a tenant sign, a tag on the shutter, posters on the side -----------------
  const Lz1 = zf - 0.5;
  box(-12.45, -9.15, 3.04, 3.92, Lz1, Lz1 + 0.12, C.white);
  paint('sgShopL', 3.2, 0.8, M(-10.8, 3.5, Lz1 + 0.125));
  paint('sgRent', 1.6, 0.6, M(-10.8, 2.15, Lz1 + 0.03, 0, 0, -0.03));
  paint('sgGraffiti', 1.7, 1.28, M(-12.0, 0.95, Lz1 + 0.03));
  paint('sgPosterA', 0.5, 0.67, M(-7.8, 1.55, Lz1 + 0.012, 0, 0, 0.05));
  paint('sgPosterD', 0.55, 0.73, M(-7.19, 1.6, Lz1 - 1.2, Math.PI / 2, 0, -0.04));
  paint('sgPosterB', 0.55, 0.73, M(-7.19, 1.5, Lz1 - 2.0, Math.PI / 2));
  paint('sgBoard', 1.1, 0.82, M(-7.19, 1.7, Lz1 - 3.4, Math.PI / 2, 0, 0.025));
  // cones along the barrier
  for (const x of [-13.0, -11.7, -8.7]) {
    box(x - 0.22, x + 0.22, 0, 0.05, 6.95 - 0.22, 6.95 + 0.22, C.orange);
    v.add(new THREE.CylinderGeometry(0.03, 0.2, 0.72, 10), { c: C.orange }, M(x, 0.41, 6.95));
    v.add(new THREE.CylinderGeometry(0.105, 0.14, 0.14, 10), { c: '#FAFAF5' }, M(x, 0.4, 6.95));
  }

  // ---- the pole: a hazard sleeve, a caution poster, the street plate and a clinic board ---------------------------
  const px = -4.8;
  v.cyl(px, 0, 1.5, sk, 0.175, { c: '#fff', t: S.HAZARD }, 12);
  paint('sgPosterC', 0.3, 0.4, M(px, 2.05, sk + 0.175, 0, 0, -0.06));
  box(px - 0.14, px + 0.14, 2.8, 3.86, sk + 0.16, sk + 0.2, '#2F5FB8');
  paint('sgStreet', 0.25, 1.0, M(px, 3.33, sk + 0.205), 0.4);
  box(px + 0.16, px + 0.2, 4.1, 5.4, sk - 0.17, sk + 0.17, '#3E9A5C');
  paint('sgClinic', 0.32, 1.26, M(px + 0.205, 4.75, sk, Math.PI / 2), 0.5);

  // ---- tactile paving along the walk, a bike in the rack ------------------------------------------------------------
  box(-W, W, 0, 0.018, zR - 1.85, zR - 1.55, '#E8C23A', S.PAVE, { a: 0.3, b: 0.3 });
  const bz = zf + 2.42, teal = C.teal;
  for (const x of [-1.32, -0.22]) geo(new THREE.TorusGeometry(0.32, 0.028, 5, 18), C.dark, M(x, 0.33, bz));
  rod(V(-1.32, 0.33, bz), V(-0.88, 0.36, bz), 0.025, teal);
  rod(V(-0.88, 0.36, bz), V(-0.98, 0.86, bz), 0.025, teal);
  rod(V(-0.98, 0.86, bz), V(-0.38, 0.86, bz), 0.025, teal);
  rod(V(-0.88, 0.36, bz), V(-0.38, 0.86, bz), 0.025, teal);
  rod(V(-1.32, 0.33, bz), V(-0.98, 0.86, bz), 0.02, teal);
  rod(V(-0.38, 0.86, bz), V(-0.22, 0.33, bz), 0.025, teal);
  rod(V(-0.4, 0.86, bz - 0.2), V(-0.4, 0.86, bz + 0.2), 0.02, C.dark);
  box(-1.1, -0.86, 0.9, 0.95, bz - 0.06, bz + 0.06, C.dark);
  box(-0.3, 0.0, 0.62, 0.86, bz - 0.14, bz + 0.14, C.kraft);   // front basket

  // ---- string lights: the café's corner to the lamp, the column to the pole -----------------------------------------
  const string = (a, b, sag, step = 0.45) => {
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const cv = new THREE.QuadraticBezierCurve3(a, mid, b);
    v.add(new THREE.TubeGeometry(cv, 14, 0.015, 3, false), { c: C.dark });
    const L = cv.getLength();
    for (let s = step / 2; s < L; s += step) { const p = cv.getPointAt(s / L); v.add(new THREE.SphereGeometry(0.065, 6, 4), { c: C.bulb, g: 1.6 }, M(p.x, p.y - 0.07, p.z)); }
  };
  string(V(4.9, 3.05, zf + 0.05), V(4.6, 4.9, sk), 0.35);
  string(V(-4.7, 3.0, zA + 0.05), V(px, 4.2, sk - 0.15), 0.4);
  string(V(-4.7, 3.0, zA + 0.05), V(1.0, 3.0, zf + 0.05), 0.5);

  // ---- the café's delivery van at the kerb -------------------------------------------------------------------------
  const x0 = 6.4, x1 = 10.2, z0 = zR + 0.9, z1 = z0 + 1.55, yb = -0.2 + 0.34;
  const body = new THREE.Shape([new THREE.Vector2(x0, yb + 1.0), new THREE.Vector2(x1, yb + 1.0), new THREE.Vector2(x1 - 0.62, yb + 1.92), new THREE.Vector2(x0, yb + 1.92)]);
  const cab = new THREE.ExtrudeGeometry(body, { depth: z1 - z0 - 0.26, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelOffset: -0.1, bevelSegments: 3 }); cab.translate(0, 0, z0 + 0.13);
  v.add(cab, { c: C.cream });
  box(x0, x1, yb, yb + 1.0, z0, z1, C.matcha, 0, { round: 0.16 });
  box(x0 - 0.05, x1 + 0.05, yb - 0.02, yb + 0.16, z0 - 0.02, z1 + 0.02, C.dark, 0, { round: 0.07 });   // bumpers / sill
  const wsl = Math.hypot(0.62, 0.92), wa = Math.atan2(-0.92, 0.62);
  v.add(new THREE.BoxGeometry(wsl, 0.04, z1 - z0 - 0.2), { c: '#fff', t: S.WIN, a: 1, b: 1 }, M(x1 - 0.31 + 0.02, yb + 1.46, (z0 + z1) / 2, 0, 0, wa));
  for (const [zz, s] of [[z1 - 0.02, 1], [z0 + 0.02, -1]]) {
    box(x0 + 0.35, x1 - 1.4, yb + 1.12, yb + 1.75, zz - 0.02, zz + 0.02, '#fff', S.WIN, { a: 1.1, b: 0 });
    box(x1 - 1.3, x1 - 0.75, yb + 1.12, yb + 1.75, zz - 0.02, zz + 0.02, '#fff', S.WIN, { a: 0, b: 0 });
    for (const wx of [x0 + 0.75, x1 - 0.8]) {
      const g = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14); g.rotateX(Math.PI / 2);
      v.add(g, { c: '#1E2124' }, M(wx, -0.2 + 0.34, zz + s * 0.02));
      const h = new THREE.CylinderGeometry(0.15, 0.15, 0.26, 10); h.rotateX(Math.PI / 2);
      v.add(h, { c: '#C3C5C2', t: S.STEEL }, M(wx, -0.2 + 0.34, zz + s * 0.03));
    }
    box(x1 - 0.72, x1 - 0.6, yb + 1.25, yb + 1.45, zz + s * 0.04, zz + s * 0.2, C.dark);   // mirror
  }
  paint('sgVan', 2.56, 0.96, M(x0 + 1.75, yb + 0.5, z1 + 0.004));
  for (const z of [z0 + 0.25, z1 - 0.25]) {
    box(x1, x1 + 0.03, yb + 0.55, yb + 0.78, z - 0.15, z + 0.15, '#FFF3D6', 0, { g: 0.9 });
    box(x0 - 0.03, x0, yb + 0.6, yb + 0.9, z - 0.1, z + 0.1, '#E03A2E', 0, { g: 0.6 });
  }
  box(x1, x1 + 0.02, yb + 0.3, yb + 0.5, (z0 + z1) / 2 - 0.45, (z0 + z1) / 2 + 0.45, C.dark);   // grille
  paint('sgPlate', 0.44, 0.22, M(x1 + 0.055, yb + 0.07, (z0 + z1) / 2, Math.PI / 2));
  box(7.4, 8.4, yb + 1.92, yb + 2.3, (z0 + z1) / 2 - 0.08, (z0 + z1) / 2 + 0.08, C.matchaDk);   // roof sign
  v.decal(0.34, 0.34, M(7.9, yb + 2.11, (z0 + z1) / 2 + 0.085), { c: '#FAFAF5', uv: G.cup });

  // v4: coffees on the café tables (their steam is vlife.js), the kitchen duct on the matcha roof
  for (const [x, z] of [[-3.1, 5.4], [-1.5, 5.45]]) { v.cyl(x, 0.76, 0.86, z, 0.05, { c: '#FAFAF5' }, 10); v.cyl(x, 0.86, 0.865, z, 0.045, { c: '#6B4E36' }, 10); }
  v.cyl(1.6, 6.65, 7.55, 0.4, 0.16, { c: '#A9AEB2', t: S.STEEL }, 10);
  v.cyl(1.6, 7.55, 7.62, 0.4, 0.24, { c: C.dark }, 10);

  // ==== v3b: the denser corner =======================================================================================
  const cable = (a, b, sag) => { const mid = a.clone().lerp(b, 0.5); mid.y -= sag; v.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 16, 0.02, 3, false), { c: C.dark }); };
  // tenant board up the white front (its top half shows over the matcha mass)
  box(0.38, 1.0, 6.7, 9.1, zA, zA + 0.06, '#3a3d42');
  paint('sgTenant', 0.58, 2.32, M(0.69, 7.9, zA + 0.065), 0.5);
  // flyers on the matcha shutter and the closed lot's side
  paint('sgFlyers', 1.2, 0.8, M(4.648, 1.35, 0.3, Math.PI / 2));
  paint('sgFlyers', 1.2, 0.8, M(-7.19, 1.1, Lz1 - 4.5, Math.PI / 2));

  // pedestrian signal at the zebra, with its push-button box
  const tx = -8.0, tz = sk + 0.05;
  v.cyl(tx, 0, 3.2, tz, 0.07, { c: '#9C9E9B', t: S.STEEL }, 8);
  box(tx - 0.18, tx + 0.18, 2.3, 3.0, tz + 0.08, tz + 0.3, '#1E2124');
  box(tx - 0.2, tx + 0.2, 3.0, 3.05, tz + 0.06, tz + 0.42, '#1E2124');   // visor
  paint('sgTraffic', 0.32, 0.64, M(tx, 2.65, tz + 0.305), 1.0);
  box(tx - 0.1, tx + 0.1, 1.0, 1.4, tz + 0.07, tz + 0.15, '#F2C230');
  paint('sgPush', 0.18, 0.36, M(tx, 1.2, tz + 0.155));
  // a parking sign by the crossing
  v.cyl(-13.9, 0, 2.6, sk, 0.05, { c: '#9C9E9B', t: S.STEEL }, 6);
  box(-14.08, -13.72, 1.7, 2.45, sk + 0.05, sk + 0.08, '#ffffff');
  paint('sgParking', 0.34, 0.68, M(-13.9, 2.07, sk + 0.085));
  // road: the painted 慢 before the crossing, drain grates along the kerb
  paint('sgSlow', 1.9, 1.9, M(-6.3, -0.188, zR + 2.0, 0, -Math.PI / 2));
  for (let x = -12.5; x < W - 1; x += 4.6) box(x, x + 0.55, -0.2, -0.185, zR + 0.05, zR + 0.32, '#2a2c2f');

  // the "7" block: a coin laundry on its ground floor, its sign on the overhang
  paint('sgWashers', 4.2, 1.58, M(10.9, 1.05, 1.712), 0.8);
  box(7.95, 12.55, 3.22, 3.8, 2.3, 2.36, '#2F6FD0');
  paint('sgShop7', 4.48, 0.56, M(10.25, 3.51, 2.365), 0.8);
  // bus stop in front of it: shelter, lit ad, bench, the stop pole
  for (const x of [9.3, 12.1]) v.cyl(x, 0, 2.5, 5.05, 0.05, steel, 8);
  box(9.1, 12.3, 2.5, 2.62, 4.95, 6.05, '#E4E4DE', 0, { round: 0.055 });
  box(9.3, 12.1, 0.4, 2.4, 5.0, 5.06, '#fff', S.WIN, { a: 1.4, b: 0 });
  box(12.1, 12.16, 0.25, 2.35, 5.08, 5.9, '#D6D8D4');
  paint('sgAdBus', 0.76, 1.14, M(12.165, 1.3, 5.49, Math.PI / 2), 0.9);
  box(9.8, 11.6, 0.42, 0.5, 5.15, 5.52, C.wood);
  for (const x of [9.95, 11.45]) box(x - 0.04, x + 0.04, 0, 0.42, 5.2, 5.46, C.steel);
  v.cyl(12.45, 0, 2.6, sk, 0.05, steel, 6);
  box(12.2, 12.7, 1.6, 2.6, sk + 0.05, sk + 0.09, '#ffffff');
  paint('sgBusStop', 0.5, 1.0, M(12.45, 2.1, sk + 0.095), 0.3);
  // utility cabinet, pots
  box(7.7, 8.5, 0, 1.3, 5.3, 5.75, '#B9BDB8', S.CONC, { round: 0.06 });
  box(7.66, 8.54, 1.3, 1.36, 5.26, 5.79, '#8E928E');
  paint('sgCabinet', 0.74, 0.98, M(8.1, 0.66, 5.755));
  [[13.3, 5.0, 0.22, 0.45, 3], [13.75, 5.45, 0.18, 0.35, 2], [13.35, 5.75, 0.15, 0.3, 2]].forEach(([x, z, r, h, k]) => {
    v.cyl(x, 0, h, z, r, { c: C.terracotta, t: S.CONC }, 10);
    for (let i = 0; i < k; i++) { const g = new THREE.IcosahedronGeometry(r * 1.2, 0); g.rotateY(i); geo(g, i % 2 ? C.leaf : C.leafB, M(x + (i - 0.5) * r * 0.6, h + r * (0.9 + i * 0.7), z), { t: S.LEAF }); }
  });

  // walk clutter: a free-paper box, an umbrella stand, a bin by the pole, a red scooter with a Refillit box
  box(1.45, 1.95, 0, 0.9, 5.3, 5.72, '#E8473C', 0, { round: 0.07 });
  paint('sgNews', 0.44, 0.44, M(1.7, 0.62, 5.725));
  v.cyl(1.0, 0, 0.5, zf + 0.3, 0.14, { c: '#3B6FD9' }, 10);
  [['#E8473C', 0.15], ['#F2C230', -0.12], ['#2C2F33', 0.02]].forEach(([c, a], i) =>
    v.add(new THREE.CylinderGeometry(0.045, 0.02, 0.95, 6), { c }, M(1.0 + (i - 1) * 0.06, 0.6, zf + 0.3 + a * 0.4, 0, a, a)));
  v.cyl(-4.25, 0, 0.8, sk - 0.05, 0.2, { c: '#A9AEB2', t: S.STEEL }, 12);
  v.cyl(-4.25, 0.8, 0.85, sk - 0.05, 0.22, { c: C.dark }, 12);
  const sc = 6.95;
  for (const x of [2.1, 3.1]) { const g = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12); g.rotateX(Math.PI / 2); v.add(g, { c: '#1E2124' }, M(x, 0.2, sc)); }
  box(2.25, 2.95, 0.25, 0.35, sc - 0.15, sc + 0.15, C.cream);
  box(1.95, 2.6, 0.35, 0.75, sc - 0.17, sc + 0.17, '#E8473C', 0, { round: 0.12 });
  box(2.0, 2.6, 0.75, 0.84, sc - 0.15, sc + 0.15, C.dark);
  box(2.85, 3.02, 0.3, 1.0, sc - 0.15, sc + 0.15, '#E8473C', 0, { round: 0.06 });
  rod(V(2.98, 1.1, sc - 0.28), V(2.98, 1.1, sc + 0.28), 0.025, C.dark);
  rod(V(2.95, 0.95, sc), V(2.98, 1.1, sc), 0.03, C.dark);
  box(3.02, 3.06, 0.78, 0.92, sc - 0.06, sc + 0.06, '#FFF3D6', 0, { g: 0.8 });
  box(1.9, 2.4, 0.84, 1.24, sc - 0.22, sc + 0.22, C.matcha, 0, { round: 0.06 });
  v.decal(0.3, 0.3, M(2.15, 1.04, sc + 0.225), { c: '#FAFAF5', uv: G.cup });

  // more overhead cables, out to the front edge: the frame the reference leans on
  cable(V(-4.8, 9.0, sk), V(-1.5, 6.8, zR + 6.5), 0.6);
  cable(V(-4.8, 8.4, sk), V(5.0, 7.4, zR + 6.5), 0.9);
  cable(V(7.4, 12.6, 2.3), V(-4.0, 9.2, sk), 1.2);
  cable(V(4.6, 5.4, sk), V(12.45, 2.7, sk), 0.5);
}
