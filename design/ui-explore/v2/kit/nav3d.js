// Slab nav (variant D) made live: tap a segment and a small 3D model pops out above it and turns.
// Loaded as a module by shop.html; only runs with ?nav=D. Models are built in code (toon shading + an ink back-face hull),
// one per tab: shop = a tiny stall, menu = an iced matcha latte, regulars = a chibi figurine, expedition = a compass,
// friends = a speech bubble.
import * as THREE from 'three';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from '/vendor/three/addons/utils/BufferGeometryUtils.js';

const q = new URLSearchParams(location.search);
if (q.get('nav') === 'D') {
  const L = [['店面', 'SHOP'], ['菜單', 'MENU'], ['常客', 'REGULARS'], ['遠征', 'EXPEDITION'], ['朋友', 'FRIENDS']];
  const icons = [...document.getElementById('t-nav-icons').content.querySelectorAll('svg')].map((s) => s.outerHTML.replace('<svg', '<svg class="i"'));
  const C = { ink: 0x17120f, oat: 0xece7de, foam: 0xfaf8f3, matcha: 0xa8bc72, matchaD: 0x7e9450, coral: 0xff6b4a, kraft: 0xc9a77b, skin: 0xf6d2b8, hair: 0x5a3a28, orange: 0xd9772b, glass: 0xdfe9ee, milk: 0xf3efe4 };

  // a 3-step toon ramp so every model reads as flat ink-and-cel art
  const ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]), 3, 1);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  const inkMat = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });
  function part(geo, color, opts = {}) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color, gradientMap: ramp, transparent: !!opts.opacity, opacity: opts.opacity ?? 1 }));
    g.add(m);
    if (opts.outline !== false) { const o = new THREE.Mesh(geo, inkMat); o.scale.setScalar(opts.hull ?? 1.13); g.add(o); }
    return g;
  }
  const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

  function shop() {
    const g = new THREE.Group();
    g.add(at(part(new THREE.BoxGeometry(1.3, 0.9, 0.9), C.oat), 0, 0.45, 0));
    g.add(at(part(new THREE.BoxGeometry(1.42, 0.14, 1.0), C.ink, { outline: false }), 0, 0.97, 0));
    for (let i = 0; i < 6; i++) g.add(at(part(new THREE.BoxGeometry(0.24, 0.07, 0.36), i % 2 ? C.foam : C.matcha, { hull: 1.12 }), -0.6 + i * 0.24, 0.78, 0.58, 0.5));
    g.add(at(part(new THREE.BoxGeometry(0.8, 0.42, 0.05), 0x3b4652, { outline: false }), -0.1, 0.36, 0.46));
    g.add(at(part(new THREE.BoxGeometry(0.22, 0.6, 0.05), C.kraft), 0.45, 0.3, 0.46));
    g.add(at(part(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20), C.matcha), 0.4, 1.2, 0.2, Math.PI / 2));
    return g;
  }
  function cup() {
    const g = new THREE.Group();
    g.add(at(part(new THREE.CylinderGeometry(0.42, 0.33, 0.5, 28), C.matcha, { outline: false }), 0, 0.27, 0));
    g.add(at(part(new THREE.CylinderGeometry(0.47, 0.42, 0.5, 28), C.milk, { outline: false }), 0, 0.77, 0));
    g.add(at(part(new THREE.CylinderGeometry(0.5, 0.36, 1.1, 28, 1, true), C.glass, { opacity: 0.35, hull: 1.05 }), 0, 0.55, 0));
    g.add(at(part(new THREE.CylinderGeometry(0.47, 0.42, 0.34, 28), C.kraft, { hull: 1.05 }), 0, 0.5, 0));
    g.add(at(part(new THREE.SphereGeometry(0.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), C.glass, { opacity: 0.45, hull: 1.04 }), 0, 1.1, 0));
    g.add(at(part(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), C.foam, { hull: 1.4 }), 0.12, 1.45, 0, 0, 0, -0.25));
    return g;
  }
  function figure() {
    const g = new THREE.Group();
    g.add(at(part(new THREE.CapsuleGeometry(0.3, 0.3, 6, 16), C.orange), 0, 0.45, 0));
    g.add(at(part(new THREE.SphereGeometry(0.46, 24, 18), C.skin), 0, 1.18, 0));
    const hair = part(new THREE.SphereGeometry(0.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), C.hair);
    g.add(at(hair, 0, 1.24, -0.03, -0.25));
    for (const s of [-1, 1]) g.add(at(part(new THREE.SphereGeometry(0.06, 10, 8), C.ink, { outline: false }), s * 0.16, 1.14, 0.42));
    g.add(at(part(new THREE.ConeGeometry(0.09, 0.2, 4), C.matcha, { hull: 1.2 }), 0.16, 0.66, 0.27, 0.3, 0, -0.6));
    return g;
  }
  function compass() {
    const g = new THREE.Group();
    const face = new THREE.Group();
    face.add(at(part(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 36), C.foam, { hull: 1.06 }), 0, 0, 0));
    face.add(at(part(new THREE.TorusGeometry(0.72, 0.07, 10, 36), C.kraft, { outline: false }), 0, 0, 0, Math.PI / 2));
    const needle = new THREE.Group();
    needle.add(at(part(new THREE.ConeGeometry(0.17, 0.62, 4), C.coral, { hull: 1.15 }), 0, 0.2, 0.31, Math.PI / 2));
    needle.add(at(part(new THREE.ConeGeometry(0.17, 0.62, 4), C.ink, { outline: false }), 0, 0.2, -0.31, -Math.PI / 2));
    face.add(needle); face.userData.needle = needle;
    face.rotation.x = 1.35; face.position.y = 0.8;
    g.add(face); g.userData.needle = needle; g.userData.sway = true;
    return g;
  }
  function bubble() {
    const g = new THREE.Group();
    const b = part(new THREE.CapsuleGeometry(0.42, 0.55, 6, 18), C.matcha); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.55);
    g.add(at(b, 0, 0.85, 0, 0, 0, Math.PI / 2));
    g.add(at(part(new THREE.ConeGeometry(0.16, 0.36, 8), C.matcha, { hull: 1.1 }), -0.35, 0.36, 0, 0, 0, -0.5));
    for (let i = -1; i <= 1; i++) g.add(at(part(new THREE.SphereGeometry(0.08, 10, 8), C.ink, { outline: false }), i * 0.26, 0.85, 0.24));
    return g;
  }
  const CODE_MAKERS = [shop, cup, figure, compass, bubble];

  // Meshy models (realistic streetwear look, 2026-12-08): image-to-3d meshy-t2 + meshy-n1 from ../nav3d/in_*.png.
  // Each GLB is fitted to the same height, centred and stood on y=0. ?models=code brings back the toon models above.
  const useCode = q.get('models') === 'code';
  const GLB = ['shop', 'cup', 'figure', 'compass', 'bubble'];
  const FIT = [1.8, 2.0, 2.15, 1.85, 1.65];      // world height per tab, the camera frames ~2 units
  const SWAY = [true, false, false, true, true];   // flat-backed models rock instead of spinning
  const loaded = [];
  const loader = new GLTFLoader();
  const ready = useCode ? Promise.resolve() : Promise.all(GLB.map((n, i) => loader.loadAsync(`../nav3d/glb/${n}.glb`).then((g) => {
    const root = g.scene;
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box.min.y, -c.z);
    const wrap = new THREE.Group(); wrap.add(root); wrap.scale.setScalar(FIT[i] / size.y);
    // Meshy smart-topology meshes come with smooth normals across big flat panels, which paints dark diagonal
    // triangles on boxes; re-split normals at 30° so panels go flat and cups stay round.
    root.traverse((o) => { if (o.isMesh) o.geometry = toCreasedNormals(o.geometry, Math.PI / 6); });
    root.traverse((o) => { if (o.isMesh && o.material) { o.material.roughness = Math.max(0.45, o.material.roughness ?? 1); o.material.metalness = Math.min(0.3, o.material.metalness ?? 0); } });
    loaded[i] = wrap;
  })));
  const MAKERS = GLB.map((_, i) => () => {
    if (useCode || !loaded[i]) return CODE_MAKERS[i]();
    const g = new THREE.Group(); g.add(loaded[i].clone(true)); g.userData.sway = SWAY[i];
    return g;
  });

  const css = `
.vD .g{transition:flex-grow .32s cubic-bezier(.2,1.4,.4,1),background .2s,transform .32s cubic-bezier(.2,1.4,.4,1);cursor:pointer}
.vD .g.on{flex-grow:2.7}
.vD .g > div{transition:opacity .15s}
.vD .stage{position:absolute;width:150px;height:150px;bottom:66px;z-index:5;pointer-events:none}
.vD .shadow{position:absolute;bottom:92px;width:70px;height:10px;border-radius:50%;background:rgba(23,18,15,.25);z-index:4;pointer-events:none;transition:opacity .2s}
`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

  document.querySelectorAll('.screen .nav.vD').forEach((nav) => {
    const segs = [...nav.querySelectorAll('.g')];
    const open = segs.filter((s) => !s.classList.contains('lock')).length;
    const extras = segs.map((s) => [...s.querySelectorAll('.bdg,.tmr')].map((e) => e.outerHTML).join(''));
    let on = 0;
    const paint = () => segs.forEach((s, i) => {
      if (i >= open) return;
      s.classList.toggle('on', i === on);
      s.innerHTML = (i === on
        ? `<div>${icons[i]}<span><span class="w">${L[i][1]}</span><span class="z">${L[i][0]}</span></span></div>`
        : `<div>${icons[i]}<span class="n">0${i + 1}</span></div>`) + (i === on ? '' : extras[i]);
    });

    // the little stage that floats above the current segment
    const canvas = document.createElement('canvas'); canvas.className = 'stage';
    const shadow = document.createElement('div'); shadow.className = 'shadow';
    nav.append(shadow, canvas);
    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 3)); r.setSize(150, 150, false);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.6, 5.4); cam.lookAt(0, 0.75, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = useCode ? 1 : 1.15;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8c847a, useCode ? 1.6 : 1.3));
    const sun = new THREE.DirectionalLight(0xfff4e6, useCode ? 2.2 : 2.6); sun.position.set(2, 4, 3); scene.add(sun);
    if (!useCode) { const rim = new THREE.DirectionalLight(0xdff0c0, 1.6); rim.position.set(-3, 2, -3); scene.add(rim); }
    const holder = new THREE.Group(); scene.add(holder);
    let model = null, t0 = performance.now(), old = null, oldT = 0;

    function pick(i) {
      if (i >= open || (i === on && model)) return;
      if (model) { old = model; oldT = performance.now(); }
      on = i; paint();
      model = MAKERS[i](); model.scale.setScalar(0.001); holder.add(model); t0 = performance.now();
    }
    segs.forEach((s, i) => s.addEventListener('click', () => pick(i)));
    paint();
    ready.then(() => { if (model) holder.remove(model); model = MAKERS[on](); holder.add(model); t0 = performance.now(); if (q.has('tab')) pick(+q.get('tab')); window.__nav3dReady = true; });

    const backOut = (x) => { const c = 2.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
    (function tick(now) {
      const seg = segs[on], nr = nav.getBoundingClientRect(), sr = seg.getBoundingClientRect();
      const scale = nr.width / nav.offsetWidth || 1;   // the mock may be drawn scaled
      const cx = (sr.left + sr.width / 2 - nr.left) / scale;
      canvas.style.left = `${cx - 75 + 10}px`; shadow.style.left = `${cx - 35 + 12}px`;
      const k = Math.min(1, (now - t0) / 420);
      if (model) {
        model.scale.setScalar(1.0 * backOut(k));
        model.position.y = (1 - k) * -0.8 + Math.sin(now / 520) * 0.06;
        model.rotation.y = model.userData.sway ? Math.sin(now / 700) * 0.45 + (1 - k) * 2.5 : now / 900 + (1 - k) * 2.5;
        if (model.userData.needle) model.userData.needle.rotation.y = Math.sin(now / 300) * 0.5;
      }
      if (old) {
        const j = Math.min(1, (now - oldT) / 160);
        old.scale.setScalar(1.0 * (1 - j)); old.position.y -= 0.02;
        if (j >= 1) { holder.remove(old); old = null; }
      }
      r.render(scene, cam);
      requestAnimationFrame(tick);
    })(performance.now());
  });
}
