// The guest across the counter while you make the drink: a die-cut sticker at the walk-up window (2026-12-10).
// Before this a 3D model stood there with a face atlas on a shell (2026-12-09); the user found the face broke up, then
// that a flat code-drawn face looked too unlike her, and asked for gpt-image stickers of the same character instead,
// for every guest, not only Xiaoxing. Each guest has one sheet: 3 x 2 busts of the same person, left to right, top row
// first: calm, blink, doubtful, interested, happy, too much (design/characters/stickers/, cut by tools/face/stickers.py
// into assets/faces/stickers/<key>.webp).
// Who stands there: a feeling guest is herself (by the cut-out name the loop sends, order.guest.img); anyone else is
// the grey citizen the shop walked up to the window for that number (proto/shop CITIZENS, kind = no * 3 mod 5); the
// inspector is a robot with no art yet, so the window stays empty.
// The sticker sits on top of the 3D view (crisp: the pixel mode would crush a face this small), pinned to where the
// window is on screen, and reacts in code (memory: animation in code): a doubtful tilt, quick nods, a hop, a shake
// pulling back; it blinks now and then and breathes while it waits. The result card's grade gets a last face.
// Her say line leaves the count box and hangs by the sticker; when the camera turns away (the bowl, the lid, looked
// down on) the sticker hides and the line docks top right with the calm face as its icon. ?face=0 turns it all off.
import * as THREE from 'three';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? +q.get(k) : d);
const DIR = 'assets/faces/stickers/';
const FEEL = { tall_girl_c: 'xiaoxing', tall_girl_a: 'kaoru', tall_boy_b: 'atai' };
const CITIZENS = ['citizen', 'office', 'student', 'grandma', 'delivery'];   // proto/shop CITIZENS, same order
const CELL = { calm: 0, blink: 1, doubt: 2, wow: 3, happy: 4, ugh: 5 };
const MOOD = { wait: 'calm', far: 'doubt', near: 'wow', ok: 'happy', over: 'ugh' };
const GRADE = { S: 'ok', A: 'ok', B: 'near', C: 'far', D: 'over', PASS: 'ok', WARN: 'far', FLAG: 'over' };

export function init(mt) {
  const { scene, camera, VIEWS } = mt;
  // the window's middle, where the guest's head is (centimetres, the counter's own space); ?gx ?gy ?gz ?gs to tune
  const AT = new THREE.Vector3(num('gx', 10), num('gy', 6), num('gz', -120));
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
#gst { position: fixed; z-index: 4; pointer-events: none; width: min(58vw, 290px); aspect-ratio: 1; transform: translate(-50%, -27%); }
#gst[hidden] { display: none; }
#gst .face { position: absolute; inset: 0; background-size: 300% 200%; background-repeat: no-repeat; transform-origin: 50% 85%;
  filter: drop-shadow(0 3px 0 rgba(23,18,15,.25)); }
