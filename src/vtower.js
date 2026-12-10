// Trial 機能風 shop block for a street lot, built from boxes with vertex-attribute materials (vbuild.js): one mesh,
// one material, no textures but the small decal atlas. A three-storey white panel mass with a set-back shopfront,
// a two-storey matcha mass with a chamfered corner, the big "5 >" supergraphic, cantilevered window boxes, roof
// steel frame, AC units, a roll-up shutter, louvres, bollards. Same language as tools/blender/city_tower.py, lower.
import * as THREE from 'three';
import { VB, S, GLYPHS, decalAtlas, vbMaterial } from './vbuild.js';

const FH = 3.2;   // storey height
const C = {
  white: '#E6E6E1', whiteB: '#DCDDD8', conc: '#B4B6B3', dark: '#2C2F33', steel: '#4A4F55', steelL: '#7B8186',
  matcha: '#A8BC72', matchaDk: '#8FA25E', walk: '#C8C9C5', curb: '#9A9C99', pot: '#8E908C', leaf: '#6F8E4A',
  glass: '#ffffff', shutter: '#AEB2B4', lamp: '#FFE2B0',
};

/**
 * The block for a lot Lw wide and Ld deep (local frame: +z looks at the road, the sidewalk is the last 3.5).
 * Returns { mesh, tris }.
 */
