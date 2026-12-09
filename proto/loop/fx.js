// Transitions for the shop's loop (proto/loop), 2026-12-09. Presentation only: loop.js keeps flipping `hidden` and
// body classes exactly as before (its own checks read them), and this module animates around those flips.
// The motion rules are UI v2's (design/ui-explore/v2/DIRECTION.md 第四題, kit/motion.html):
//   the frame snaps, the content grows in (40–60 ms apart) · panels stop hard (out-expo), stickers bounce (back),
//   transitions ≤ 450 ms · between tabs a milk splash wipes across (~450 ms) · only transform / opacity / clip-path
//   · "reduce motion" → a 120 ms fade.
// Everything here can be interrupted: a newer change cancels or continues whatever is in flight, never stacks on it.
//   • .layer panels and #patrolbar: a MutationObserver on `hidden`. When one is hidden it keeps drawing (.fx-out)
//     until its exit has played; shown again meanwhile, the exit is dropped and it enters from where it is.
//   • tabs: tab() is called just before loop.js flips #menuv / #tabview / body.tab. What was on screen stays on screen
//     (.fx-keep), the new page waits (.fx-wait) until the milk covers everything, then they swap and the milk slides off.
//     A tap during the wipe re-aims the same sheet, so two pages never show at once.
//   • the HUD (YOU, money, the queue, MAKE…) grows back in whenever the shop comes back: a tab back to 店面, or the
//     making counter's iris closing.
const OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.55,0,.9,.4)', BACK = 'cubic-bezier(.3,1.6,.5,1)';
const SLAP = 'cubic-bezier(.2,1.3,.4,1)', POP = 'cubic-bezier(.2,1.4,.4,1)';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const body = document.body;

// ---------------------------------------------------------------- bookkeeping: every animation belongs to an owner
const NEUTRAL = { translate: '0px 0px', rotate: '0deg', scale: '1', opacity: 1 };
function run(owner, el, frames, o) {
  if (!el) return null;
  // one keyframe = "from here to how the CSS has it"
  if (frames.length === 1) frames = [frames[0], Object.fromEntries(Object.keys(frames[0]).map((k) => [k, NEUTRAL[k]]))];
  const a = el.animate(frames, { fill: 'backwards', ...o });
  (owner._fx ||= []).push(a);
  return a;
}
function stop(owner) { (owner._fx || []).forEach((a) => a.cancel()); owner._fx = []; }
// exits: only the end is given, so they start from wherever the entrance had got to
function leave(owner, el, to, o) {
  if (!el) return null;
  const a = el.animate([to], { fill: 'forwards', easing: IN, ...o });
  (owner._fx ||= []).push(a);
  return a;
}
function stagger(owner, els, from, { d0 = 0, step = 45, max = 7, dur = 240, easing = OUT } = {}) {
  els.slice(0, max).forEach((e, i) => run(owner, e, [from], { duration: dur, delay: d0 + i * step, easing }));
}

// a one-frame white flash (rule 6: a slam may be preceded by one white frame)
const flash = Object.assign(document.createElement('div'), { id: 'fxflash' });
body.appendChild(flash);
const doFlash = () => !reduce.matches && flash.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 160 });

