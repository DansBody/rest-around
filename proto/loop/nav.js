// The bottom nav of UI v2 (decided 2026-12-08: "D slab", design/ui-explore/v2/kit/navkit.js + nav3d.js) made live in
// the loop: a tilted black slab under hazard tape, five skewed numbered segments; the current one widens in matcha with
// its English word, and a small Meshy-built model pops up above it and turns. Tabs open as you play:
//   店 always · 菜單 always · 常客 once someone has woken · 遠征 / 朋友 later (?tabs=all opens them all).
// Only the shop is real; the other four show their kit mock (design/ui-explore/v2/kit/tabs.html, sample data).
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';

const L = [['店面', 'SHOP', 'shop'], ['菜單', 'MENU', 'menu'], ['常客', 'REGULARS', 'regs'], ['遠征', 'EXPEDITION', 'exp'], ['朋友', 'FRIENDS', 'friends']];
const ICON = [
  '<path d="M3 10l2-6h14l2 6M4 10v10h16V10M3 10h18M9 20v-6h6v6"/>',
  '<path d="M5 3h14v18H5z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>',
  '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-4 3-6.5 6-6.5s6 2.5 6 6.5M16 5.5a3 3 0 010 5.6M18 14c2 .8 3 3 3 6"/>',
  '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8"/>',
].map((p) => `<svg class="i" viewBox="0 0 24 24">${p}</svg>`);
const LOCKED = ['', '', '喚醒第一位常客後開放', '喚醒 3 位常客後開放 · 之後做', '之後做：拜訪朋友的店'];

// the models: image-to-3d (meshy-t2 + meshy-n1) from the nav3d concept sheets; fitted to one height, stood on y = 0
const GLB = ['shop', 'cup', 'figure', 'compass', 'bubble'];
const FIT = [1.8, 2.0, 2.15, 1.85, 1.65];
const SWAY = [true, false, false, true, true];   // flat-backed models rock instead of spinning
const DIR = 'design/ui-explore/v2/nav3d/glb/';

export function makeNav({ isOpen, onTab, badge }) {
  const nav = document.getElementById('nav'), sl = nav.querySelector('.sl');
  const canvas = nav.querySelector('canvas'), shadow = nav.querySelector('.shadow');
  let on = 0;
  sl.innerHTML = L.map(() => '<div class="g"></div>').join('');
  const segs = [...sl.children];
  function paint() {
    segs.forEach((s, i) => {
      const open = isOpen(i);
      s.className = `g${i === on ? ' on' : ''}${open ? '' : ' lock'}`;
      s.innerHTML = i === on ? `<div>${ICON[i]}<span><span class="w">${L[i][1]}</span><span class="z">${L[i][0]}</span></span></div>`
        : open ? `<div>${ICON[i]}<span class="n">0${i + 1}</span></div>${badge(i) ? `<span class="bdg">${badge(i)}</span>` : ''}`
        : '<div><span class="qm">?</span></div>';
    });
  }
  segs.forEach((s, i) => s.addEventListener('click', () => {
    if (!isOpen(i)) { onTab(-1, LOCKED[i]); return; }
    if (i === on) return;
    on = i; paint(); show(i); onTab(i, L[i][2]);
  }));

  // the little stage over the current segment
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(96, 96, false);   // small: it marks the tab, it must not cover the page
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 1.6, 5.4); cam.lookAt(0, 0.75, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c847a, 1.3));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.6); sun.position.set(2, 4, 3); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xdff0c0, 1.6); rim.position.set(-3, 2, -3); scene.add(rim);
  const cache = [], loader = new GLTFLoader();
  const load = (i) => cache[i] || (cache[i] = loader.loadAsync(DIR + GLB[i] + '.glb').then((g) => {
    const root = g.scene, box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box.min.y, -c.z);
    // Meshy smart topology smooths normals across flat panels (dark diagonal triangles): split them again at 30°
    root.traverse((o) => { if (o.isMesh) { o.geometry = toCreasedNormals(o.geometry, Math.PI / 6); o.material.roughness = Math.max(0.45, o.material.roughness ?? 1); o.material.metalness = Math.min(0.3, o.material.metalness ?? 0); } });
    const w = new THREE.Group(); w.add(root); w.scale.setScalar(FIT[i] / size.y); w.userData.sway = SWAY[i];
    return w;
  }).catch(() => null));
  let model = null, old = null, t0 = 0, oldT = 0, want = 0;
  function show(i) {
    want = i;
    if (model) { old = model; oldT = performance.now(); model = null; }
    load(i).then((w) => {
      if (!w || want !== i) return;
      model = new THREE.Group(); model.add(w); model.userData.sway = w.userData.sway; model.scale.setScalar(0.001);
      scene.add(model); t0 = performance.now();
    });
  }
  const backOut = (x) => { const c = 2.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  (function tick(now) {
    requestAnimationFrame(tick);
    if (document.body.classList.contains('making')) return;   // hidden while making a drink: don't draw
    const nr = nav.getBoundingClientRect(), sr = segs[on].getBoundingClientRect(), cx = sr.left + sr.width / 2 - nr.left;
    canvas.style.left = `${cx - 48 + 6}px`; shadow.style.left = `${cx - 23 + 8}px`;
    shadow.style.opacity = model ? 1 : 0;
    if (model) {
      const k = Math.min(1, (now - t0) / 420);
      model.scale.setScalar(backOut(k));
      model.position.y = (1 - k) * -0.8 + Math.sin(now / 520) * 0.06;
      model.rotation.y = model.userData.sway ? Math.sin(now / 700) * 0.45 + (1 - k) * 2.5 : now / 900 + (1 - k) * 2.5;
    }
    if (old) {
      const j = Math.min(1, (now - oldT) / 160);
      old.scale.setScalar(1 - j); old.position.y -= 0.02;
      if (j >= 1) { scene.remove(old); old = null; }
    }
    r.render(scene, cam);
  })(performance.now());

  paint(); show(0);
  return { paint, go: (i) => segs[i].click(), get on() { return on; } };
}
