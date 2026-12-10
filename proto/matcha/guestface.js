// The guest across the counter while you make the drink (2026-12-09; picked over a 2D standee: one model per character
// for the shop and the counter, design/ui-explore/guest-face/compare_sheet.jpg).
// A feeling order whose guest has a cast model (CAST) brings her to the walk-up window behind the counter: the counter
// faces the street, so she stands outside it and the painted city strip moves far back to let the window show her.
// She reacts to each taste (the TASTE lines in matcha.js: far / near / ok / over) two ways:
//   motion  code-posed on top of her Idle clip (memory: animation in code): a doubtful tilt, quick nods, a hop, a head
//           shake pulling back; her head looks down at the glass while she waits
//   face    a drawn expression atlas on a thin shell over her baked face (faceShell: raycast onto the bind pose, parented
//           to the Head bone), so the face changes without rebuilding the model: calm, blink, doubtful, interested,
//           happy, too much. Drawn flat in code to the framing of design/characters/xiaoxing_v2/face/face_ref_front.png
//           (tools/face/xiaoxing_flat.py, 2026-12-10: the c01 toy face; the gpt-image sheet looked pasted on and broke up)
// Her say line leaves the count box and hangs by her head; when the camera turns away (the bowl, the lid, looked down
// on) it docks top right with her head icon. ?face=0 turns the whole thing off (the old count-box line).
// The loop sends the guest's cut-out name as order.guest.img (proto/loop/loop.js); a guest without a model keeps the
// old count-box line.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from '../../vendor/three/addons/utils/SkeletonUtils.js';
import { charToonMaterial } from '../../src/vtoon.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? +q.get(k) : d);
const CUT = 'design/ui-explore/v2/kit/cut/';
// per cut-out: the model, its face atlas (3 x 2 cells) and the face's square on the bind pose (model units, front view)
const CAST = {
  tall_girl_c: { model: 'Xiaoxing', face: 'assets/faces/xiaoxing_face_flat.webp', rect: { cx: 0.003, cy: 0.985, h: 0.105, cz: -0.03 } },
};
// atlas cells, left to right, top row first
const CELL = { calm: 0, blink: 1, doubt: 2, wow: 3, happy: 4, ugh: 5 };
const MOOD = { wait: 'calm', far: 'doubt', near: 'wow', ok: 'happy', over: 'ugh' };

// A thin shell over the face: a grid over the face square, each point set on the front-most surface there (a small
// z-buffer of the bind pose's triangles seen from the front; the raycaster's skinned hits came back in the armature's
// 0.01 space and missed), a little proud of it, uv straight from the square. A bang inside the square gets the
// drawing's own bang painted on it. Built in the Head bone's space, so it rides the head like the face it covers.
function faceShell(src, rect, mat, N = 22) {
  src.updateMatrixWorld(true);
  let body = null, head = null;
  src.traverse((m) => { if (m.isSkinnedMesh) body = m; if (m.isBone && m.name === 'Head') head = m; });
  const P = body.geometry.attributes.position, I = body.geometry.index;   // the bind pose is the model's own pose
  const x0 = rect.cx - rect.h, y0 = rect.cy - rect.h, S = rect.h * 2, step = S / N;
  const zb = new Float32Array((N + 1) * (N + 1)).fill(-1);
  const nT = I ? I.count / 3 : P.count / 3, vi = (t, k) => (I ? I.getX(t * 3 + k) : t * 3 + k);
  for (let t = 0; t < nT; t++) {
    const a = vi(t, 0), b = vi(t, 1), c = vi(t, 2);
    const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), bx = P.getX(b), by = P.getY(b), bz = P.getZ(b), cx = P.getX(c), cy = P.getY(c), cz = P.getZ(c);
    if (az < 0.04 && bz < 0.04 && cz < 0.04) continue;   // the back of the head
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / step)), i1 = Math.min(N, Math.floor((Math.max(ax, bx, cx) - x0) / step));
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / step)), j1 = Math.min(N, Math.floor((Math.max(ay, by, cy) - y0) / step));
    if (i0 > i1 || j0 > j1) continue;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + i * step, y = y0 + j * step;
      const w0 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, w1 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * az + w1 * bz + w2 * cz, k = j * (N + 1) + i;
      if (z > zb[k]) zb[k] = z;
    }
  }
  const pos = [], uv = [], nor = [], idx = [];
  let lastZ = rect.cz + rect.h;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = x0 + i * step, y = y0 + j * step, k = j * (N + 1) + i;
    const z = zb[k] > 0 ? zb[k] : lastZ; lastZ = z;
    // a round head's normal (from the skull's middle): smooth, so the toon terminator crosses the shell as one clean
    // line like the face under it
    const n = new THREE.Vector3(x - rect.cx, y - rect.cy, z - rect.cz).normalize();
    pos.push(x, y, z + 0.006); uv.push(i / N, j / N); nor.push(n.x, n.y, n.z);   // proud of the skin: the face is skinned to more than the head and bulges a little as she moves
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  g.applyMatrix4(head.matrixWorld.clone().invert());   // into the Head bone's space (untouched, it is the bind pose)
  g.normalizeNormals();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2;
  return m;
}