// ---------------------------------------------------------------- panels (.layer) and the patrol bar
const fade = (L, dur = 100) => run(L, L, [{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: 'linear' });
const fadeOut = (L, dur = 220, delay = 40) => leave(L, L, { opacity: 0 }, { duration: dur, delay, easing: 'linear' });
const sheetIn = (L, el, d = 0) => run(L, el, [{ translate: '0 70px', rotate: '5deg', opacity: 0 }], { duration: 340, delay: d, easing: SLAP });
const goIn = (L, d = 60) => run(L, $('.go', L), [{ translate: '0 110px', rotate: '-3deg' }], { duration: 300, delay: d, easing: OUT });
const goOut = (L) => leave(L, $('.go', L), { translate: '0 120px' }, { duration: 180 });
const pop = (L, el, d = 0, dur = 300) => run(L, el, [{ scale: '.3', rotate: '-14deg', opacity: 0 }], { duration: dur, delay: d, easing: BACK });

const PANEL = {
  // renovation list: a kraft-banded sheet slaps up from below, its rows grow in, the black BACK bar slides up
  fix: {
    in(L) { fade(L); sheetIn(L, $('.sheet', L)); stagger(L, $$('#fx-list li', L), { translate: '0 14px', opacity: 0 }, { d0: 150, step: 40, dur: 220 }); goIn(L); },
    out(L) { leave(L, $('.sheet', L), { translate: '0 60px', rotate: '-4deg', opacity: 0 }, { duration: 200 }); goOut(L); return fadeOut(L); },
  },
  // today's goals: the same sheet, and the binder clip stamps down on top of it
  todayl: {
    in(L) {
      fade(L); sheetIn(L, $('.sheet', L));
      run(L, $('.clip', L), [{ scale: '1.9', rotate: '-24deg', opacity: 0 }], { duration: 260, delay: 200, easing: SLAP });
      stagger(L, [...$$('#td-list li', L), $('.all', L), $('.vou', L)], { translate: '0 14px', opacity: 0 }, { d0: 150, step: 40, dur: 220 });
      goIn(L);
    },
    out(L) { leave(L, $('.sheet', L), { translate: '0 60px', rotate: '-4deg', opacity: 0 }, { duration: 200 }); goOut(L); return fadeOut(L); },
  },
  // a feeling order: the colour slab sweeps in from the left, the guest rises, the speech bubble pops,
  // the receipt slides up and the MAKE lid comes in from the right
  read: {
    in(L) {
      fade(L, 100);
      run(L, $('.slab', L), [{ translate: '-160px 0' }], { duration: 300, easing: OUT });
      run(L, $('.fig', L), [{ translate: '0 90px', opacity: 0 }], { duration: 360, delay: 50, easing: SLAP });
      stagger(L, $$('.top > *', L), { scale: '.4', rotate: '-10deg', opacity: 0 }, { d0: 40, step: 50, dur: 260, easing: BACK });
      pop(L, $('.bubble', L), 130, 320);
      run(L, $('.ticket', L), [{ translate: '0 160px', rotate: '5deg' }], { duration: 340, delay: 80, easing: OUT });
      run(L, $('.lidbtn', L), [{ translate: '140px 30px', rotate: '12deg' }], { duration: 300, delay: 120, easing: OUT });
      stagger(L, [$('.note', L), $('.back', L)], { translate: '-40px 0', opacity: 0 }, { d0: 180, step: 50, dur: 220 });
    },
    // out fast: either back to the shop, or the making counter is already irising open underneath
    out(L) {
      leave(L, $('.ticket', L), { translate: '0 90px', opacity: 0 }, { duration: 170 });
      leave(L, $('.bubble', L), { scale: '.85', opacity: 0 }, { duration: 150 });
      return fadeOut(L, 170, 20);
    },
  },
  // the awakening bar: the ink block sweeps in on a slant (colour blocks arrive first), then the word slams,
  // the head sticker pops, the receipt and the meter grow in
  wake: {
    in(L) {
      run(L, L, [{ clipPath: 'polygon(0% 0%, 0% 0%, -30% 100%, 0% 100%)' }, { clipPath: 'polygon(0% 0%, 130% 0%, 100% 100%, 0% 100%)' }], { duration: 320, easing: OUT });
      run(L, $('.h', L), [{ translate: '0 -70px', scale: '1.35', opacity: 0 }], { duration: 200, delay: 130, easing: 'cubic-bezier(.2,.9,.3,1)' });
      pop(L, $('.head', L), 190, 340);
      run(L, $('.paper', L), [{ translate: '0 50px', rotate: '-3deg', opacity: 0 }], { duration: 280, delay: 170, easing: OUT });
      run(L, $('.meter', L), [{ translate: '0 30px', opacity: 0 }], { duration: 240, delay: 230, easing: OUT });
    },
    // to the cut-in: gone at once (the cut-in slams in over a white frame); back to the shop: the block sweeps off
    out(L, batch) {
      if (batch.has($('#cut'))) return null;
      goOut(L);
      return leave(L, L, { clipPath: 'polygon(130% 0%, 130% 0%, 100% 100%, 100% 100%)' }, { duration: 300 });
    },
  },
  // the cut-in already slices itself in (#cut.show); add the white frame before it
  cut: {
    in() { doFlash(); },
    out(L) { goOut(L); return fadeOut(L, 260, 60); },   // the regular's card pops over it meanwhile
  },
  // the new regular's card: the scrim fades, the card pops (#card.show), BACK slides up; out, the card is tossed away
  card: {
    in(L) { fade(L); goIn(L, 220); },
    out(L) {
      leave(L, $('.cardx', L), { translate: '80px 140px', rotate: '14deg', opacity: 0 }, { duration: 240 });
      goOut(L); return fadeOut(L, 220, 60);
    },
  },
  // Order's patrol: the tape slaps on from in front of the camera, then is pulled off to the side
  patrolbar: {
    in(L) { run(L, L, [{ scale: '1.6', rotate: '-6deg', opacity: 0.45 }], { duration: 160, easing: OUT }); },
    out(L) { return leave(L, L, { translate: '-115% 0' }, { duration: 260 }); },
  },
};
const panels = [...$$('.layer[id]'), $('#patrolbar')].filter((el) => PANEL[el.id]);

function enter(el, batch) {
  el._tok = (el._tok || 0) + 1;
  stop(el); el.classList.remove('fx-out'); el.classList.add('fx-held');
  if (reduce.matches) { run(el, el, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 }); return; }
  PANEL[el.id].in(el, batch);
}
function exit(el, batch) {
  const tok = (el._tok = (el._tok || 0) + 1);
  const a = reduce.matches ? leave(el, el, { opacity: 0 }, { duration: 120, easing: 'linear' }) : PANEL[el.id].out(el, batch);
  const done = () => { if (el._tok !== tok) return; el.classList.remove('fx-out', 'fx-held'); stop(el); };
  if (!a) { done(); return; }
  el.classList.add('fx-out');   // keeps it drawn (and not tappable) while it leaves
  Promise.all(el._fx.map((x) => x.finished)).then(done, () => {});
}
// one batch = everything loop.js flipped in one go (e.g. #wake hidden + #cut shown), so an exit can see what replaces it
const panelMO = new MutationObserver((recs) => {
  const batch = new Set(recs.map((r) => r.target));
  for (const el of batch) {
    const vis = !el.hidden;
    if (vis === el._vis) continue;   // (setting hidden to what it already was still makes a record)
    el._vis = vis;
    (vis ? enter : exit)(el, batch);
  }
});
panels.forEach((el) => { el._vis = !el.hidden; el.classList.toggle('fx-held', el._vis); panelMO.observe(el, { attributes: true, attributeFilter: ['hidden'] }); });

