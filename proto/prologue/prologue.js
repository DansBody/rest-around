// 序章：〈斷電的早晨〉 as a motion comic, the whole story (comic.js v3, design/prologue/COMIC_SCRIPT.md). Tap to advance;
// two beats are gated on the player's hands (unscrew the maintenance lid, whisk the first cup in the real 3D prototype).
// Comic pages 1-4 → the page shatters → whisk (3D, grey) → colour bleeds → awake collage (#p5) → pages 6-8 → DAY 1.
import { buildPages, pageBeats, PAGES, page, setMate } from './comic.js';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = $('#stage');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fit() { stage.style.transform = `scale(${Math.min(innerWidth / 430, innerHeight / 932)})`; }
addEventListener('resize', fit); fit();

let beat = -1, gate = null, busy = false;
const tapnote = $('#tapnote');
function setGate(g) { gate = g; tapnote.hidden = g !== 'tap'; }
function show(id, z = 1) { const p = $(id); p.classList.add('on'); p.style.zIndex = z; return p; }
function hide(id) { $(id).classList.remove('on'); }
let cur = null;   // the page on screen
function swapTo(id, z = 1) { if (cur && cur !== id) hide(cur); cur = id; return show(id, z); }

// ---------------------------------------------------------------- the frame breaks → whisk
function shards(cx, cy, n = 9) {
  const W = 430, H = 932, per = 2 * (W + H);
  const at = (t) => { t = ((t % per) + per) % per;   // a point on the border by perimeter distance, clockwise from top-left
    if (t < W) return [t, 0]; t -= W; if (t < H) return [W, t]; t -= H; if (t < W) return [W - t, H]; t -= W; return [0, H - t]; };
  const corners = [W, W + H, 2 * W + H, per];
  const cuts = Array.from({ length: n }, (_, i) => (i + 0.3 + Math.random() * 0.4) * per / n).sort((a, b) => a - b);
  return cuts.map((a, i) => {
    const b = i + 1 < n ? cuts[i + 1] : cuts[0] + per;
    const pts = [[cx, cy], at(a)];
    for (const c of [...corners, ...corners.map((x) => x + per)]) if (c > a && c < b) pts.push(at(c));
    pts.push(at(b));
    const mid = at((a + b) / 2);
    return { poly: pts.map(([x, y]) => `${(x / W * 100).toFixed(2)}% ${(y / H * 100).toFixed(2)}%`).join(','), dir: [mid[0] - cx, mid[1] - cy] };
  });
}
async function bShatter() {
  setGate(null);
  const pg = $('#c4'); show('#p4', 0);
  const [cx, cy] = page('c4').burst;
  const pieces = shards(cx, cy).map((s, i) => {
    const c = pg.cloneNode(true); c.removeAttribute('id'); c.classList.add('shard'); c.style.zIndex = 3;
    c.style.clipPath = `polygon(${s.poly})`; stage.appendChild(c);
    const L = Math.hypot(...s.dir) || 1, d = 900 / L;
    return c.animate([
      { transform: 'none' },
      { transform: `translate(${s.dir[0] * 0.04}px, ${s.dir[1] * 0.04}px) rotate(${(Math.random() - 0.5) * 4}deg)`, offset: 0.18 },
      { transform: `translate(${s.dir[0] * d}px, ${s.dir[1] * d + 500}px) rotate(${(Math.random() - 0.5) * 120}deg) scale(0.8)` },
    ], { duration: 1100 + Math.random() * 300, delay: 260 + i * 25, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
  });
  hide('#c4'); cur = null; navigator.vibrate?.(40);
  startWhisk();
  await Promise.all(pieces.map((a) => a.finished));
  $$('.shard').forEach((e) => e.remove());
}

// the first cup, drawn in ink: drag the cleaning brush through the bowl; every stroke leaves foam; the meter fills
let dist = 0;
const LIQ = { cx: 0.522, cy: 0.448, r: 0.28 };    // the liquid in bowl.jpg, as fractions of the square
const TIP = [0.71, 0.32];                      // the brush's bristle tip in brush_cut.png, as fractions of its size
function setupWhisk() {
  const box = $('#bowl'), cv = $('#foam'), g = cv.getContext('2d'), brush = $('#brush');
  let last = null;
  const local = (e) => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 406, (e.clientY - r.top) / r.height * 406]; };
  const place = ([x, y]) => { brush.style.transform = `translate(${x - TIP[0] * brush.offsetWidth}px, ${y - TIP[1] * brush.offsetHeight}px)`; };
  place([250, 230]);
  const foam = (x, y) => {   // a few soft cream dabs, kept inside the liquid
    const dx = x / 406 - LIQ.cx, dy = y / 406 - LIQ.cy; if (Math.hypot(dx, dy) > LIQ.r) return;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = `rgba(252, 249, 238, ${0.18 + Math.random() * 0.2})`;
      g.beginPath(); g.ellipse((x + (Math.random() - 0.5) * 22) * 2, (y + (Math.random() - 0.5) * 22) * 2, 6 + Math.random() * 14, 4 + Math.random() * 9, Math.random() * 3, 0, 7); g.fill();
    }
  };
  box.addEventListener('pointerdown', (e) => { if (gate !== 'whisk') return; e.preventDefault(); last = local(e); place(last); box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', (e) => {
    if (gate !== 'whisk' || !last || !e.buttons) return;
    const q = local(e), d = Math.hypot(q[0] - last[0], q[1] - last[1]);
    for (let t = 0; t < d; t += 8) foam(last[0] + (q[0] - last[0]) * t / d, last[1] + (q[1] - last[1]) * t / d);
    dist += d; last = q; place(q);
  });
  box.addEventListener('pointerup', () => { last = null; });
}
function startWhisk() {
  setGate('whisk');
  const meter = $('#meter');
  const tick = () => {
    if (gate !== 'whisk') return;
    const pr = Math.min(1, dist / 2400);
    meter.style.width = `${pr * 100}%`;
    if (pr >= 1 && !busy) { meter.parentElement.classList.add('full'); next(); return; }
    requestAnimationFrame(tick);
  };
  tick();
}
setupWhisk();

