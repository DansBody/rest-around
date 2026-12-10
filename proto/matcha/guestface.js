// The guest across the counter while you make the drink: a paper standee at the walk-up window (2026-12-10).
// History: a 3D model with a face atlas on a shell (12-09) broke up at phone size; a flat code-drawn face looked too
// unlike her; then gpt-image stickers of the same character on top of the view looked pasted on (soft render, white
// die-cut, out of the pixel look) and covered the glass when they reacted. Now the same art stands IN the shop, like a
// Paper Mario standee: it goes through the toon pipeline with everything else (pixel mode, outline, the shop's light),
// stands behind the window frame and the counter, so the glass and your hands are always in front of it.
// Each guest has one sheet: 3 x 2 busts of the same person, left to right, top row first: calm, blink, doubtful,
// interested, happy, too much (design/characters/stickers/, cut by tools/face/stickers.py into
// assets/faces/stickers/<key>.webp, the border taken off). The standee's mesh is its silhouette (a grid of the cell's
// alpha, one mesh per cell) so the outline pass draws round the figure, not round a square.
// Who stands there: a feeling guest is herself (by the cut-out name the loop sends, order.guest.img); anyone else is
// the grey citizen the shop walked up to the window for that number (proto/shop CITIZENS, kind = no * 3 mod 5); the
// inspector is a robot with no art yet, so the window stays as it was.
// It reacts in code (memory: animation in code), as paper would: a doubtful tilt, a lean in with little bobs, a hop and
// a spin, a shake and a lean back; it sways and blinks while it waits, and the result's grade gets a last face.
// Its say line leaves the count box and hangs above its head; when the camera turns away (the bowl, the lid, looked
// down on) the line docks top right with a small head sticker wearing the same face (<key>_head.webp). ?face=0 turns it all off; ?gx ?gy ?gz ?gs move it.
import * as THREE from 'three';
import { charToonMaterial } from '../../src/vtoon.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? +q.get(k) : d);
const DIR = 'assets/faces/stickers/';
const FEEL = { tall_girl_c: 'xiaoxing', tall_girl_a: 'kaoru', tall_boy_b: 'atai' };
const CITIZENS = ['citizen', 'office', 'student', 'grandma', 'delivery'];   // proto/shop CITIZENS, same order
const CELL = { calm: 0, blink: 1, doubt: 2, wow: 3, happy: 4, ugh: 5 };
const MOOD = { wait: 'calm', far: 'doubt', near: 'wow', ok: 'happy', over: 'ugh' };
const GRADE = { S: 'ok', A: 'ok', B: 'near', C: 'far', D: 'over', PASS: 'ok', WARN: 'far', FLAG: 'over' };
const GRID = 128;   // silhouette cells across one bust

/** One mesh per atlas cell: the cell's opaque pixels as row runs of quads, bottom-centred, one unit wide. */
function silhouettes(img) {
  const cv = document.createElement('canvas'); cv.width = GRID * 3; cv.height = GRID * 2;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
  const A = cx.getImageData(0, 0, cv.width, cv.height).data;
  const out = [];
  for (let c = 0; c < 6; c++) {
    const ox = (c % 3) * GRID, oy = (c < 3 ? 0 : 1) * GRID;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j < GRID; j++) {   // j counts up from the bottom
      const row = oy + GRID - 1 - j;
      for (let i = 0; i < GRID;) {
        if (A[((row * cv.width) + ox + i) * 4 + 3] < 128) { i++; continue; }
        let e = i; while (e < GRID && A[((row * cv.width) + ox + e) * 4 + 3] >= 128) e++;
        const n = pos.length / 3, x0 = i / GRID, x1 = e / GRID, y0 = j / GRID, y1 = (j + 1) / GRID;
        pos.push(x0 - 0.5, y0, 0, x1 - 0.5, y0, 0, x1 - 0.5, y1, 0, x0 - 0.5, y1, 0);
        uv.push(x0, y0, x1, y0, x1, y1, x0, y1);
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
        i = e;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 2 ? 1 : 0)), 3));
    g.setIndex(idx);
    out.push(g);
  }
  return out;
}

