// Playtest log (2026-12-10): what a play session did, in timings, so "is making the same drink ten times fun?" and
// "every 30-40 s there is something only you can do" (design/core/CORE_DIRECTION.md 玩家要一直有事做) can be checked
// against real hands instead of a feeling. Read it on proto/playlog/ (same origin, so the phone keeps its own).
//   cupLog   inside proto/matcha: every cup's steps (time in each, time touching, time waiting after the › lit up,
//            swipes back, blocked swipes), the longest stretch without a touch, the grade
//   loopLog  inside proto/loop: the shop's timeline (arrivals, the read card, making, the awakening, regulars), and
//            the cups the counter sends back with each 'served'
// Stored in localStorage 'refillit.playlog' as { sessions: [...] }, newest last, the last 40 kept.
const KEY = 'refillit.playlog';
const now = () => performance.now();
const r1 = (x) => Math.round(x * 10) / 10;

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { sessions: [] }; } catch { return { sessions: [] }; } }
function newSession(src) {
  const d = load();
  const s = { id: Date.now().toString(36), src, at: new Date().toISOString(), ua: navigator.userAgent.includes('iPhone') ? 'iPhone' : navigator.userAgent.includes('Android') ? 'Android' : 'desktop', cups: [], ev: [] };
  d.sessions.push(s); d.sessions = d.sessions.slice(-40);
  localStorage.setItem(KEY, JSON.stringify(d));
  return s;
}
function put(s) {   // write this session back (the page may have more than one log open: replace by id)
  const d = load(), i = d.sessions.findIndex((x) => x.id === s.id);
  if (i >= 0) d.sessions[i] = s; else d.sessions.push(s);
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* full: the report still has what was saved */ }
}

// Touches: any pointer down on the page. "Touching" time is the time at least one finger is down.
function touchClock() {
  let down = 0, since = 0, lastTouch = now();
  const T = { total: 0, lastTouch: () => lastTouch, busy: () => down > 0 };
  addEventListener('pointerdown', () => { if (!down) since = now(); down++; lastTouch = now(); }, true);
  const up = () => { if (!down) return; down--; lastTouch = now(); if (!down) T.total += (now() - since) / 1000; };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  T.read = () => T.total + (down ? (now() - since) / 1000 : 0);
  return T;
}

// ---------------------------------------------------------------- the counter: one record per cup
export function cupLog({ embed }) {
  const T = touchClock();
  const sess = embed ? null : newSession('matcha');   // inside the loop, cups ride home on the 'served' message
  let cup = null, step = null, gapFrom = 0;
  const closeStep = () => {
    if (!step) return;
    const t = now();
    step.sec = r1((t - step.t0) / 1000); step.touch = r1(T.read() - step.touch0);
    if (step.cueAt) step.cueWait = r1((step.cueWait || 0) + (t - step.cueAt) / 1000);
    cup.steps.push({ id: step.id, sec: step.sec, touch: step.touch, cueWait: step.cueWait || 0, back: step.back || 0 });
    step = null;
  };
  // the longest stretch with no finger down while a cup is being made (the result card doesn't count)
  setInterval(() => {
    if (!cup || cup.end) return;
    if (T.busy()) { gapFrom = now(); return; }
    const g = (now() - Math.max(gapFrom, T.lastTouch())) / 1000;
    if (g > cup.maxGap) { cup.maxGap = r1(g); cup.maxGapAt = step?.id || ''; }
  }, 250);
  return (k, d = {}) => {
    const t = now();
    if (k === 'cup') {
      cup = { at: new Date().toISOString(), kind: d.kind, std: d.std, feel: d.feel, no: d.no ?? null, t0: t, steps: [], blocked: [], maxGap: 0, maxGapAt: '', touch0: T.read() };
      gapFrom = t; step = null;
    } else if (!cup) return null;
    else if (k === 'step') {
      const back = step && d.i < cup.stepI;
      closeStep();
      // a step visited again (swiped back) adds a new row: the report sums them per id
      step = { id: d.id, t0: t, touch0: T.read(), back: back ? 1 : 0 };
      cup.stepI = d.i;
    } else if (k === 'cue' && step) {
      if (d.on) step.cueAt = t;
      else if (step.cueAt) { step.cueWait = (step.cueWait || 0) + (t - step.cueAt) / 1000; step.cueAt = 0; }
    } else if (k === 'blocked') cup.blocked.push({ step: step?.id || '', why: d.why });
    else if (k === 'done') {
      closeStep();
      Object.assign(cup, { end: t, sec: r1((t - cup.t0) / 1000), touch: r1(T.read() - cup.touch0), grade: d.grade, total: d.total != null ? Math.round(d.total * 100) / 100 : null,
        items: (d.items || []).map((it) => ({ k: it.k, s: Math.round(it.s * 100) / 100 })), patrol: d.patrol || null });
    } else if (k === 'served') {
      if (!cup.end) return null;
      cup.resultSec = r1((t - cup.end) / 1000);   // time spent reading the result card
      const rec = { ...cup }; delete rec.t0; delete rec.end; delete rec.touch0; delete rec.stepI;
      if (sess) { sess.cups.push(rec); put(sess); }
      cup = null;
      return rec;
    }
    return null;
  };
}

// ---------------------------------------------------------------- the shop: a timeline
// ev: [t (s since the shop opened), kind, detail]. Kinds: open, arrive, take (a regular took one), regDone, begin (you
// started one: read card or straight to the counter), read / readOff, make, served, wake / wakeOff, tab.
export function loopLog() {
  const T = touchClock();
  const sess = newSession('loop');
  let t0 = null;
  const ev = (k, d) => {
    if (t0 == null && k !== 'open') return;
    if (k === 'open') t0 = now();
    sess.ev.push([r1((now() - t0) / 1000), k, d ?? null]);
    put(sess);
  };
  // every 5 s while the shop is open: what was on the player's plate (for the report's idle check)
  let sample = null;
  setInterval(() => {
    if (t0 == null || !sample) return;
    const s = sample();
    sess.ev.push([r1((now() - t0) / 1000), 'tick', { ...s, touch: r1(T.read()) }]);
    put(sess);
  }, 5000);
  return {
    ev,
    cup(rec) { if (rec) { sess.cups.push(rec); put(sess); } },
    sampler(fn) { sample = fn; },
  };
}
