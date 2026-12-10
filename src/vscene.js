// The diorama round the trial shop (vtower.js): a collectible-model plinth with a cut-away side, the road in front
// with a zebra crossing, and the two neighbours of the 機能風 concept (design/worldview/street_functional_matcha.png):
// a closed lot behind scaffolding and barrier tape, and a taller white "7" block with an open steel stair. Street
// furniture: a utility pole with sagging cables, a street lamp, a vending machine, a bike rack, the café's cup sign.
import * as THREE from 'three';
import { VB, S, GLYPHS, decalAtlas } from './vbuild.js';
import { addStreetLife } from './vprops.js';

const FH = 3.2;
const C = {
  white: '#E6E6E1', whiteB: '#DCDDD8', grey: '#C3C5C2', conc: '#B4B6B3', dark: '#2C2F33', steel: '#4A4F55', steelL: '#7B8186',
  matcha: '#A8BC72', matchaDk: '#8FA25E', walk: '#C8C9C5', curb: '#9A9C99', asphalt: '#5A5D62', paint: '#EDEDE8',
  soil: '#7B7268', gravel: '#97948C', plinth: '#26292C', shutter: '#AEB2B4', tarp: '#9EA3A6', pot: '#8E908C', leaf: '#6F8E4A',
};

/** Everything but the shop, for a lot Lw x Ld (same local frame as buildFunctionalShop). Returns { geo, tris }. */
export function buildDiorama(Lw, Ld) {
  decalAtlas();
  const v = new VB(), G = GLYPHS;
  const zf = Ld / 2 - 3.5, zRoad0 = Ld / 2, zRoad1 = Ld / 2 + 6.5, W = Lw / 2;
  const steel = { c: C.steel, t: S.STEEL }, conc = { c: C.conc, t: S.CONC }, dark = { c: C.dark };
  const decal = (name, w, h, x, y, z, ry, c = C.dark, rx = 0) => {
    const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationX(rx)).setPosition(x, y, z);
    v.decal(w, h, m, { c, uv: G[name] });
  };

  // ---- plinth: the cut-away layers on all four sides, a dark frame, a thin matcha line
  const z0 = -Ld / 2, z1 = zRoad1;
  v.bx(-W, W, -0.55, -0.25, z0, z1, { c: C.grey, t: S.CONC });
  v.bx(-W, W, -1.3, -0.55, z0, z1, { c: C.gravel, t: S.CONC });
  v.bx(-W, W, -1.9, -1.3, z0, z1, { c: C.soil, t: S.CONC });
  v.bx(-W - 0.12, W + 0.12, -2.6, -1.9, z0 - 0.12, z1 + 0.12, { c: C.plinth });
  v.bx(-W - 0.125, W + 0.125, -2.0, -1.94, z0 - 0.125, z1 + 0.125, { c: C.matcha });
  for (const [x, r] of [[-W + 4, 0.28], [-1.5, 0.2], [7, 0.32]]) {   // pipes cut in the section, on the road side
    const g = new THREE.CylinderGeometry(r, r, 0.04, 16); g.rotateX(Math.PI / 2); g.translate(x, -1.0, z1 + 0.02);
    v.add(g, { c: C.dark });
  }
  decal('lab3', 3.0, 0.38, W - 2.2, -2.25, z1 + 0.13, 0, C.matcha);

  // ---- the road: asphalt, lane dashes, a zebra crossing, a manhole, a turn arrow
  v.bx(-W, W, -0.25, -0.2, zRoad0, zRoad1, { c: C.asphalt, t: S.CONC });
  for (let x = -W + 9; x < W - 1; x += 3.4) v.bx(x, x + 1.8, -0.2, -0.19, zRoad0 + 3.9, zRoad0 + 4.05, { c: C.paint });
  for (let i = 0; i < 6; i++) { const z = zRoad0 + 0.5 + i * 0.95; v.bx(-W + 1.2, -W + 6.2, -0.2, -0.19, z, z + 0.5, { c: C.paint }); }
  v.bx(-W, W, -0.2, -0.19, zRoad1 - 0.5, zRoad1 - 0.38, { c: C.paint });
  v.cyl(3.5, -0.2, -0.185, zRoad0 + 2.4, 0.45, { c: '#4a4c4f', t: S.STEEL }, 16);
  decal('arrow', 2.6, 1.3, 0.5, -0.188, zRoad0 + 2.6, 0, C.paint, -Math.PI / 2);

  // ---- left neighbour: a closed two-storey block behind scaffolding and barrier tape
  const Lx0 = -W + 0.6, Lx1 = -7.2, Lz0 = zf - 7.5, Lz1 = zf - 0.5, LT = 2 * FH + 0.6;
  v.bx(Lx0, Lx1, 0, LT, Lz0, Lz1, { c: C.grey, t: S.PANEL, a: 1.8, b: 1.6 });
  v.bx(Lx0 - 0.05, Lx1 + 0.05, LT, LT + 0.25, Lz0 - 0.05, Lz1 + 0.05, conc);
  v.bx(Lx0 + 1.2, Lx1 - 1.2, 0.05, FH - 0.4, Lz1 - 0.2, Lz1 + 0.02, { c: C.shutter, t: S.SHUTTER });
  v.bx(Lx0 + 1.1, Lx1 - 1.1, FH - 0.45, FH - 0.2, Lz1, Lz1 + 0.2, dark);
  for (const x of [Lx0 + 1.6, Lx1 - 2.2]) v.bx(x - 0.7, x + 0.7, FH + 0.9, FH + 2.2, Lz1 - 0.2, Lz1 + 0.02, { c: '#fff', t: S.WIN, a: 0.7, b: 0 });
  decal('plus', 0.4, 0.4, Lx1 - 0.8, LT - 0.6, Lz1 + 0.025, 0);
  // scaffolding: a tube grid one bay out from the face, with planks and a tarp
  const sz = Lz1 + 1.1, sx0 = Lx0 + 0.3, sx1 = Lx1 - 0.3, tube = { c: '#8A9095', t: S.STEEL };
  for (let x = sx0; x <= sx1 + 0.01; x += (sx1 - sx0) / 3) for (const z of [Lz1 + 0.25, sz]) v.cyl(x, 0, LT + 1.0, z, 0.045, tube, 6);
  for (const y of [1.0, FH, FH + 2.0, LT + 0.9]) for (const z of [Lz1 + 0.25, sz]) {
    const g = new THREE.CylinderGeometry(0.04, 0.04, sx1 - sx0, 6); g.rotateZ(Math.PI / 2); g.translate((sx0 + sx1) / 2, y, z); v.add(g, tube);
  }
  for (const y of [FH, FH + 2.0]) v.bx(sx0, sx1, y - 0.06, y, Lz1 + 0.3, sz - 0.05, { c: '#B08D62', t: S.CONC });
  for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(0.035, 0.035, 2.4, 5); g.rotateZ(i % 2 ? 0.9 : -0.9); g.translate(sx0 + 1.2 + i * 1.9, FH + 1.0, sz + 0.02); v.add(g, tube); }
  v.bx(sx0 + 0.1, sx0 + 2.9, FH + 0.2, LT + 0.7, sz + 0.06, sz + 0.09, { c: C.tarp, t: S.CONC });
  // barrier: two A-frames and the hazard rail
  for (const x of [Lx0 + 0.8, Lx1 - 0.6]) {
    for (const s of [-1, 1]) v.rbox(x, 0.5, sz + 1.1 + s * 0.18, 0.08, 1.05, 0.08, 0, { c: '#E3B51A' });
    v.bx(x - 0.05, x + 0.05, 0.95, 1.05, sz + 0.9, sz + 1.3, { c: '#E3B51A' });
  }
  v.bx(Lx0 + 0.8, Lx1 - 0.6, 0.78, 0.98, sz + 1.08, sz + 1.12, { c: '#fff', t: S.HAZARD });
  v.bx(Lx0 + 0.8, Lx1 - 0.6, 0.38, 0.5, sz + 1.08, sz + 1.12, { c: '#fff', t: S.HAZARD });

  // ---- right neighbour: the white "7" block, four storeys, an open steel stair on its street side
  const Rx0 = 7.4, Rx1 = W - 0.8, Rz0 = zf - 7.8, Rz1 = zf - 2.2, RT = 4 * FH;
  v.bx(Rx0, Rx1, FH, RT, Rz0, Rz1, { c: C.white, t: S.PANEL, a: 1.5, b: 1.6 });
  v.bx(Rx0 + 0.3, Rx1, 0, FH, Rz0, Rz1 - 0.6, conc);
  v.bx(Rx0 - 0.05, Rx1 + 0.05, RT, RT + 0.3, Rz0 - 0.05, Rz1 + 0.05, conc);
  v.bx(Rx0 + 0.6, Rx1 - 0.4, 0.1, FH - 0.4, Rz1 - 0.8, Rz1 - 0.6, { c: '#fff', t: S.WIN, a: 1.2, b: 0, g: 1 });
  for (let f = 1; f < 4; f++) {
    v.bx(Rx1 - 0.6, Rx1 + 0.03, f * FH + 0.6, f * FH + 2.6, Rz1 - 3.4, Rz1 - 1.2, { c: '#fff', t: S.WIN, a: 0, b: 1.0 });
    v.bx(Rx0 + 1.0, Rx0 + 3.0, f * FH + 0.8, f * FH + 2.2, Rz1 - 0.2, Rz1 + 0.03, { c: '#fff', t: S.WIN, a: 1.0, b: 0 });
    v.bx(Rx0 + 3.6, Rx0 + 3.95, f * FH + 0.5, f * FH + 2.7, Rz1 - 0.2, Rz1 + 0.03, { c: '#fff', t: S.WIN, a: 0, b: 0 });
  }
  decal('n7b', 2.0, 4.0, Rx1 + 0.012, RT - 2.6, Rz0 + 1.8, Math.PI / 2);
  decal('plus', 0.4, 0.4, Rx1 + 0.012, RT - 0.6, Rz1 - 0.8, Math.PI / 2);
  decal('stripe', 2.0, 0.25, Rx0 + 2.0, FH + 0.25, Rz1 + 0.012, 0, C.matcha);
  decal('lab2', 2.0, 0.25, Rx0 + 2.4, RT - 0.5, Rz1 + 0.012, 0);
  // open steel stair: landings + zig-zag flights against the front, a cage of posts
  const st = Rz1 + 0.15, sw = 1.1, stair = { c: '#6E747A', t: S.STEEL };
  for (let f = 0; f < 4; f++) {
    const y0 = f * FH, y1 = (f + 1) * FH, goRight = f % 2 === 0;
    const xa = goRight ? Rx0 + 0.6 : Rx1 - 0.6, xb = goRight ? Rx1 - 0.6 : Rx0 + 0.6;
    const len = Math.hypot(xb - xa, y1 - y0), ang = Math.atan2(y1 - y0, xb - xa);
    const g = new THREE.BoxGeometry(len, 0.12, sw); g.rotateZ(ang); g.translate((xa + xb) / 2, (y0 + y1) / 2, st + sw / 2); v.add(g, stair);
    const rail = new THREE.BoxGeometry(len, 0.06, 0.06); rail.rotateZ(ang); rail.translate((xa + xb) / 2, (y0 + y1) / 2 + 1.0, st + sw); v.add(rail, steel);
    v.bx(Rx0, Rx1, y1 - 0.1, y1, st, st + sw + 0.05, stair);
    v.bx(Rx0, Rx1, y1 + 1.0, y1 + 1.06, st + sw, st + sw + 0.06, steel);
  }
  for (const x of [Rx0 + 0.05, (Rx0 + Rx1) / 2, Rx1 - 0.05]) v.bx(x - 0.05, x + 0.05, 0, RT + 1.06, st + sw, st + sw + 0.1, steel);
  // roof: plant units, an antenna
  v.bx(Rx0 + 0.8, Rx0 + 3.2, RT + 0.3, RT + 1.3, Rz0 + 0.8, Rz0 + 2.6, conc);
  v.bx(Rx0 + 0.85, Rx0 + 3.15, RT + 0.5, RT + 1.1, Rz0 + 2.6, Rz0 + 2.64, { c: C.steelL, t: S.LOUVRE, a: 0.12 });
  v.cyl(Rx1 - 1.0, RT + 0.3, RT + 3.4, Rz0 + 1.2, 0.05, steel, 6);
  v.bx(Rx1 - 1.4, Rx1 - 0.6, RT + 2.6, RT + 2.66, Rz0 + 1.17, Rz0 + 1.23, steel);
  // AC units on the shop-facing wall
  for (const y of [FH + 0.7, 2 * FH + 0.7]) {
    v.bx(Rx0 - 0.6, Rx0, y, y + 0.6, Rz0 + 1.2, Rz0 + 2.1, conc);
    v.bx(Rx0 - 0.62, Rx0 - 0.59, y + 0.06, y + 0.54, Rz0 + 1.35, Rz0 + 1.95, dark);
  }

  // ---- street furniture on the sidewalk
  const sk = zRoad0 - 0.7;   // kerb-side line
  // utility pole + sagging cables to the frame edges
  const px = -4.8;
  v.cyl(px, 0, 9.5, sk, 0.16, { c: '#9C9E9B', t: S.CONC }, 10);
  for (const y of [8.4, 9.1]) v.bx(px - 0.9, px + 0.9, y, y + 0.12, sk - 0.08, sk + 0.04, steel);
  v.cyl(px + 0.5, 7.3, 8.0, sk + 0.25, 0.22, { c: '#8E918F' }, 10);   // transformer can
  const cable = (a, b, sag) => {
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    v.add(new THREE.TubeGeometry(curve, 16, 0.022, 3, false), dark);
  };
  for (const [dy, dz] of [[8.5, -0.02], [9.2, 0.0], [9.2, 0.0]]) {
    cable(new THREE.Vector3(px - 0.8, dy, sk + dz), new THREE.Vector3(-W, dy - 0.3, sk + dz - 0.4), 0.7);
    cable(new THREE.Vector3(px + 0.8, dy, sk + dz), new THREE.Vector3(W, dy + 0.4, sk + dz - 1.2), 1.4);
  }
  cable(new THREE.Vector3(px + 0.5, 9.0, sk), new THREE.Vector3(1.0, 9.6 + 0.3, zf - 3.0), 0.9);   // service drop to the shop's roof
  // street lamp with a ring head
  const lx = 4.6;
  v.cyl(lx, 0, 5.4, sk, 0.08, steel, 8);
  const ring = new THREE.TorusGeometry(0.38, 0.06, 6, 20); ring.rotateX(Math.PI / 2); ring.translate(lx, 5.5, sk - 0.25); v.add(ring, steel);
  v.cyl(lx, 5.42, 5.5, sk - 0.25, 0.3, { c: '#FFE8C0', g: 1.35 }, 16);
  // vending machine by the shop, a bike rack, the cup sign, bollards
  const vx = -6.4, vz = zf - 0.4;
  v.bx(vx - 0.5, vx + 0.5, 0, 1.85, vz - 0.75, vz, { c: C.white, t: S.CONC, round: 0.08 });
  v.bx(vx - 0.42, vx + 0.42, 0.85, 1.75, vz - 0.02, vz + 0.02, { c: '#fff', t: S.WIN, a: 0.14, b: 0.3, g: 1 });
  v.bx(vx - 0.42, vx + 0.42, 0.62, 0.8, vz - 0.02, vz + 0.02, { c: C.matcha });
  v.bx(vx - 0.3, vx + 0.3, 0.12, 0.42, vz - 0.03, vz + 0.02, dark);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.TorusGeometry(0.42, 0.035, 5, 12, Math.PI); g.translate(-1.2 + i * 0.7, 0.0, zf + 2.2); v.add(g, steel);
  }
  const bxs = 1.4;   // blade sign off the matcha front
  v.bx(bxs - 0.05, bxs + 0.05, 3.9, 4.0, zf, zf + 0.9, steel);
  v.bx(bxs - 0.1, bxs + 0.1, 3.4, 4.5, zf + 0.9, zf + 2.0, { c: C.matcha, round: 0.06 });
  decal('cup', 0.9, 0.9, bxs + 0.106, 3.95, zf + 1.45, Math.PI / 2);
  decal('cup', 0.9, 0.9, bxs - 0.106, 3.95, zf + 1.45, -Math.PI / 2);
  // café sidewalk seats
  for (const x of [-3.2, -1.4]) {
    v.cyl(x, 0, 0.72, zf + 0.9, 0.04, steel, 6);
    v.cyl(x, 0.72, 0.76, zf + 0.9, 0.38, { c: '#D9C6A5', t: S.CONC }, 14);
    for (const s of [-1, 1]) { v.cyl(x + s * 0.6, 0, 0.45, zf + 0.9, 0.03, steel, 5); v.cyl(x + s * 0.6, 0.45, 0.49, zf + 0.9, 0.18, { c: C.dark }, 10); }
  }

  addStreetLife(v, Lw, Ld);   // v3: the told clutter (vprops.js)

  const geo = v.build();
  return { geo, tris: v.tris };
}