export function init(mt) {
  const { scene, camera, pipe, VIEWS } = mt;
  // where it stands: the bottom middle of the bust, outside the window strip, a little right of the glass (cm). Its
  // height is not fixed: each frame the bust's cut edge goes just under the sill as the camera sees it (a ray from
  // the camera past the sill's front edge, down to the standee's depth), so whichever view the step has, it stands at
  // the window with its chest behind the sill and never shows where the art ends. ?gy nudges it up or down.
  const SILL = { y: 11.2, z: -25.3 };   // the window frame's bottom bar (matcha.js, the room): its top front edge
  const G = { x: num('gx', 12), y: 0, dy: num('gy', 0), z: num('gz', -120), s: num('gs', 31) };
  let city = null;
  scene.traverse((o) => { if (o.isMesh && o.geometry?.parameters?.width === 160 && o.geometry.parameters.height === 22) city = o; });
  const cityAt = city && { p: city.position.clone(), s: city.scale.clone() };
  const views0 = { glass: { ...VIEWS.glass }, milk: { ...VIEWS.milk } };

  const css = document.createElement('style');
  css.textContent = `
body.face #count .say { display: none; }
body.face #ticket { right: auto; width: 250px; transform: rotate(-2deg) scale(.84); transform-origin: top left; padding: 8px 11px 9px; }
body.face #ticket .name { font-size: 18px; margin: 0 0 4px; }
body.face #ticket .line { display: none; }
body.face #ticket .chip { font-size: 11.5px; padding: 3px 8px 4px; }
#gbub { position: fixed; z-index: 30; pointer-events: none; transform: translate(-50%, -100%); width: max-content; max-width: 176px; font-size: 14px; font-weight: 800; line-height: 1.3;
  background: var(--foam); color: var(--espresso); border: 2px solid var(--espresso); border-radius: 14px; padding: 5px 10px; box-shadow: 0 3px 0 var(--espresso); transition: background .15s; }
#gbub[hidden] { display: none; }
#gbub::after { content: ""; position: absolute; left: 22px; bottom: -9px; width: 14px; height: 14px; background: inherit; border: 2px solid var(--espresso); border-top: 0; border-left: 0; transform: rotate(45deg) skew(8deg, 8deg); }
#gbub.wait { color: var(--roast); font-size: 12px; font-weight: 700; border-style: dashed; box-shadow: none; }
#gbub.near { color: var(--matcha-deep); }
#gbub.ok { color: #fff; background: var(--matcha-deep); }
#gbub.over { color: #fff; background: var(--coral); }
#gbub.dock { transform: none; right: 12px; left: auto !important; top: calc(max(10px, env(safe-area-inset-top)) + 8px) !important; padding-left: 50px; min-height: 44px; display: flex; align-items: center; }
#gbub.dock::after { display: none; }
#gbub i { display: none; }
#gbub.dock i { display: block; position: absolute; left: -8px; top: -14px; width: 60px; height: 60px; background-size: 300% 200%; background-position: 0 0; transform: rotate(-8deg); }
#gbub.pop { animation: gpop .28s cubic-bezier(.3,1.6,.5,1); }
@keyframes gpop { 0% { scale: .7; } 100% { scale: 1; } }`;
  document.head.appendChild(css);
  const bub = document.createElement('div'); bub.id = 'gbub'; bub.hidden = true; bub.innerHTML = '<i></i><span></span>'; document.body.appendChild(bub);

  // the standee: a pivot at its feet (so it tilts and spins like a cut-out on a stand) holding the silhouette mesh
  const pivot = new THREE.Group(); pivot.visible = false; scene.add(pivot);
  const mat = charToonMaterial(null, { glow: 0.28, alphaTest: 0.5 });
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; pivot.add(mesh);
  pipe.noShadow.push(pivot);   // casts none: at the window it is at the shadow map's far edge

  const sheets = {};   // key -> Promise of { tex, geo: [6 geometries] }
  function sheet(k) {
    return (sheets[k] ||= new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
        const head = new Image(); head.src = `${DIR}${k}_head.webp`;   // the docked line's small head sticker
        res({ tex, geo: silhouettes(img), head: head.src });
      };
      img.onerror = rej; img.src = `${DIR}${k}.webp`;
    }));
  }

  let key = null, cur = null, on = false, lastS = null, seen = 0, cell = -1;
  function setOn(v) {
    on = v; document.body.classList.toggle('face', v); pivot.visible = v;
    if (city) {
      if (v) { city.position.set(cityAt.p.x, 0, -260); city.scale.set(4.5, 7, 1); }   // the window shows the guest, not the painted city
      else { city.position.copy(cityAt.p); city.scale.copy(cityAt.s); }
    }
    // the camera sits lower at the glass and the milk so the window (and the guest) are in frame above the counter
    Object.assign(VIEWS.glass, v ? { t: new THREE.Vector3(1, 13, -4), dir: new THREE.Vector3(0, 0.34, 1) } : views0.glass);
    Object.assign(VIEWS.milk, v ? { t: new THREE.Vector3(5.9, 12, -4), dir: new THREE.Vector3(0, 0.36, 1) } : views0.milk);
    if (!v) bub.hidden = true;
  }
  function keyOf(S) {
    if (!S || S.std) return null;
    if (S.feel) return FEEL[S.order.guest?.img] || null;
    const no = S.no ?? ++seen;   // standalone: guests in turn
    return CITIZENS[(no * 3) % CITIZENS.length];
  }
  function order(S) {
    const k = keyOf(S);
    key = k; cur = null; cell = -1; setOn(false);
    if (!k) return;
    sheet(k).then((sh) => {
      if (key !== k) return;
      cur = sh; mat.uniforms.map.value = sh.tex;
      bub.querySelector('i').style.backgroundImage = `url(${sh.head})`;
      setOn(true);
    }, () => {});
  }

  // what is said now: the counter's taste line for a feeling guest, or the result card's grade for anyone
  const say = () => {
    const el = document.querySelector('#count .say');
    return el && !document.querySelector('#count').hidden ? { k: [...el.classList].find((c) => c !== 'say') || 'wait', t: el.textContent } : null;
  };
  const resultK = () => (document.querySelector('#result').hidden ? null : GRADE[document.querySelector('#rs-grade').textContent.trim()] || null);

  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  let k = 'wait', kt = 0, blinkAt = 0, text = '', last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const S = mt.S;
    if (S !== lastS) { lastS = S; order(S); k = 'wait'; kt = 0; text = ''; }
    if (!on || !cur) return;
    const s = say(), r = resultK(), nk = r || (s ? s.k : 'wait');
    if (nk !== k) { k = nk; kt = 0; }
    kt += dt;
    const sec = now / 1000;

    // the paper's moves, round its feet: strong at first, then a held pose
    const w = Math.exp(-kt * 1.4) * 0.7 + 0.3;
    // the feet never leave the sill (that would show the cut): bobs and hops are stretches up from the feet
    let rz = Math.sin(sec * 1.3) * 0.012, rx = 0, ry = -0.1, sq = 1 + Math.sin(sec * 2.1) * 0.008;   // a slow sway and breath
    if (k === 'far') { rz += 0.09 * w; ry -= 0.25 * w; }                                                // a doubtful tilt, half turned away
    if (k === 'near') { rx -= 0.16; sq += 0.05 * Math.abs(Math.sin(kt * 9)) * Math.exp(-kt * 2); }    // leaning in, little bobs
    if (k === 'ok') { sq += 0.14 * Math.max(0, Math.sin(Math.min(kt, 0.5) * Math.PI / 0.5)) + 0.04 * Math.sin(kt * 14) * Math.exp(-kt * 3); ry += Math.PI * 2 * Math.min(1, kt / 0.55); }   // a spring up and a spin
    if (k === 'over') { rz += 0.14 * Math.sin(kt * 22) * Math.exp(-kt * 2.6); rx += 0.22 * w; }        // a shake, leaning back
    // the sill seen from the camera, at the standee's depth; a tilt lifts one corner of the cut, so it sits that much lower
    const cp = camera.position, t = (G.z - cp.z) / (SILL.z - cp.z);
    G.y = cp.y + (SILL.y - cp.y) * t - 0.5 - G.s * 0.5 * Math.abs(Math.sin(rz)) + G.dy;
    pivot.position.set(G.x, G.y, G.z);
    pivot.rotation.set(rx, ry, rz);
    pivot.scale.set(G.s, G.s * sq, G.s);

    // the face: the mood's cell; a blink now and then, never over a face that already has its eyes shut
    let c = CELL[MOOD[k]];
    if (sec > blinkAt) { if (k === 'wait' || k === 'far' || k === 'near') c = CELL.blink; if (sec > blinkAt + 0.13) blinkAt = sec + 2.2 + Math.random() * 3; }
    if (q.has('cell')) c = +q.get('cell');
    if (c !== cell) {
      cell = c; mesh.geometry = cur.geo[c];
      mat.uniforms.uUvT.value.set(1 / 3, 1 / 2, (c % 3) / 3, c < 3 ? 0.5 : 0);
    }

    // the say line: above the head while the window is in view, docked top right when it is not
    bub.hidden = !s || !!r;
    if (bub.hidden) return;
    if (s.t !== text) { text = s.t; bub.querySelector('span').textContent = text.replace(/^「|」$/g, '');   // a speech bubble needs no quote marks
      bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop'); }
    bub.classList.remove('wait', 'far', 'near', 'ok', 'over'); bub.classList.add(s.k);
    v.set(G.x + G.s * 0.12, G.y + G.s * 0.98, G.z).project(camera);
    v2.set(G.x + G.s * 0.12, G.y + G.s * 0.45, G.z).project(camera);
    const x = (v.x * 0.5 + 0.5) * innerWidth, top = (-v.y * 0.5 + 0.5) * innerHeight, mid = (-v2.y * 0.5 + 0.5) * innerHeight;
    const shown = v.z < 1 && x > 0 && x < innerWidth && mid > 60 && mid < innerHeight * 0.62;
    bub.classList.toggle('dock', !shown);
    // docked, it keeps clear of the order ticket on its left (the head sticker hangs 8 px out of the bubble)
    const tk = document.querySelector('#ticket')?.getBoundingClientRect();
    bub.style.maxWidth = !shown && tk && tk.width ? `${Math.max(120, innerWidth - 12 - (tk.right + 8 + 8))}px` : '';
    if (!shown) bub.querySelector('i').style.backgroundPosition = `${(cell % 3) * 50}% ${cell < 3 ? 0 : 100}%`;   // the head sticker wears the same face
    if (shown) {
      const hw = bub.offsetWidth / 2 + 8;
      bub.style.left = `${Math.min(innerWidth - hw, Math.max(hw, x))}px`; bub.style.top = `${Math.max(bub.offsetHeight + 8, top)}px`;
    }
  }
  requestAnimationFrame(frame);
  window.__face = { G, pivot, order, get key() { return key; } };
}