#gst.wait .face { animation: gbreath 3.2s ease-in-out infinite; }
@keyframes gbreath { 50% { transform: translateY(-1.5%) scale(1.01); } }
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
#gbub i { display: none; }
#gbub.dock i { display: block; position: absolute; left: -10px; top: -14px; width: 62px; height: 62px; background-size: 300% 200%; background-position: 0 0; }
#gbub.pop { animation: gpop .28s cubic-bezier(.3,1.6,.5,1); }
@keyframes gpop { 0% { scale: .7; } 100% { scale: 1; } }`;
  document.head.appendChild(css);
  const st = document.createElement('div'); st.id = 'gst'; st.hidden = true; st.innerHTML = '<div class="face"></div>'; document.body.appendChild(st);
  const face = st.firstChild;
  const bub = document.createElement('div'); bub.id = 'gbub'; bub.hidden = true; bub.innerHTML = '<i></i><span></span>'; document.body.appendChild(bub);
  const cellPos = (c) => `${(c % 3) * 50}% ${c < 3 ? 0 : 100}%`;

  let key = null, on = false, lastS = null, seen = 0;
  const ok = {};   // key -> sheet loaded (a missing sheet leaves the window as it was)
  function setOn(v) {
    on = v; document.body.classList.toggle('face', v);
    if (city) {
      if (v) { city.position.set(cityAt.p.x, 0, -260); city.scale.set(4.5, 7, 1); }   // the window shows the guest, not the painted city
      else { city.position.copy(cityAt.p); city.scale.copy(cityAt.s); }
    }
    // the camera sits lower at the glass and the milk so the window (and the guest) are in frame above the counter
    Object.assign(VIEWS.glass, v ? { t: new THREE.Vector3(1, 13, -4), dir: new THREE.Vector3(0, 0.34, 1) } : views0.glass);
    Object.assign(VIEWS.milk, v ? { t: new THREE.Vector3(5.9, 12, -4), dir: new THREE.Vector3(0, 0.36, 1) } : views0.milk);
    if (!v) { st.hidden = true; bub.hidden = true; }
  }
  function keyOf(S) {
    if (!S || S.std) return null;
    const img = S.order.guest?.img;
    if (S.feel) return FEEL[img] || null;
    const no = S.no ?? ++seen;   // standalone: guests in turn
    return CITIZENS[(no * 3) % CITIZENS.length];
  }
  function order(S) {
    const k = keyOf(S);
    key = k; setOn(false);
    if (!k) return;
    const url = `${DIR}${k}.webp`;
    const go = () => { if (key !== k) return; face.style.backgroundImage = `url(${url})`; bub.querySelector('i').style.backgroundImage = `url(${url})`; setOn(true); };
    if (ok[k]) { go(); return; }
    const im = new Image(); im.onload = () => { ok[k] = true; go(); }; im.src = url;
  }

  // what is said now: the counter's taste line for a feeling guest, or the result card's grade for anyone
  const say = () => {
    const el = document.querySelector('#count .say');
    return el && !document.querySelector('#count').hidden ? { k: [...el.classList].find((c) => c !== 'say') || 'wait', t: el.textContent } : null;
  };
  const resultK = () => (document.querySelector('#result').hidden ? null : GRADE[document.querySelector('#rs-grade').textContent.trim()] || null);
  // a reaction: one short gesture in code, then the held face
  const MOVES = {
    far: [{ transform: 'rotate(0)' }, { transform: 'rotate(-7deg) translateX(-2%)' }, { transform: 'rotate(-5deg) translateX(-1%)' }],
    near: [{ transform: 'translateY(0)' }, { transform: 'translateY(4%)' }, { transform: 'translateY(0)' }, { transform: 'translateY(3%)' }, { transform: 'translateY(0)' }],
    ok: [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-12%) scale(1.06)', offset: 0.35 }, { transform: 'translateY(1%) scale(.97, 1.03)', offset: 0.7 }, { transform: 'translateY(0) scale(1)' }],
    over: [{ transform: 'translateX(0)' }, { transform: 'translateX(-5%) rotate(-3deg)' }, { transform: 'translateX(5%) rotate(3deg)' }, { transform: 'translateX(-3%)' }, { transform: 'translateY(3%) scale(.96)' }],
  };
  const v = new THREE.Vector3();
  let k = 'wait', blinkAt = 0, text = '';
  function frame(now) {
    requestAnimationFrame(frame);
    const S = mt.S;
    if (S !== lastS) { lastS = S; order(S); k = 'wait'; text = ''; }
    if (!on) return;
    const s = say(), r = resultK(), nk = r || (s ? s.k : 'wait');
    if (nk !== k) {
      k = nk; st.className = k;
      if (MOVES[k]) face.animate(MOVES[k], { duration: k === 'near' ? 520 : k === 'ok' ? 560 : 480, easing: 'ease-out', fill: k === 'far' || k === 'over' ? 'forwards' : 'none' });
      else face.getAnimations().forEach((a) => a.cancel());
    }
    // the face: the mood's cell; a blink now and then, never over a face that already has its eyes shut
    const sec = now / 1000;
    let cell = CELL[MOOD[k]];
    if (sec > blinkAt) { if (k === 'wait' || k === 'far' || k === 'near') cell = CELL.blink; if (sec > blinkAt + 0.13) blinkAt = sec + 2.2 + Math.random() * 3; }
    if (q.has('cell')) cell = +q.get('cell');
    face.style.backgroundPosition = cellPos(cell);

    // pinned to the window while it is on screen; hidden when the camera looks elsewhere
    v.copy(AT).project(camera);
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    const shown = v.z < 1 && x > 0 && x < innerWidth && y > 40 && y < innerHeight * 0.6;
    st.hidden = !shown;
    if (shown) { st.style.left = `${x}px`; st.style.top = `${y}px`; }

    const line = s;
    bub.hidden = !line || !!r;
    if (bub.hidden) return;
    if (line.t !== text) { text = line.t; bub.querySelector('span').textContent = text; bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop'); }
    bub.classList.remove('wait', 'far', 'near', 'ok', 'over'); bub.classList.add(line.k);
    if (shown) {
      const w = st.offsetWidth, hw = bub.offsetWidth / 2 + 8;
      bub.style.left = `${Math.min(innerWidth - hw, Math.max(hw, x + w * 0.32))}px`; bub.style.top = `${y - w * 0.2}px`;
    }
    bub.classList.toggle('dock', !shown);
  }
  requestAnimationFrame(frame);
  window.__face = { AT, order, get key() { return key; } };
}