// ---------------------------------------------------------------- colour comes back
async function bTaste() {
  setGate(null);
  $('#whiskHint').style.opacity = 0;
  $('#brush').style.opacity = 0;
  $('#ring').classList.add('go'); $('#desat').classList.add('bleed'); navigator.vibrate?.([30, 60, 30]);
  await wait(900);
  $('#taste').classList.add('slam');
  await wait(1200);
  setGate('tap');
}

// ---------------------------------------------------------------- P5 awake: the reflection, in colour → make yourself
async function bAwake() {
  setGate(null);
  const p = swapTo('#p5', 4);
  requestAnimationFrame(() => p.classList.add('in'));
  await wait(1800);
  hide('#p4');
  setGate('gender');   // a stand-in for the character creator: the player's gender picks the coworker's
}
function pickGender(g) {
  if (gate !== 'gender') return;
  setMate(g === 'm');   // you are 男 → your coworker is a woman; 女 → a man
  next();
}

buildPages(stage, $('#p4'));
const ctx = { swapTo, setGate, wait, next: () => next() };
const before = pageBeats(['c1', 'c2', 'c3', 'c4'], ctx), after = pageBeats(['c6', 'c7', 'c8', 'c9'], ctx);
const first = before[0];
before[0] = async () => { show('#p4', -1); await first(); };   // the whisk page waits laid out behind the comic
const last = after.at(-1);
after[after.length - 1] = async () => { await last(); setGate(null); $('#skip').hidden = true; $('#replay').hidden = false; };
const BEATS = [...before, bShatter, bTaste, bAwake, ...after];

async function next() {
  if (busy || beat >= BEATS.length - 1) return;
  busy = true; beat++;
  try { await BEATS[beat](); } finally { busy = false; }
}
stage.addEventListener('click', () => { if (gate === 'tap') next(); });
// skip: straight to the end card
$('#skip').onclick = () => { [...PAGES.map((p) => '#' + p.id), '#p4', '#p5'].forEach(hide); cur = null; setGate(null); beat = BEATS.length - 2; busy = false; next(); };
$('#replay').onclick = () => location.reload();
$$('#pick button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); pickGender(b.dataset.g); }));
const g0 = new URLSearchParams(location.search).get('g');   // ?g=m|f picks ahead (for checking)

// ?b=N jumps straight to a beat (for checking frames)
const jump = +(new URLSearchParams(location.search).get('b') || 0);
(async () => {
  await next();
  while (beat < jump) {
    while (busy) await wait(50);
    if (gate === 'screws') { $$(`${cur} .screw`).forEach((s) => s.click()); await wait(80); continue; }
    if (gate === 'whisk') { dist = 99999; await wait(200); continue; }
    if (gate === 'gender') { pickGender(g0 || 'f'); await wait(80); continue; }
    await next();
  }
})();
window.__pro = { get beat() { return beat; }, get gate() { return gate; }, get dist() { return dist; }, get cur() { return cur; } };   // for checking