// ---------------------------------------------------------------- the HUD grows back in when the shop comes back
const HUD = ['#hud .me', '#hud .logo', '#hud .today', '#hud .money', '#hud .sus', '#queue .q', '#regs .reg', '#fixbtn', '#makebtn'];
const hud = {};
export function regrow(d0 = 0) {
  stop(hud);
  if (reduce.matches) return;
  const els = HUD.flatMap((s) => $$(s));
  els.forEach((e, i) => run(hud, e, [{ opacity: 0, scale: '.7', translate: '0 12px' }], { duration: 280, delay: d0 + Math.min(i * 40, 300), easing: POP }));
}
// the making counter: its iris (CSS on #make) closes back into the MAKE lid, then loop.js drops body.making
let wasMaking = body.classList.contains('making');
new MutationObserver(() => {
  const m = body.classList.contains('making');
  if (wasMaking && !m) regrow();
  wasMaking = m;
}).observe(body, { attributes: true, attributeFilter: ['class'] });

// ---------------------------------------------------------------- tabs: the milk splash
const PAGES = [$('#menuv'), $('#tabview')];
const WORDS = { shop: ['SHOP', '店面'], menu: ['MENU', '菜單'], regs: ['REGULARS', '常客'], exp: ['EXPEDITION', '遠征'], friends: ['FRIENDS', '朋友'] };
const A_MS = 190, B_MS = 270, HOLD_MAX = 320;
let cur = 0, pend = null, geo = null;