export function init(mt) {
  const { scene, camera, pipe, VIEWS } = mt;
  // where she stands: outside the window strip, a little right of the glass so it doesn't cover her face; ?gx ?gy ?gz ?gs
  const G = { x: num('gx', 10), y: num('gy', -75), z: num('gz', -120), s: num('gs', 85) };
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
#gbub { position: fixed; z-index: 30; pointer-events: none; transform: translate(-50%, -100%); width: max-content; max-width: 176px; font-size: 15px; font-weight: 800; line-height: 1.3;
  background: var(--foam); color: var(--espresso); border: 2px solid var(--espresso); border-radius: 14px; padding: 6px 10px; box-shadow: 0 3px 0 var(--espresso); transition: background .15s; }
#gbub[hidden] { display: none; }
#gbub::after { content: ""; position: absolute; left: 22px; bottom: -9px; width: 14px; height: 14px; background: inherit; border: 2px solid var(--espresso); border-top: 0; border-left: 0; transform: rotate(45deg) skew(8deg, 8deg); }
#gbub.wait { color: var(--roast); font-size: 12px; font-weight: 700; border-style: dashed; box-shadow: none; }
#gbub.near { color: var(--matcha-deep); }
#gbub.ok { color: #fff; background: var(--matcha-deep); }
#gbub.over { color: #fff; background: var(--coral); }
#gbub.dock { transform: none; right: 12px; left: auto !important; top: calc(max(10px, env(safe-area-inset-top)) + 4px) !important; padding-left: 52px; min-height: 44px; display: flex; align-items: center; }
#gbub.dock::after { display: none; }
#gbub img { display: none; }
#gbub.dock img { display: block; position: absolute; left: -6px; top: -8px; width: 54px; filter: drop-shadow(0 2px 0 var(--espresso)); }
#gbub.pop { animation: gpop .28s cubic-bezier(.3,1.6,.5,1); }
@keyframes gpop { 0% { scale: .7; } 100% { scale: 1; } }`;
  document.head.appendChild(css);
  const bub = document.createElement('div'); bub.id = 'gbub'; bub.hidden = true; bub.innerHTML = '<img alt=""><span></span>'; document.body.appendChild(bub);

  const loaded = {};   // model name -> Promise of a guest
  let guest = null, on = false;
  function load(c) {
    return (loaded[c.model] ||= new Promise((res) => new GLTFLoader().load(`assets/models/characters/${c.model}.glb`, (g) => {
      const tex = new THREE.TextureLoader().load(c.face, (t) => { t.colorSpace = THREE.SRGBColorSpace; });
      const fmat = charToonMaterial(tex, { transparent: true, glow: 0.12 });
      Object.assign(fmat, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });
      fmat.uniforms.uUvT.value.set(1 / 3, 1 / 2, 0, 0.5);
      const shell = faceShell(g.scene, c.rect, fmat);   // from the untouched bind pose, before the clone
      const o = SkeletonUtils.clone(g.scene); o.rotation.y = -0.12;
      let head = null, spine = null;
      o.traverse((m) => {
        if (m.isBone && m.name === 'Head') head = m;
        if (m.isBone && /spine/i.test(m.name) && !spine) spine = m;
        if (!m.isMesh) return;
        m.frustumCulled = false; m.material = charToonMaterial(m.material.map, { glow: 0.12 });
      });
      head.add(shell); pipe.fx.push(shell);   // colour pass only: no outline round the shell's square
      // she casts no shadow: out at the window she is at the shadow map's far edge, where her own hair and the shell
      // shadowed her face in jagged patches (and nothing in the shop is near enough to catch her shadow)
      pipe.noShadow.push(o);
      const rest = [head, spine].map((b) => [b, b.rotation.clone()]);   // the clip may not key them
      const mixer = new THREE.AnimationMixer(o);
      mixer.clipAction(g.animations.find((a) => a.name === 'Idle')).play();
      let blinkAt = 2, hop = 0;
      res({
        o, anchor: head,
        start(k) { if (k === 'ok') hop = 1; },
        tick(k, t, dt, sec) {
          for (const [b, r] of rest) b.rotation.copy(r);
          mixer.update(dt);
          const w = k === 'wait' ? 0 : Math.exp(-t * 1.2) * 0.8 + 0.2;   // strong at first, then a held pose
          let rx = 0.1, ry = 0, rz = 0;                                     // looking down at the glass
          if (k === 'far') { rz = 0.22 * w; rx += 0.05 * Math.sin(sec * 2); }                 // a doubtful tilt
          if (k === 'near') rx += 0.16 * Math.abs(Math.sin(t * 9)) * Math.exp(-t * 2);        // quick little nods
          if (k === 'ok') { rx += 0.3 * Math.sin(t * 7) * Math.exp(-t * 2.5); rz = -0.12 * w; }
          if (k === 'over') { ry = 0.45 * Math.sin(t * 16) * Math.exp(-t * 2.2); rx -= 0.18 * w; } // a head shake, pulling back
          head.rotation.x += rx; head.rotation.y += ry; head.rotation.z += rz;
          spine.rotation.x += k === 'near' ? 0.12 : k === 'over' ? -0.1 : 0;                   // leaning in / back
          hop = Math.max(0, hop - dt * 2.4);
          o.position.set(G.x, G.y + Math.sin(hop * Math.PI) * 6, G.z); o.scale.setScalar(G.s);
          // the face: the mood's cell; a blink now and then, but never over a face that already has its eyes shut
          let cell = CELL[MOOD[k]];
          if (sec > blinkAt) { if (k !== 'ok' && k !== 'over') cell = CELL.blink; if (sec > blinkAt + 0.13) blinkAt = sec + 2.2 + Math.random() * 3; }
          if (q.has('cell')) cell = +q.get('cell');
          fmat.uniforms.uUvT.value.set(1 / 3, 1 / 2, (cell % 3) / 3, cell < 3 ? 0.5 : 0);
        },
      });
    })));
  }

  // per order: on for a feeling guest who has a model, off (everything as it was) for anyone else
  function setOn(v) {
    on = v; document.body.classList.toggle('face', v);
    if (city) {
      if (v) { city.position.set(cityAt.p.x, 0, -260); city.scale.set(4.5, 7, 1); }   // the window shows her, not the painted city
      else { city.position.copy(cityAt.p); city.scale.copy(cityAt.s); }
    }
    // the camera sits lower at the glass and the milk so the window (and her) are in frame above the counter
    Object.assign(VIEWS.glass, v ? { t: new THREE.Vector3(1, 13, -4), dir: new THREE.Vector3(0, 0.34, 1) } : views0.glass);
    Object.assign(VIEWS.milk, v ? { t: new THREE.Vector3(5.9, 12, -4), dir: new THREE.Vector3(0, 0.36, 1) } : views0.milk);
    if (guest) guest.o.visible = v;
    if (!v) bub.hidden = true;
  }
  function order(o) {
    const c = o?.feel && CAST[o.guest?.img];
    if (guest) { guest.o.visible = false; guest = null; }
    setOn(!!c);
    if (!c) return;
    bub.querySelector('img').src = `${CUT}${o.guest.img}_head.png`;
    load(c).then((gu) => { if (!on) return; if (!gu.o.parent) scene.add(gu.o); guest = gu; gu.o.visible = true; });
  }
  addEventListener('message', (e) => { if (e.data?.cmd === 'make') order(e.data.order); });
  if (mt.S?.feel) order({ feel: true, guest: mt.S.order.guest });   // an order that came in before this module did

  // each frame: what she says now, her reaction, and where her bubble goes
  const say = () => { const el = document.querySelector('#count .say'); return el && !document.querySelector('#count').hidden ? { k: [...el.classList].find((c) => c !== 'say') || 'wait', t: el.textContent } : null; };
  const v = new THREE.Vector3();
  let k = 'wait', kt = 0, text = '', last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    requestAnimationFrame(frame);
    if (!on) return;
    const s = say(), nk = s ? s.k : 'wait';
    if (nk !== k) { k = nk; kt = 0; guest?.start(k); }
    kt += dt;
    if (guest) guest.tick(k, kt, dt, now / 1000);
    bub.hidden = !s;
    if (!s) return;
    if (s.t !== text) { text = s.t; bub.querySelector('span').textContent = text; bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop'); }
    bub.classList.remove('wait', 'far', 'near', 'ok', 'over'); bub.classList.add(k);
    let shown = false;
    if (guest) {
      guest.o.updateMatrixWorld(true);
      guest.anchor.getWorldPosition(v); v.y += 12; v.project(camera);
      const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
      shown = v.z < 1 && x > 40 && x < innerWidth - 40 && y > 90 && y < innerHeight * 0.62;
      if (shown) { const hw = bub.offsetWidth / 2 + 8; bub.style.left = `${Math.min(innerWidth - hw, Math.max(hw, x + 40))}px`; bub.style.top = `${y}px`; }
    }
    bub.classList.toggle('dock', !shown);
  }
  requestAnimationFrame(frame);
  window.__face = { G, order, get guest() { return guest; } };
}