export function buildFunctionalShop(Lw, Ld) {
  decalAtlas();
  const v = new VB(), G = GLYPHS;
  const zf = Ld / 2 - 3.5;                 // shopfront line (as the other lots)
  const P = (c, a = 1.5, b = 1.6) => ({ c, t: S.PANEL, a, b });
  const conc = { c: C.conc, t: S.CONC }, dark = { c: C.dark }, steel = { c: C.steel, t: S.STEEL };
  const win = (a, b, lit = 0) => ({ c: C.glass, t: S.WIN, a, b, g: lit });   // lit 1: every pane lit
  // decal on a face: plane w x h, centre (x, y, z), turned ry, atlas rect
  const decal = (name, w, h, x, y, z, ry, c = C.dark) =>
    v.decal(w, h, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), { c, uv: G[name] });

  // ---- ground: the lot's paving, a kerb with matcha-capped bollards
  v.bx(-Lw / 2, Lw / 2, -0.25, 0, -Ld / 2, Ld / 2, { c: C.walk, t: S.PAVE, a: 1.6, b: 1.6 });
  v.bx(-Lw / 2, Lw / 2, -0.25, 0.04, Ld / 2 - 0.3, Ld / 2, { c: C.curb, t: S.CONC, r: 0.1, rs: 2 });   // a worn, rounded kerb nose
  for (let x = -Lw / 2 + 2.5; x < Lw / 2 - 1; x += 3.2) {
    if (Math.abs(x) < 1.6) continue;   // keep the door's line open
    v.cyl(x, 0, 0.75, Ld / 2 - 0.68, 0.12, steel, 14);   // round posts with a domed matcha cap
    v.cyl(x, 0.75, 0.84, Ld / 2 - 0.68, 0.125, { c: C.matcha }, 14);
    v.add(new THREE.SphereGeometry(0.125, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), { c: C.matcha }, new THREE.Matrix4().makeTranslation(x, 0.84, Ld / 2 - 0.68));
  }
  decal('arrow', 1.6, 0.8, -3.2, 0.006, zf + 1.7, 0, '#EDEDE8');   // floor arrow toward the door
  v.push(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  v.pop();

  // ---- A: white mass, x -5..1, three storeys; ground floor set back under a soffit
  const zb = zf - 7.5, zA = zf - 0.6, AT = 3 * FH;
  v.bx(-5, 1, FH, AT, zb, zA, P(C.white));
  v.bx(-4.8, 1, 0, FH, zb, zA - 1.2, conc);                            // set-back ground storey
  v.bx(-5, -4.55, 0, FH, zA - 0.45, zA, conc);                           // corner column
  v.bx(-5.05, 1.0, FH - 0.32, FH, zb - 0.02, zA + 0.03, conc);          // soffit band
  v.bx(-5.08, 1.02, AT, AT + 0.3, zb - 0.05, zA + 0.05, conc);          // parapet cap
  // shopfront: glass in four bays, steel mullions, a lamp strip in the soffit
  v.bx(-4.4, 0.8, 0.12, FH - 0.45, zA - 1.4, zA - 1.2, win(1.3, 0, 1));
  v.bx(-4.4, 0.8, FH - 0.5, FH - 0.32, zA - 1.24, zA - 1.18, dark);
  v.bx(-4.4, 0.8, 0, 0.12, zA - 1.24, zA - 1.16, dark);
  v.bx(-4.3, 0.7, FH - 0.36, FH - 0.32, zA - 1.1, zA - 0.4, { c: C.lamp, g: 1.2 });
  // cantilevered window boxes on the front, storeys 2 and 3
  for (const y of [FH + 0.7, 2 * FH + 0.7]) {
    v.bx(-4.3, -2.0, y, y + 1.4, zA, zA + 1.0, P(C.whiteB, 2.3, 1.4));
    v.bx(-4.28, -2.02, y - 0.02, y + 0.2, zA + 0.1, zA + 1.02, { c: C.matcha });
    v.bx(-4.0, -2.3, y + 0.42, y + 1.18, zA + 0.8, zA + 1.04, win(0.85, 0));
  }
  // slit windows to the right
  for (let f = 1; f < 3; f++) for (const x of [-0.6, 0.2]) v.bx(x - 0.17, x + 0.17, f * FH + 0.5, f * FH + 2.6, zA - 0.2, zA + 0.03, win(0, 0));
  // supergraphic floor mark + data labels on the front
  decal('lab1', 2.4, 0.3, -0.6, AT - 0.55, zA + 0.012, 0);
  decal('bar', 1.2, 0.15, -1.3, AT - 0.9, zA + 0.012, 0);
  decal('plus', 0.45, 0.45, -1.5, 2 * FH - 0.2, zA + 0.012, 0);
  decal('plus', 0.3, 0.3, 0.6, FH + 0.4, zA + 0.012, 0);
  // the -x side: panels already; a louvre, an AC unit, a drain pipe
  v.bx(-5.08, -4.8, 2 * FH + 0.6, 2 * FH + 1.4, zb + 2.0, zb + 3.4, { c: C.steelL, t: S.LOUVRE, a: 0.16 });
  v.bx(-5.6, -5.0, FH + 0.6, FH + 1.2, zb + 4.4, zb + 5.3, conc);
  v.cyl(-5.6, FH + 0.9, FH + 0.9, zb + 4.85, 0.01, dark, 4);
  v.bx(-5.62, -5.59, FH + 0.66, FH + 1.14, zb + 4.55, zb + 5.15, dark);   // fan face
  v.cyl(-5.12, 0, AT + 0.2, zA - 0.3, 0.07, steel, 8);
  for (let f = 1; f <= 3; f++) v.bx(-5.18, -5.0, f * FH - 0.04, f * FH + 0.04, zA - 0.36, zA - 0.24, steel);
  decal('n3', 1.3, 2.6, -5.01, 2 * FH + 1.5, zb + 1.2, -Math.PI / 2);

  // ---- roof of A: steel frame, plant, a water tank
  const RT = AT + 0.3, RB = RT + 2.4;
  for (const x of [-4.8, -1.9, 0.8]) for (const z of [zb + 0.2, zA - 0.2]) v.bx(x - 0.08, x + 0.08, RT, RB, z - 0.08, z + 0.08, steel);
  for (const y of [RT + 1.3, RB - 0.14]) {
    for (const z of [zb + 0.2, zA - 0.2]) v.bx(-4.88, 0.88, y, y + 0.14, z - 0.07, z + 0.07, steel);
    for (const x of [-4.8, 0.8]) v.bx(x - 0.07, x + 0.07, y, y + 0.14, zb + 0.13, zA - 0.13, steel);
  }
  v.bx(-3.8, -2.2, RT, RT + 1.0, zb + 1.5, zb + 3.3, conc);
  v.bx(-3.75, -2.25, RT + 0.2, RT + 0.8, zb + 3.3, zb + 3.34, { c: C.steelL, t: S.LOUVRE, a: 0.12 });
  v.bx(-1.2, 0.2, RT, RT + 0.8, zA - 2.6, zA - 1.4, conc);
  v.cyl(-0.5, RT + 0.8, RT + 0.84, zA - 2.0, 0.42, dark, 14);
  v.cyl(-0.4, RT, RT + 1.5, zb + 1.7, 0.75, { c: C.whiteB }, 16);
  v.cyl(-0.4, RT + 1.5, RT + 1.62, zb + 1.7, 0.6, { c: C.conc }, 16);

  // ---- B: matcha mass, x 1..5, two storeys, standing 0.6 proud of A, front-right corner chamfered
  const zB = zf, BT = 2 * FH, ch = 1.4;
  v.bx(1, 5, FH, BT, zb + 1.0, zB - ch, P(C.matcha, 1.35, 1.6));
  v.bx(1, 5 - ch, FH, BT, zB - ch, zB, P(C.matcha, 1.35, 1.6));
  const cl = Math.SQRT2 * ch;   // the chamfer face
  v.rbox(5 - ch / 2, (FH + BT) / 2, zB - ch / 2, cl, BT - FH, 0.02, Math.PI / 4, P(C.matchaDk, cl, 1.6));
  v.bx(1, 5, BT, BT + 0.25, zb + 0.95, zB - ch, conc);
  v.bx(1, 5 - ch, BT, BT + 0.25, zB - ch, zB + 0.05, conc);
  v.rbox(5 - ch / 2 + 0.02, BT + 0.125, zB - ch / 2 + 0.02, cl, 0.25, 0.08, Math.PI / 4, conc);
  // B ground: entrance glass + door on the front, roll-up shutter on the +x side
  v.bx(1.1, 4.6, 0, FH, zb + 1.0, zB - 0.6, conc);
  v.bx(1.3, 3.4, 0.1, FH - 0.5, zB - 0.8, zB - 0.58, win(1.05, 0, 1));
  v.bx(1.1, 4.6, FH - 0.32, FH, zb + 0.95, zB + 0.05, conc);
  v.bx(4.45, 4.64, 0.05, FH - 0.5, zb + 1.6, zb + 5.4, { c: C.shutter, t: S.SHUTTER });
  v.bx(4.6, 4.75, FH - 0.55, FH - 0.32, zb + 1.5, zb + 5.5, { c: C.dark });
  for (let i = 0; i < 2; i++) v.bx(4.64, 4.66, 0, 0.4, zb + 1.6 + i * 3.4, zb + 2.0 + i * 3.4, { c: '#fff', t: S.HAZARD });
  // B upper: window band on the front, the big "5 >" on the +x side
  v.bx(1.3, 5 - ch - 0.2, FH + 0.7, FH + 2.4, zB - 0.2, zB + 0.03, win(0.9, 0));
  decal('n5', 1.5, 3.0, 5.012, FH + 1.6, zb + 4.0, Math.PI / 2);
  decal('chev', 1.0, 2.0, 5.012, FH + 1.6, zb + 2.55, Math.PI / 2);
  decal('plus', 0.4, 0.4, 5.012, BT - 0.4, zb + 1.5, Math.PI / 2);
  decal('lab2', 2.2, 0.28, 5.012, FH + 0.25, zb + 3.6, Math.PI / 2);
  decal('hatch', 0.9, 0.9, 5.012, FH + 0.6, zb + 5.6, Math.PI / 2, C.matchaDk);
  // B roof terrace: railing, planters
  const RZ = BT + 0.25;
  for (const z of [zb + 1.1, zb + 3.0, zb + 5.0]) v.bx(4.82, 4.9, RZ, RZ + 1.05, z - 0.04, z + 0.04, steel);
  v.bx(4.82, 4.9, RZ + 1.0, RZ + 1.08, zb + 1.0, zB - ch + 0.1, steel);
  v.bx(1.1, 3.6, RZ + 1.0, RZ + 1.08, zB - 0.08, zB - 0.02, steel);
  for (const x of [1.4, 2.5, 3.5]) v.bx(x - 0.04, x + 0.04, RZ, RZ + 1.05, zB - 0.09, zB - 0.01, steel);
  v.rbox(5 - ch / 2 - 0.1, RZ + 1.04, zB - ch / 2 - 0.1, cl, 0.08, 0.08, Math.PI / 4, steel);
  const planter = (x, y, z, w) => {
    v.bx(x - w / 2, x + w / 2, y, y + 0.4, z - 0.25, z + 0.25, { c: C.pot, t: S.CONC });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.IcosahedronGeometry(0.3, 0);
      g.scale(1, 0.85, 1); g.rotateY(i * 1.3);
      g.translate(x - w / 3 + (i * w) / 3, y + 0.62, z);
      v.add(g, { c: i % 2 ? C.leaf : '#53703A', t: S.LEAF });
    }
  };
  planter(2.6, RZ, zb + 2.0, 1.4);
  planter(3.9, RZ, zb + 4.6, 0.9);
  planter(-4.4 + 0.5, 0, zA - 0.2 + 0.5, 0.9);
  planter(3.9, 0, zB + 0.45, 0.9);

  const geo = v.build();
  const mesh = new THREE.Mesh(geo, vbMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, tris: v.tris };
}
