// Real-time 3D iced cup: the MAKE button of the shop's loop and its "into the drink" transition to the counter.
// Grown in design/ui-explore/v2/motion_lab (round 2, phone 4: cup3d.js there is the lab copy, over screenshots).
// Here it draws on a transparent canvas over the live shop: while it is a button only a column round it is drawn
// (camera.setViewOffset), during 'go' the whole screen; once the screen is all drink the loop opens the counter
// underneath (onCover) and the drink drains off it.
// The user asked for a realistic 3D cup (2026-12-09) instead of the flat SVG one:
//   idle   an empty clear PET cup with ice, swaying on the shop screen
//   order  matcha latte pours in, the ice floats up, the dome lid snaps on, the straw stabs in
//   go     tap: the cup spins up to the camera and we dive through the wall into the drink (ice + bubbles),
//          a big straw comes down and slurps it away onto the counter
// Everything is a pure function of the phase time, so skipping just jumps the clock to the end.
// Three r169 from /vendor. No post-processing (phones).
import * as THREE from 'three';

const H = 1.4, R0 = 0.30, R1 = 0.43;             // cup height, bottom and top outer radius (1 unit ~ 174 px on screen)
const rOut = (y) => R0 + (R1 - R0) * (y / H);
const rIn = (y) => rOut(y) - 0.016;
const BASE = new THREE.Vector3(0.66, -1.92, 0);   // where the MAKE cup sits (bottom centre): set from the button's place on screen
let SMALL = 0.84;                                 // button size: ~132 px per unit (cup ~185 px tall), whatever the screen height
const HALF = 10 * Math.tan((15 * Math.PI) / 180); // half the view height at z = 0 (camera at z 10, fov 30)
const LIQ_TOP = 1.30;
const ease = { io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), out: (x) => 1 - Math.pow(1 - x, 3), in: (x) => x * x * x,
  back: (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); } };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, d, e = (x) => x) => e(clamp01((t - a) / d));
const lerp = (a, b, k) => a + (b - a) * k;

function roundedBox(s, r) {
  const g = new THREE.BoxGeometry(s, s, s, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), h = s / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(THREE.MathUtils.clamp(v.x, -h, h), THREE.MathUtils.clamp(v.y, -h, h), THREE.MathUtils.clamp(v.z, -h, h));
    const d = v.clone().sub(c); if (d.lengthSq() > 1e-9) { d.normalize(); p.setXYZ(i, c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); n.setXYZ(i, d.x, d.y, d.z); }
  }
  return g;
}
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// clear plastic: mostly see-through, brighter and more opaque at grazing angles
function plastic(opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, side: THREE.DoubleSide, ...opts });
  const lo = opts.lo ?? 0.06, hi = opts.hi ?? 0.62;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);\n diffuseColor.a = mix(${lo.toFixed(3)}, ${hi.toFixed(3)}, fr);\n#include <opaque_fragment>`);
  };
  return m;
}