// a sheet of milk a bit wider than the screen: lumpy leading edge with drops flying ahead, drips trailing behind
function milkSVG(W, H, E, seed) {
  let s = seed;
  const rnd = (a, b) => { s = (s * 16807) % 2147483647; return a + ((s % 10000) / 10000) * (b - a); };
  const n = Math.max(7, Math.round(H / 95));
  const R = [], L = [];
  for (let k = 0; k <= n; k++) {
    const y = (k / n) * H;
    R.push([W - E + (k % 2 ? E * rnd(0.45, 0.7) : E * rnd(0, 0.15)), y]);
    L.push([E - (k % 2 ? E * rnd(0, 0.15) : E * rnd(0.4, 0.65)), y]);
  }
  const curve = (P) => P.slice(1, -1).map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + P[i + 2][0]) / 2).toFixed(1)} ${((p[1] + P[i + 2][1]) / 2).toFixed(1)}`).join('');
  const Lr = [...L].reverse();
  const d = `M${L[0][0]} -30L${R[0][0]} -30L${R[0][0]} ${R[0][1]}${curve(R)}L${R[n][0]} ${H + 30}L${Lr[0][0]} ${H + 30}L${Lr[0][0]} ${Lr[0][1]}${curve(Lr)}Z`;
  let drops = '';
  for (let k = 0; k < 5; k++) drops += `<circle cx="${(W - E * rnd(0.05, 0.3)).toFixed(1)}" cy="${rnd(0.06, 0.94) * H}" r="${rnd(4, 10).toFixed(1)}"/>`;
  for (let k = 0; k < 4; k++) drops += `<circle cx="${(E * rnd(0.1, 0.45)).toFixed(1)}" cy="${rnd(0.06, 0.94) * H}" r="${rnd(3, 8).toFixed(1)}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <g fill="rgba(23,18,15,.22)" transform="translate(9 0)"><path d="${d}"/>${drops}</g>
    <g fill="var(--white)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"><path d="${d}"/>${drops}</g>
    <path d="M${E + 30} ${H * 0.18}c${W * 0.2} -14 ${W * 0.4} 10 ${W * 0.62} -6" fill="none" stroke="var(--oat)" stroke-width="10" stroke-linecap="round"/>
    <path d="M${E + 60} ${H * 0.82}c${W * 0.18} 12 ${W * 0.36} -8 ${W * 0.55} 4" fill="none" stroke="var(--oat)" stroke-width="7" stroke-linecap="round"/></svg>`;
}
const sheets = [0, 1].map(() => {
  const wrap = document.createElement('div'); wrap.className = 'wipe'; wrap.hidden = true;
  wrap.innerHTML = '<div class="milk"><div class="svg"></div><div class="wd"><svg class="brush" viewBox="0 0 260 60"><path d="M6 38c40-16 90-24 150-22 30 1 60 6 96 4-30 10-70 16-110 18-50 2-90 6-136 12z" fill="var(--matcha)"/></svg><b class="cond"></b><span></span></div></div>';
  body.appendChild(wrap);
  return { wrap, milk: wrap.firstChild, state: 'idle', anim: null, tok: 0 };
});
function layout() {
  const vw = innerWidth, vh = innerHeight, E = 56, M = Math.round(vw * 0.3), W = vw + 2 * E + M;
  geo = { vw, vh, W, x0: -W - 12, xc: -E - M / 2, x1: vw + 12 };
  sheets.forEach((s, i) => {
    s.milk.style.width = `${W}px`;
    s.milk.querySelector('.svg').innerHTML = milkSVG(W, vh, E, 7919 * (i + 1));
    s.milk.querySelector('.wd').style.left = `${vw / 2 + E + M / 2}px`;
  });
}
function setWord(s, what) {
  const [w, z] = WORDS[what] || ['', ''];
  const b = s.milk.querySelector('.wd b');
  b.textContent = w; b.style.fontSize = `${Math.min(150, (geo.vw * 0.86) / (w.length * 0.44))}px`;
  s.milk.querySelector('.wd span').textContent = z;
}
const curX = (s) => parseFloat(getComputedStyle(s.milk).translate) || geo.x0;
// what is on screen stays (.fx-keep), what is coming waits (.fx-wait), until the milk covers the screen
function mark() {
  const was = PAGES.filter((p) => !p.hidden && !p.classList.contains('fx-wait'));
  pend = { was, wasTab: body.classList.contains('tabv'), src: null };
  PAGES.forEach((p) => { p.classList.toggle('fx-keep', was.includes(p)); p.classList.toggle('fx-wait', !was.includes(p)); });
}
function cover(s) {
  const tok = ++s.tok, p = pend; pend = null;
  s.state = 'hold';
  PAGES.forEach((pg) => { pg.classList.remove('fx-keep', 'fx-wait'); if (pg.hidden) stop(pg); });
  body.classList.toggle('tabv', body.classList.contains('tab'));
  if (p?.src) p.src();
  const go = () => { if (s.tok === tok && s.state === 'hold') reveal(s, p); };
  const f = $('#tabf');
  if (!$('#tabview').hidden && f._loading) { f.addEventListener('load', go, { once: true }); setTimeout(go, HOLD_MAX); }
  else go();
}
function reveal(s, p) {
  s.state = 'out';
  s.anim = s.milk.animate([{ translate: `${geo.xc}px 0` }, { translate: `${geo.x1}px 0` }], { duration: B_MS, easing: OUT, fill: 'forwards' });
  s.anim.onfinish = () => { s.state = 'idle'; s.wrap.hidden = true; s.anim.cancel(); };
  const menu = $('#menuv');
  if (!menu.hidden && !p?.was.includes(menu)) growMenu(0);
  if (p?.wasTab && !body.classList.contains('tab')) regrow(60);
}
function growMenu(d0 = 0) {
  const m = $('#menuv'); stop(m);
  run(m, $('.title', m), [{ translate: '-70px 0', opacity: 0 }], { duration: 280, delay: d0, easing: OUT });
  pop(m, $('.tot', m), d0 + 60);
  run(m, $('.subs', m), [{ translate: '0 -26px', opacity: 0 }], { duration: 240, delay: d0 + 70, easing: OUT });
  stagger(m, $$('.card', m), { translate: '0 40px', rotate: '4deg', opacity: 0 }, { d0: d0 + 50, step: 40, max: 6, dur: 240, easing: SLAP });
  run(m, $('.std', m), [{ translate: '0 20px', opacity: 0 }], { duration: 240, delay: d0 + 220, easing: OUT });
}

// call right before the tab's own show/hide flips
export function tab(i, what) {
  const dir = i >= cur ? 1 : -1; cur = i;
  if (reduce.matches) {
    const was = PAGES.filter((p) => !p.hidden);
    queueMicrotask(() => {
      body.classList.toggle('tabv', body.classList.contains('tab'));
      PAGES.filter((p) => !p.hidden && !was.includes(p)).forEach((p) => p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 }));
    });
    return;
  }
  if (!geo || geo.vw !== innerWidth || geo.vh !== innerHeight) layout();
  let s = sheets.find((x) => x.state === 'in' || x.state === 'hold');
  if (s?.state === 'hold') {   // already covering (waiting for a page to load): swap again under it
    mark(); setWord(s, what); queueMicrotask(() => cover(s)); return;
  }
  let x0;
  if (s) { x0 = curX(s); s.anim.cancel(); }   // on its way in: keep going from where it is, towards the new page
  else {
    mark();
    s = sheets.find((x) => x.state === 'idle') || sheets.reduce((a, b) => (curX(a) > curX(b) ? a : b));   // the one furthest off
    s.anim?.cancel();
    s.wrap.style.scale = dir > 0 ? '' : '-1 1';
    s.milk.querySelector('.wd').style.scale = dir > 0 ? '' : '-1 1';
    s.wrap.hidden = false; x0 = geo.x0;
  }
  setWord(s, what);
  s.state = 'in'; s.tok++;
  const k = Math.max(0.25, (geo.xc - x0) / (geo.xc - geo.x0));
  s.anim = s.milk.animate([{ translate: `${x0}px 0` }, { translate: `${geo.xc}px 0` }],
    { duration: A_MS * k, easing: k > 0.99 ? 'cubic-bezier(.4,0,.8,.6)' : 'linear', fill: 'forwards' });
  s.anim.onfinish = () => cover(s);
}
// the tab mocks' frame: if it is on screen right now, load the next mock only once the milk covers it
export function tabSrc(f, url) {
  const set = () => {
    f._loading = true; f.addEventListener('load', () => { f._loading = false; }, { once: true });
    f.src = url;
  };
  if (pend && !$('#tabview').classList.contains('fx-wait')) pend.src = set; else set();
}