// opts: { drinks: { matcha: url, berry: url }, anchor: () => ({ x, y }) the cup's bottom centre in CSS px,
//         onCover: () => {} once the screen is all drink, paused: () => bool (another page is up: don't draw) }
export async function createCup(opts) {
  const canvas = document.createElement('canvas'); canvas.id = 'cup3';
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 60); camera.position.set(0, 0, 10);
  // the canvas: a column round the button (idle / order) or the whole screen (go)
  let VW = 0, VH = 0, full = null, region = null;
  function layout(wantFull) {
    VW = innerWidth; VH = innerHeight; camera.aspect = VW / VH;
    const a = opts.anchor(), ppu = VH / (2 * HALF);
    BASE.set(((a.x / VW) * 2 - 1) * HALF * camera.aspect, (1 - (a.y / VH) * 2) * HALF, 0);
    SMALL = 132 / ppu;
    if (wantFull) { camera.clearViewOffset(); Object.assign(canvas.style, { left: '0px', top: '0px', width: VW + 'px', height: VH + 'px' }); renderer.setSize(VW, VH, false); }
    else {
      const w = Math.min(VW, 260), x = Math.max(0, Math.min(VW - w, Math.round(a.x - w / 2))), h = Math.min(VH, Math.round(a.y + 40));
      camera.setViewOffset(VW, VH, x, 0, w, h);
      Object.assign(canvas.style, { left: x + 'px', top: '0px', width: w + 'px', height: h + 'px' }); renderer.setSize(w, h, false);
      region = { x, w, h };
    }
    camera.updateProjectionMatrix(); full = wantFull;
    fitUnder();
  }

  // environment: a dim room with three soft boxes, for glossy plastic and ice highlights
  const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x3a3632, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.97) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  panel(8, 3, 0, 9, 2, 6); panel(2, 9, -9, 1, 3, 4); panel(2, 9, 9, 1, -2, 3); panel(6, 2, 0, -2, 9, 1.4);
  scene.environment = pm.fromScene(env, 0.035).texture;
  const key = new THREE.DirectionalLight(0xfff4e6, 1.6); key.position.set(-3, 6, 6); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7e70, 0.5));

  const loader = new THREE.TextureLoader();
  const load = (u) => new Promise((r) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; r(t); }));
  // each drink is a generated macro photo of it (kit/props/<kind>_layers.png, gpt-image 2026-12-09): matcha clouding
  // down into the milk, strawberry bleeding up into it. Three crops of one photo: in the cup, the view from inside, the wall.
  const DRINK = {};
  for (const [kind, url] of Object.entries(opts.drinks)) {
    const photo = await load(url).catch(() => null); if (!photo) continue;
    const crop = (rx, ry, ox, oy, wrap) => { const t = photo.clone(); t.repeat.set(rx, ry); t.offset.set(ox, oy); if (wrap) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    DRINK[kind] = { liq: crop(2, 1, 0, -0.08, true), under: crop(0.484, 0.7, 0.258, 0.3), wall: crop(1, 1, 0, 0), img: photo.image };
  }
  const STREAM = { matcha: 0x5e8f2c, berry: 0xd9566a }, STRAW = { matcha: 0x86b24c, berry: 0xe0707f };
  let kind = DRINK.matcha ? 'matcha' : Object.keys(DRINK)[0];
  const BG = { under: DRINK[kind].under };
  // inside the drink: a screen-shaped window on 70% of the photo's height, so the view can sink down through the clouds
  function fitUnder() {
    for (const d of Object.values(DRINK)) {
      const ar = d.img.width / d.img.height, ry = Math.min(0.7, ar / camera.aspect), rx = (ry * camera.aspect) / ar;
      d.under.repeat.set(rx, ry); d.under.offset.x = (1 - rx) / 2; d.under.userData.ry = ry;
    }
  }

  // ---------------------------------------------------------------- the cup
  const cup = new THREE.Group(); scene.add(cup);
  const body = new THREE.Group(); cup.add(body);   // squash pivot at the bottom
  const prof = [];
  prof.push(new THREE.Vector2(0.001, 0), new THREE.Vector2(R0 - 0.03, 0), new THREE.Vector2(R0 - 0.005, 0.012));
  for (let i = 1; i <= 24; i++) { const y = (i / 24) * H; let r = rOut(y); if (Math.abs(y - 0.16) < 0.03) r += 0.008; prof.push(new THREE.Vector2(r, y)); }
  prof.push(new THREE.Vector2(R1 + 0.03, H + 0.004), new THREE.Vector2(R1 + 0.03, H + 0.03), new THREE.Vector2(R1 - 0.01, H + 0.03));
  for (let i = 24; i >= 1; i--) { const y = (i / 24) * H; prof.push(new THREE.Vector2(rIn(y), y)); }
  prof.push(new THREE.Vector2(0.001, 0.014));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), plastic()); shell.renderOrder = 5; body.add(shell);

  // kraft sleeve with the MAKE print
  const sleeveTex = canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = '#c69d63'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '90,60,30' : '255,240,210'},${Math.random() * 0.1})`; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 1 + Math.random() * 2); }
    c.fillStyle = '#17120f'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 150px Cond, "Archivo Narrow", Impact, sans-serif'; c.save(); c.translate(w / 2, h / 2 + 12); c.scale(0.62, 1); c.fillText('MAKE', 0, 0); c.restore();
    c.font = '900 22px Cond, "Noto Sans TC", sans-serif'; c.fillText('REFILLIT · 抹茶巷', w / 2, 30);
    c.fillRect(w / 2 - 70, h - 34, 140, 5);
  });
  sleeveTex.wrapS = THREE.RepeatWrapping;
  const sp = []; for (let i = 0; i <= 8; i++) { const y = 0.36 + (i / 8) * 0.4; sp.push(new THREE.Vector2(rOut(y) + 0.006, y)); }
  const sleeve = new THREE.Mesh(new THREE.LatheGeometry(sp, 72), new THREE.MeshPhysicalMaterial({ map: sleeveTex, roughness: 0.85, side: THREE.DoubleSide }));
  sleeve.rotation.y = Math.PI; body.add(sleeve);

  // condensation beads on the outside
  const beadGeo = new THREE.SphereGeometry(1, 10, 8), beadMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, transparent: true, opacity: 0.35, clearcoat: 1, envMapIntensity: 1.2, emissive: 0x666666 });
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, 90), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sx = new THREE.Vector3();
  let bi = 0;
  for (let i = 0; i < 400 && bi < 90; i++) {
    const y = 0.08 + Math.random() * (H - 0.15); if (y > 0.34 && y < 0.79) continue;
    const a = (Math.random() - 0.5) * Math.PI * 1.3, r = rOut(y) + 0.004, s = 0.006 + Math.random() * 0.011;
    M.compose(V.set(Math.sin(a) * r, y, Math.cos(a) * r), Q.identity(), Sx.set(s, s * 1.2, s * 0.6)); M.multiply(new THREE.Matrix4().makeRotationY(a)); beads.setMatrixAt(bi++, M);
  }
  beads.count = bi; body.add(beads);

  // the drink: milk at the bottom, matcha on top, rebuilt as it fills
  const liqTex = DRINK[kind].liq;   // twice round the cup so it isn't stretched sideways; seams end up at the sides
  // writes no depth, so the ice (drawn later) shows against the wall the way it does in a real iced latte
  const liqMat = new THREE.MeshPhysicalMaterial({ map: liqTex, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.15, sheen: 0.4, envMapIntensity: 0.8, depthWrite: false });
  const liquid = new THREE.Mesh(new THREE.BufferGeometry(), liqMat); liquid.renderOrder = 2; liquid.rotation.y = -Math.PI / 2; body.add(liquid);   // a tile centre faces the camera
  let liqH = -1;
  const setLiquid = (h) => {
    if (Math.abs(h - liqH) < 0.002) return; liqH = h; liquid.visible = h > 0.03; if (!liquid.visible) return;
    const pts = [new THREE.Vector2(0.001, 0.018)];
    for (let i = 0; i <= 14; i++) { const y = 0.018 + (i / 14) * (h - 0.018); pts.push(new THREE.Vector2(rIn(y) - 0.002, y)); }
    pts.push(new THREE.Vector2(0.001, h));
    liquid.geometry.dispose(); liquid.geometry = new THREE.LatheGeometry(pts, 56);
  };

  // ice
  const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.14, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), transmission: 1, thickness: 0.22, ior: 1.31, attenuationColor: new THREE.Color(0xd8f0ff), attenuationDistance: 0.6, envMapIntensity: 1.8, clearcoat: 1 });
  const iceGeo = roundedBox(0.2, 0.045);
  const ICE = [[-0.1, 0.11, 0.02, 0.3, 0.5], [0.12, 0.11, -0.06, 1.1, 0.2], [0.02, 0.3, -0.04, 0.7, 2.1], [-0.11, 0.36, -0.1, 2.0, 1.2], [0.13, 0.55, -0.08, 0.2, 0.9], [-0.04, 0.78, -0.12, 0.9, 1.7]];
  // ice in the cup: frosty and semi-opaque so it still reads through the drink (transmission can't see through it)
  const cupIce = plastic({ color: 0xeef8ff, roughness: 0.12, lo: 0.1, hi: 0.7, envMapIntensity: 2.4, side: THREE.FrontSide, depthWrite: true });
  const ices = ICE.map(([x, y, z, rx, ry]) => { const m = new THREE.Mesh(iceGeo, cupIce); m.renderOrder = 1; m.position.set(x, y, z); m.rotation.set(rx, ry, 0.3); m.userData.rest = new THREE.Vector3(x, y, z); body.add(m); return m; });

  // pour stream (order) and lid + straw
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 1, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x5e8f2c, roughness: 0.15, clearcoat: 1 }));
  body.add(stream); stream.visible = false;
  const lid = new THREE.Group(); cup.add(lid);
  const lp = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; lp.push(new THREE.Vector2(Math.max(0.08, Math.cos(a) * (R1 + 0.035)), Math.sin(a) * 0.34)); }
  lp.unshift(new THREE.Vector2(R1 + 0.045, -0.03), new THREE.Vector2(R1 + 0.045, 0.01));
  lid.add(Object.assign(new THREE.Mesh(new THREE.LatheGeometry(lp, 72), plastic({ lo: 0.05, hi: 0.55 })), { renderOrder: 6 }));
  const strawMat = new THREE.MeshPhysicalMaterial({ color: 0x86b24c, roughness: 0.25, clearcoat: 1, transparent: true, opacity: 0.92 });   // no transmission: over the live shop it would refract a black canvas
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.1, 24, 1, true), strawMat); cup.add(straw);
  straw.material.side = THREE.DoubleSide;

  // soft contact shadow under the cup
  const shTex = canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(23,18,15,.55)'); g.addColorStop(1, 'rgba(23,18,15,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.42), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, toneMapped: false }));
  scene.add(shadow);

  // ---------------------------------------------------------------- inside the drink (go phase)
  const under = new THREE.Group(); scene.add(under); under.visible = false;
  const uIce = [[-0.34, 0.42, 7.2, 0.5], [0.32, -0.25, 7.6, 1.3], [-0.2, -0.62, 6.9, 2.2], [0.36, 0.62, 6.6, 0.9], [-0.42, -0.08, 6.4, 1.7]].map(([x, y, z, r]) => {
    const m = new THREE.Mesh(roundedBox(0.28, 0.06), iceMat); m.position.set(x, y, z); m.rotation.set(r, r * 1.3, 0.2); m.userData.p = m.position.clone(); under.add(m); return m;
  });
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 1, thickness: 0.05, ior: 1.1, envMapIntensity: 2.4, clearcoat: 1 }), 34);
  const BUB = Array.from({ length: 34 }, () => [(Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 3, 6.6 + Math.random() * 1.8, 0.012 + Math.random() * 0.04, 0.5 + Math.random()]);
  under.add(bub);
  const bigStraw = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 32, 1, true), strawMat); bigStraw.position.set(0.12, 3, 7.4); under.add(bigStraw);
  // the falling wall of drink in front of the counter
  const wallGeo = new THREE.PlaneGeometry(1.6, 2.4, 80, 1), wallTex = DRINK[kind].wall;
  const wall = new THREE.Mesh(wallGeo, new THREE.MeshPhysicalMaterial({ map: wallTex, roughness: 0.2, clearcoat: 1, envMapIntensity: 0.9 })); wall.position.set(0, 0, 7); under.add(wall);
  const iceFrost = plastic({ color: 0xf2fbff, roughness: 0.1, lo: 0.25, hi: 0.85, envMapIntensity: 2.4, side: THREE.FrontSide, depthWrite: true });
  const bubMat = bub.material, bubFrost = plastic({ color: 0xffffff, lo: 0.08, hi: 0.9, envMapIntensity: 2.6, side: THREE.FrontSide });
  const wallTop = []; for (let i = 0; i < wallGeo.attributes.position.count; i++) if (wallGeo.attributes.position.getY(i) > 0) wallTop.push(i);

  // ---------------------------------------------------------------- states
  let phase = 'idle', t0 = performance.now(), S = 1, frozen = null, done = null;
  const DUR = { idle: Infinity, order: 1650, go: 1300 };
  const lidOn = new THREE.Vector3(0, H + 0.005, 0);
  function pose(ph, t, now) {
    const sway = Math.sin(now / 700) * 0.035;
    cup.position.copy(BASE); cup.rotation.set(0.2, 0, sway); cup.scale.setScalar(SMALL); body.scale.set(1, 1, 1);
    under.visible = false; cup.visible = true; scene.background = null; stream.visible = false; shadow.visible = true; beads.visible = true;
    let h = 0.03, lidK = 0, strawK = 0;
    if (ph === 'order' || ph === 'go') {
      // pour: stream from above, the drink rises
      const fill = ph === 'go' ? 1 : seg(t, 120, 900, ease.io);
      h = lerp(0.03, LIQ_TOP, fill);
      if (ph === 'order' && t < 1120) {
        // the stream grows down from above the screen, then its tail falls in
        const top = 6, bot = t < 1000 ? h : lerp(h, top, seg(t, 1000, 120, ease.in)), L = Math.max(0.001, (top - bot) * seg(t, 0, 120));
        stream.visible = true; stream.scale.set(1 + Math.sin(now / 40) * 0.12, L, 1 + Math.cos(now / 33) * 0.12);
        stream.position.set(0.04, t < 1000 ? top - L / 2 : bot + L / 2, 0);
        const sq = Math.sin(t / 60) * 0.015 * (1 - fill); body.scale.set(1 + sq, 1 - sq, 1 + sq);
      }
      lidK = ph === 'go' ? 1 : seg(t, 1080, 230, ease.back);
      strawK = ph === 'go' ? 1 : seg(t, 1320, 200, ease.out);
      if (ph === 'order') { const snap = seg(t, 1290, 140); if (snap > 0 && snap < 1) { const s = Math.sin(snap * Math.PI) * 0.05; body.scale.set(1 + s, 1 - s, 1 + s); } }
    }
    setLiquid(h);
    ices.forEach((m, i) => {
      const r = m.userData.rest, float = h - 0.1 - (i % 3) * 0.12;
      const y = Math.max(r.y, Math.min(float, h - 0.06)) + (h > r.y + 0.1 ? Math.sin(now / 500 + i) * 0.012 : 0);
      m.scale.setScalar(1); m.position.set(r.x, y, r.z); m.rotation.z = 0.3 + (h > r.y ? Math.sin(now / 800 + i) * 0.15 : 0);
    });
    lid.visible = lidK > 0; lid.position.set(0, lerp(H + 1.6, lidOn.y, lidK), 0); lid.rotation.z = (1 - lidK) * 0.4;
    straw.visible = strawK > 0; straw.position.set(0.1, lerp(5, H + 0.5, strawK), 0.02); straw.rotation.z = -0.12;
    if (ph === 'go') goPose(t, now);
    shadow.position.set(cup.position.x, cup.position.y - 0.02, cup.position.z - 0.15); shadow.rotation.x = -Math.PI / 2 + 0.25;
  }
  function goPose(t, now) {
    // press
    const pr = seg(t, 0, 100); const s = Math.sin(pr * Math.PI) * 0.08; body.scale.set(1 + s, 1 - s, 1 + s);
    // fly + spin into the camera, ending with the drink (local y 1.15) in front of the lens
    const k = seg(t, 70, 500, ease.io);
    const end = new THREE.Vector3(0, -1.15, 9.35);
    cup.position.lerpVectors(BASE, end, k); cup.position.y += Math.sin(k * Math.PI) * 0.6;
    cup.rotation.set(lerp(0.2, 0, k), k * Math.PI * 2, lerp(0, 0.05, k)); cup.scale.setScalar(lerp(SMALL, 1, k));
    shadow.visible = k < 0.2; shadow.material.opacity = 1 - k * 5;
    // close up, the ice and the wet beads would only clutter the lens: let them melt away so the drink fills the screen
    const melt = 1 - seg(t, 70 + 500 * 0.45, 500 * 0.3); ices.forEach((m) => m.scale.setScalar(Math.max(0.001, melt))); beads.visible = k < 0.5;
    if (t < 470) return;
    // inside the drink
    cup.visible = false; shadow.visible = false; under.visible = true;
    const u = t - 470, drain = seg(t, 830, 300, (x) => x * x);
    if (!covered) { covered = true; opts.onCover?.(); }
    scene.background = t < 830 ? BG.under : null;   // then the live counter, opened underneath, shows past the falling drink
    const ry = BG.under.userData.ry ?? 0.7;
    BG.under.offset.y = lerp(1 - ry, (1 - ry) * 0.57, seg(t, 470, 360, ease.out));   // sinking from the top layer into the clouds
    const frost = t >= 830; uIce.forEach((m) => { m.material = frost ? iceFrost : iceMat; }); bub.material = frost ? bubFrost : bubMat;
    wall.scale.x = Math.max(1, (2 * 3 * Math.tan((15 * Math.PI) / 180) * camera.aspect + 0.2) / 1.6);   // wide screens
    camera.position.x = Math.sin(now / 300) * 0.02;
    uIce.forEach((m, i) => { const p = m.userData.p; m.position.set(p.x + Math.sin(u / 300 + i) * 0.03, p.y + u * 0.0003 - drain * 2.6 * (0.8 + i * 0.1), p.z); m.rotation.x += 0.004; m.rotation.y += 0.006; });
    BUB.forEach(([x, y, z, r, sp], i) => { M.compose(V.set(x + Math.sin(u / 200 + i) * 0.02, ((y + (u / 1000) * sp * 1.4 + 1.5) % 3) - 1.5 - drain * 3, z), Q.identity(), Sx.setScalar(r)); bub.setMatrixAt(i, M); });
    bub.instanceMatrix.needsUpdate = true; bub.visible = drain < 0.6;
    wall.visible = t >= 830;
    const pos = wallGeo.attributes.position;
    for (const i of wallTop) { const x = pos.getX(i); pos.setY(i, 1.2 + Math.sin(x * 9 + now / 90) * 0.03 + Math.sin(x * 23 - now / 60) * 0.012); }
    pos.needsUpdate = true; wall.position.y = lerp(-0.45, -3.8, drain);   // top edge from just under the screen top to below it
    // big straw: down at 700, up and away after the slurp
    const sd = seg(t, 690, 140, ease.in), su = seg(t, 990, 220, ease.in);
    bigStraw.position.y = lerp(3, 0.9, sd) + su * 3.2;
    if (t >= DUR.go) { under.visible = false; scene.background = null; }
  }

  function setKind(k) {
    if (!DRINK[k]) k = DRINK.matcha ? 'matcha' : Object.keys(DRINK)[0];
    kind = k; const d = DRINK[k];
    liqMat.map = d.liq; wall.material.map = d.wall; BG.under = d.under; stream.material.color.setHex(STREAM[k] ?? STREAM.matcha); strawMat.color.setHex(STRAW[k] ?? STRAW.matcha);
    liqMat.needsUpdate = true; wall.material.needsUpdate = true;
  }

  // Drawn only while shown. Resting (idle, or a full cup waiting) it is drawn at 30 fps: it only sways.
  let raf = 0, running = true, shown = true, covered = false, odd = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running || !shown || document.hidden || (phase !== 'go' && opts.paused?.())) return;
    const t = frozen ?? (now - t0) / S;
    const resting = phase === 'idle' || (phase === 'order' && t > DUR.order);
    if (resting && frozen == null && (odd = !odd)) return;
    pose(phase, Math.min(t, DUR[phase]), now);
    renderer.render(scene, camera);
    if (done && t >= DUR[phase]) { const d = done; done = null; d(); }
  }
  layout(false);
  addEventListener('resize', () => layout(full));
  raf = requestAnimationFrame(frame);
  await document.fonts.ready; sleeveTex.needsUpdate = true;

  return {
    canvas,
    // idle: the empty cup · order: pour this drink in (or show it full at once with { full: true }) · go: the dive
    play(ph, o = {}) {
      if (o.kind) setKind(o.kind);
      const wantFull = ph === 'go';
      if (wantFull !== full || !wantFull) layout(wantFull);
      canvas.classList.toggle('go', wantFull);
      phase = ph; S = o.slow || 1; t0 = performance.now() - (o.full ? DUR[ph] * S : 0); frozen = null; covered = false; camera.position.set(0, 0, 10);
      return ph === 'idle' ? Promise.resolve() : new Promise((r) => { done = r; });
    },
    show(on) { shown = on; canvas.style.visibility = on ? '' : 'hidden'; },
    relayout() { layout(full); },
    finish() { if (phase !== 'idle') t0 = performance.now() - DUR[phase] * S - 1; },
    renderAt(ph, ms) { phase = ph; frozen = ms; camera.position.set(0, 0, 10); pose(ph, Math.min(ms, DUR[ph]), ms); renderer.render(scene, camera); },   // for frame checks
    thaw() { frozen = null; },
    dispose() { running = false; cancelAnimationFrame(raf); renderer.dispose(); canvas.remove(); },
    get phase() { return phase; },
    get kind() { return kind; },
  };
}
