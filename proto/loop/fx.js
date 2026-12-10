// Transitions for the shop's loop (proto/loop), 2026-12-09. Presentation only: loop.js keeps flipping `hidden` and
// body classes exactly as before (its own checks read them), and this module animates around those flips.
// The motion rules are UI v2's (design/ui-explore/v2/DIRECTION.md 第四題, kit/motion.html):
//   the frame snaps, the content grows in (40–60 ms apart) · panels stop hard (out-expo), stickers bounce (back),
//   only transform / opacity / clip-path · "reduce motion" → a 120 ms fade.
// 2026-12-09 evening: the user found the milk wipe too quick, so the three street-snack transitions from the motion lab
// (design/ui-explore/v2/motion_lab/street.html, round 2, at the lab's own pace) replace it:
//   tabs → 小吃雨 (snack rain, ~1 s) · the FIX and today panels open → 鯛魚燒模 (the fish-cake iron, ~1 s)
//   · they close → 魚板串 (fish-cake skewers stab the panel and pull it away, ~0.65 s). The MAKE cup keeps its 3D dive.
// Everything here can be interrupted: a newer change cancels or continues whatever is in flight, never stacks on it.
//   • .layer panels and #patrolbar: a MutationObserver on `hidden`. When one is hidden it keeps drawing (.fx-out)
//     until its exit has played; shown again meanwhile, the exit is dropped and it enters from where it is.
//   • tabs: tab() is called just before loop.js flips #menuv / #tabview / body.tab. What was on screen stays on screen
//     (.fx-keep), the new page waits (.fx-wait) until the snack tarp covers everything, then they swap under it and the
//     pile falls away. A tap during the rain re-aims the same rain (new word), so two pages never show at once.
//   • the HUD (YOU, money, the queue, MAKE…) grows back in whenever the shop comes back: a tab back to 店面, or the
//     making counter's iris closing.
const OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.55,0,.9,.4)', BACK = 'cubic-bezier(.3,1.6,.5,1)';
const SLAP = 'cubic-bezier(.2,1.3,.4,1)', POP = 'cubic-bezier(.2,1.4,.4,1)';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const body = document.body;

// ---------------------------------------------------------------- tiers: how often it plays decides how big it is
// 2026-12-09 night (the user: the snack pile is too heavy to watch often). Nothing is random about WHETHER a
// transition plays; its weight follows its frequency:
//   every tap (tabs) → the light tarp, always the same ~0.65 s · panels and the MAKE dive → the full show the first
//   time each day, a short one after that · rare moments (level up, all of today's goals) → the full snack pile.
// Randomness only changes what is IN a transition (which snack, a rare golden one), never its length.
// ?fx=full / ?fx=short force one tier everywhere, to compare.
const FORCE = (/[?&]fx=(full|short)\b/.exec(location.search) || [])[1];
const SEEN = 'refillit.fxSeen';
export function firstToday(id) {
  if (FORCE) return FORCE === 'full';
  const d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let s; try { s = JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { s = {}; }
  if (s.day !== day) s = { day, ids: [] };
  if (s.ids.includes(id)) return false;
  s.ids.push(id); localStorage.setItem(SEEN, JSON.stringify(s)); return true;
}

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

// ---------------------------------------------------------------- the street-snack pieces (motion lab round 2)
// Every piece is laid out on the lab's 430 × 932 phone and that box is scaled to cover the screen.
const STK = 'proto/loop/stk/';
const SIZE = { tteokbokki: [270, 368], odeng: [180, 369], bungeo: [365, 258], corndog: [144, 367], tanghulu: [106, 369], hotteok: [365, 308], tteok: [365, 163], fishcake: [366, 276], gimbap: [360, 367] };
Object.keys(SIZE).forEach((n) => { const i = new Image(); i.src = `${STK}${n}.webp`; i.decode?.().catch(() => {}); });   // warm, so the first rain isn't empty
const FALL = 'cubic-bezier(.55,0,1,.45)';
const KO = { shop: '가게', menu: '메뉴', regs: '단골', exp: '원정', friends: '친구' };
function el(cls = '', style = {}, html = '', parent) {
  const e = document.createElement('div'); e.className = cls; e.innerHTML = html;
  Object.assign(e.style, Object.fromEntries(Object.entries(style).map(([k, v]) => [k, typeof v === 'number' ? `${v}px` : v])));
  parent?.appendChild(e); return e;
}
function box430(parent) {   // the lab's phone, scaled to cover the screen and centred
  const k = Math.max(innerWidth / 430, innerHeight / 932);
  return el('fxbox', { width: 430, height: 932, left: (innerWidth - 430 * k) / 2, top: (innerHeight - 932 * k) / 2, transform: `scale(${k})` }, '', parent);
}
function stk(n, x, y, w, parent) {   // a sticker of width w whose centre sits at (x, y)
  const [iw, ih] = SIZE[n], h = (w * ih) / iw;
  const e = el('fxs', { left: x - w / 2, top: y - h / 2, width: w, height: h }, `<img src="${STK}${n}.webp" alt="">`, parent);
  e.style.transformOrigin = '50% 60%'; return e;
}
const shake = (owner, e, d = 0, k = 1) => run(owner, e, [{ translate: '0 0' }, { translate: `${-7 * k}px ${5 * k}px` }, { translate: `${6 * k}px ${-4 * k}px` }, { translate: `${-3 * k}px ${2 * k}px` }, { translate: '0 0' }], { duration: 120, delay: d, easing: 'steps(4, end)', fill: 'none' });
const slap = (owner, e, r, d, from = 1.8) => run(owner, e, [{ opacity: 0, transform: `rotate(${r + 16}deg) scale(${from})` }, { opacity: 1, transform: `rotate(${r}deg) scale(.94)`, offset: 0.7 }, { opacity: 1, transform: `rotate(${r}deg) scale(1)` }], { duration: 150, delay: d, easing: OUT, fill: 'both' });
const sound = (owner, parent, txt, x, y, r, d, size = 92) => { const e = el('snd ko', { left: x, top: y, fontSize: size }, txt, parent); slap(owner, e, r, d, 2.2); return e; };

// 鯛魚燒模: two fish-cake irons close on the screen (real 3D flip, darker the steeper), sizzle, open on the panel
const FISH = 'M70 236 C 110 150, 230 120, 300 170 L 360 120 C 352 170, 352 205, 360 250 L 300 205 C 230 256, 110 230, 70 236 Z';
function ironHalf(top, parent) {
  const w = el('iron', { top: top ? 0 : 462, transformOrigin: top ? '50% 0' : '50% 100%' }, '', parent);
  w.innerHTML = `<svg viewBox="0 0 430 470"><g transform="${top ? '' : 'translate(0 470) scale(1 -1)'}">
      <path d="${FISH}" transform="translate(0 30) scale(1 1.25) translate(0 -60)" fill="#2a2523" stroke="#120f0e" stroke-width="7"/>
      <path d="${FISH}" transform="translate(-4 25) scale(1 1.25) translate(0 -60)" fill="none" stroke="#6d645d" stroke-width="3" opacity=".8"/>
      <circle cx="130" cy="186" r="13" fill="#1a1716" stroke="#6d645d" stroke-width="3"/>
      ${[0, 1, 2, 3, 4].map((i) => `<path d="M${190 + i * 26} 160 q 14 30 0 70" fill="none" stroke="#17120f" stroke-width="5" opacity=".7"/>`).join('')}
      ${[[34, 34], [396, 34], [34, 420], [396, 420]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#5a524c" stroke="#17120f" stroke-width="3"/>`).join('')}
    </g><text x="215" y="${top ? 70 : 430}" text-anchor="middle" font-family="Cond, 'Noto Sans KR'" font-weight="900" font-size="40" fill="#4a433e" letter-spacing="6">REFILLIT · 붕어빵</text></svg><div class="edge" style="${top ? 'bottom:0' : 'top:0'}"></div><div class="dim"></div>`;
  return w;
}
const PERSP = 'perspective(1100px) ';
const IRON_SHUT = 500;   // ms: the panel is put inside while the irons are shut, and shows as they open
function ironIn(L) {
  dropIron(L);
  const ov = el('fxov'); body.appendChild(ov); L._ov = ov; const b = box430(ov);
  const t = ironHalf(true, b), u = ironHalf(false, b); ov._halves = [t, u];
  const h1 = el('', { left: 330, top: 438, width: 160, height: 26, borderRadius: 13, background: 'linear-gradient(#8a5a33,#5b3a1f)', border: '4px solid #17120f' }, '', b);
  const shut = { duration: 250, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'both' };
  run(ov, t, [{ transform: `${PERSP}rotateX(-100deg)` }, { transform: `${PERSP}rotateX(0deg)` }], shut);
  run(ov, u, [{ transform: `${PERSP}rotateX(100deg)` }, { transform: `${PERSP}rotateX(0deg)` }], shut);
  [t, u].forEach((h) => run(ov, $('.dim', h), [{ opacity: 0.75 }, { opacity: 0 }], { duration: 250, easing: 'ease-in', fill: 'both' }));
  run(ov, h1, [{ opacity: 0, transform: 'translateX(80px)' }, { opacity: 1, transform: 'none' }], { duration: 160, delay: 160, easing: OUT, fill: 'both' });
  shake(ov, b, 250, 1.6);
  [[-40, 380], [90, 400], [250, 390], [330, 410], [170, 420]].forEach(([x, y], i) => {
    run(ov, el('puff', { left: x, top: y }, '', b), [{ opacity: 0, transform: 'translateY(0) scale(.3)' }, { opacity: 0.95, transform: 'translateY(-50px) scale(1)', offset: 0.35 }, { opacity: 0, transform: `translateY(-190px) scale(${1.5 + (i % 2) * 0.4})` }], { duration: 520, delay: 260 + i * 30, easing: 'ease-out', fill: 'both' });
  });
  const sz = sound(ov, b, '지글지글!', 40, 300, -8, 280, 84);
  // open: the irons swing away, a fresh 붕어빵 pops out of the seam and flies off
  const D = IRON_SHUT, open = { duration: 260, delay: D, easing: OUT, fill: 'both' };
  run(ov, sz, [{ opacity: 1 }, { opacity: 0 }], { duration: 100, delay: D, fill: 'forwards' });
  run(ov, h1, [{ opacity: 1 }, { opacity: 0 }], { duration: 80, delay: D, fill: 'forwards' });
  [
    run(ov, t, [{ transform: `${PERSP}rotateX(0deg)` }, { transform: `${PERSP}rotateX(-104deg)` }], open),
    run(ov, u, [{ transform: `${PERSP}rotateX(0deg)` }, { transform: `${PERSP}rotateX(104deg)` }], open),
  ];
  [t, u].forEach((h) => run(ov, $('.dim', h), [{ opacity: 0 }, { opacity: 0.8 }], { duration: 260, delay: D, easing: 'ease-in', fill: 'forwards' }));
  run(ov, stk('bungeo', 215, 466, 250, b), [{ transform: 'scale(.2) rotate(-30deg)', opacity: 0 }, { transform: 'translateY(-60px) scale(1.15) rotate(8deg)', opacity: 1, offset: 0.35 },
    { transform: 'translateY(-90px) scale(1) rotate(0deg)', opacity: 1, offset: 0.55 }, { transform: 'translate(300px,-700px) scale(.8) rotate(50deg)', opacity: 1 }], { duration: 520, delay: D + 40, easing: 'cubic-bezier(.3,.7,.6,1)', fill: 'both' });
  Promise.all(ov._fx.map((a) => a.finished)).then(() => { if (L._ov === ov) dropIron(L); }, () => {});
  setTimeout(() => { if (L._ov === ov) dropIron(L); }, IRON_SHUT + 1200);   // (in case a finish never comes)
  L._shownAt = performance.now() + D;
  // the panel itself: not there while the irons are shut, there the moment they open
  run(L, L, [{ opacity: 0 }, { opacity: 0, offset: 0.999 }, { opacity: 1 }], { duration: D, easing: 'linear' });
}
function dropIron(L) { if (!L._ov) return; stop(L._ov); L._ov.remove(); L._ov = null; }
// closed again before the irons opened: they swing open on nothing (no 붕어빵), the panel never shows
function ironAbort(L) {
  stop(L);
  const a = run(L, L, [{ opacity: 0 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
  const ov = L._ov; if (!ov) return a;
  stop(ov); $$('.fxs, .snd, .puff', ov).forEach((e) => e.remove());
  const [t, u] = ov._halves;
  run(ov, t, [{ transform: `${PERSP}rotateX(0deg)` }, { transform: `${PERSP}rotateX(-104deg)` }], { duration: 260, easing: OUT, fill: 'both' });
  run(ov, u, [{ transform: `${PERSP}rotateX(0deg)` }, { transform: `${PERSP}rotateX(104deg)` }], { duration: 260, easing: OUT, fill: 'both' });
  [t, u].forEach((h) => run(ov, $('.dim', h), [{ opacity: 0 }, { opacity: 0.8 }], { duration: 260, easing: 'ease-in', fill: 'both' }));
  a.finished.then(() => { if (L._ov === ov) dropIron(L); }, () => {});
  return a;
}
// 魚板串: three fish-cake skewers stab through the panel one by one ("쏙!", it jolts each time), then the lot is pulled off
function skewerOut(L) {
  dropTmp(L);
  const b = box430(L); b.classList.add('fx-tmp');
  const Rd = 36, rad = (Rd * Math.PI) / 180, ux = Math.sin(rad), uy = -Math.cos(rad);
  [[120, 640], [250, 470], [360, 300]].forEach(([x, y], i) => {
    const e = stk('odeng', x, y, 230, b); e.style.transformOrigin = '50% 50%';
    run(L, e, [{ opacity: 1, transform: `translate(${-ux * 900}px, ${-uy * 900}px) rotate(${Rd}deg)` }, { opacity: 1, transform: `rotate(${Rd}deg)` }], { duration: 110, delay: i * 70, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'both' });
    shake(L, L, 110 + i * 70, 1.1);
  });
  const sd = sound(L, b, '쏙!', 210, 180, 10, 120, 110);
  run(L, sd, [{ opacity: 1 }, { opacity: 0 }], { duration: 90, delay: 330, fill: 'forwards' });
  const a = L.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${-ux * 30}px ${-uy * 30}px`, rotate: '-2deg', offset: 0.2 },
    { translate: `${ux * 1300}px ${uy * 1300}px`, rotate: '10deg' }], { duration: 300, delay: 330, easing: IN, fill: 'forwards' });
  L._fx.push(a);
  return a;
}
const dropTmp = (L) => $$('.fx-tmp', L).forEach((e) => e.remove());
// a panel opened with the iron and closed with the skewers: the first time each day. After that the sheet just slaps
// up from below (~0.35 s) and drops away (~0.2 s).
const ironPanel = (grow) => ({
  in(L) {
    L._big = firstToday(L.id);
    if (L._big) { ironIn(L); grow(L, IRON_SHUT + 40); goIn(L, IRON_SHUT + 80); return; }
    dropIron(L); L._shownAt = 0;
    fade(L, 120); sheetIn(L, $('.sheet', L)); grow(L, 60); goIn(L, 80);
  },
  out(L) {
    if (!L._big) { goOut(L); leave(L, $('.sheet', L), { translate: '0 60px', opacity: 0 }, { duration: 170 }); return fadeOut(L, 180, 20); }
    return performance.now() < L._shownAt ? ironAbort(L) : skewerOut(L);   // (an iron still opening finishes on its own)
  },
});

// ---------------------------------------------------------------- panels (.layer) and the patrol bar
const fade = (L, dur = 100) => run(L, L, [{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: 'linear' });
const fadeOut = (L, dur = 220, delay = 40) => leave(L, L, { opacity: 0 }, { duration: dur, delay, easing: 'linear' });
const sheetIn = (L, el, d = 0) => run(L, el, [{ translate: '0 70px', rotate: '5deg', opacity: 0 }], { duration: 340, delay: d, easing: SLAP });
const goIn = (L, d = 60) => run(L, $('.go', L), [{ translate: '0 110px', rotate: '-3deg' }], { duration: 300, delay: d, easing: OUT });
const goOut = (L) => leave(L, $('.go', L), { translate: '0 120px' }, { duration: 180 });
const pop = (L, el, d = 0, dur = 300) => run(L, el, [{ scale: '.3', rotate: '-14deg', opacity: 0 }], { duration: dur, delay: d, easing: BACK });

const PANEL = {
  // renovation list and today's goals: inside the fish-cake iron; the rows grow in as it opens; closed with the skewers
  fix: ironPanel((L, d) => stagger(L, $$('#fx-list li', L), { translate: '0 14px', opacity: 0 }, { d0: d, step: 40, dur: 220 })),
  todayl: ironPanel((L, d) => {
    run(L, $('.clip', L), [{ scale: '1.9', rotate: '-24deg', opacity: 0 }], { duration: 260, delay: d + 40, easing: SLAP });
    stagger(L, [...$$('#td-list li', L), $('.all', L), $('.vou', L)], { translate: '0 14px', opacity: 0 }, { d0: d, step: 40, dur: 220 });
  }),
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
  stop(el); dropTmp(el); el.classList.remove('fx-out'); el.classList.add('fx-held');
  if (reduce.matches) { dropIron(el); run(el, el, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 }); return; }
  PANEL[el.id].in(el, batch);
}
function exit(el, batch) {
  const tok = (el._tok = (el._tok || 0) + 1);
  const a = reduce.matches ? leave(el, el, { opacity: 0 }, { duration: 120, easing: 'linear' }) : PANEL[el.id].out(el, batch);
  const done = () => { if (el._tok !== tok) return; el.classList.remove('fx-out', 'fx-held'); stop(el); dropTmp(el); };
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
const HUD = ['#hud .me', '#hud .logo', '#hud .today', '#hud .money', '#hud .sus', '#cupinfo', '#regs .reg', '#fixbtn', '#makebtn'];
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

// ---------------------------------------------------------------- tabs: 小吃雨 (snack rain)
// An orange street-stall tarp drops (the screen is covered: the pages swap under it), rice cakes, fish cakes, gimbap,
// corn dogs and tanghulu tumble in and pile up from the bottom, squashing as they land, the tab's name slaps on; a beat,
// then the tarp rolls up and the pile drops out of the bottom onto the new page.
const PAGES = [$('#menuv'), $('#tabview')];
const WORDS = { shop: ['SHOP', '店面'], menu: ['MENU', '菜單'], regs: ['REGULARS', '常客'], exp: ['EXPEDITION', '遠征'], friends: ['FRIENDS', '朋友'] };
// 2026-12-09 night: the user found the pile too heavy to sit through on every tab tap, so the default is now a light
// tarp: it drops with the tab's name and ONE snack on it (no pile, no shake), holds a beat and rolls back up, ~0.6 s.
// The full pile is kept for comparison at ?rain=full.
const LITE = !/[?&](rain=full|tabfx=pile)\b/.test(location.search);
const TARP = LITE ? 190 : 240, SHOW = LITE ? 380 : 640, GONE = LITE ? 260 : 340, HOLD_MAX = 320;   // ms: tarp down (covered) · earliest reveal · gone · wait for a page
const GOLD = /[?&]gold\b/.test(location.search);   // force the rare golden snack, for checking it
const TAB_SNACK = { shop: 'bungeo', menu: 'tteokbokki', regs: 'odeng', exp: 'gimbap', friends: 'tanghulu' };
const KINDS = ['tteok', 'fishcake', 'gimbap', 'corndog', 'tteok', 'bungeo', 'tanghulu', 'hotteok', 'fishcake', 'tteokbokki', 'odeng', 'tteok', 'gimbap'];
let pend = null;
const rains = [0, 1].map(() => { const wrap = el('rain'); wrap.hidden = true; body.appendChild(wrap); return { wrap, state: 'idle', tok: 0, t0: 0 }; });

// what is on screen stays (.fx-keep), what is coming waits (.fx-wait), until the tarp covers the screen
function mark() {
  const was = PAGES.filter((pg) => !pg.hidden && !pg.classList.contains('fx-wait'));
  pend = { was, wasTab: body.classList.contains('tabv'), src: null };
  PAGES.forEach((pg) => { pg.classList.toggle('fx-keep', was.includes(pg)); pg.classList.toggle('fx-wait', !was.includes(pg)); });
}
function setWord(r, what) {
  const [w, z] = WORDS[what] || ['', ''], b = $('b', r.word);
  b.textContent = w; b.style.fontSize = `${LITE ? Math.min(84, 280 / (w.length * 0.44)) : Math.min(128, 330 / (w.length * 0.44))}px`;
  $('span', r.word).textContent = `${KO[what] || ''} · ${z}`;
  if (r.snack) $('img', r.snack).src = `${STK}${TAB_SNACK[what] || 'bungeo'}.webp`;
}
// the light tarp's one snack: a small pop, nothing else moves
const snackPop = (r, d) => run(r, r.snack, [{ opacity: 0, transform: 'rotate(-30deg) scale(.5)' }, { opacity: 1, transform: 'rotate(-12deg) scale(1)' }], { duration: 240, delay: d, easing: BACK, fill: 'both' });
function rainIn(r, what, i = 0) {
  stop(r); r.wrap.replaceChildren(); r.wrap.hidden = false;
  const tok = ++r.tok; r.t0 = performance.now(); r.state = 'in';
  const b = box430(r.wrap);
  r.art = null;
  if (MODE === 'art' && ART[what]) {   // the tab's own signature transition
    r.items = []; r.snack = null; r.word = null; r.tarp = null;
    const a = (r.art = ART[what](r, b, i));
    setTimeout(() => { if (r.tok === tok && r.state === 'in') cover(r); }, a.cover);
    return;
  }
  r.tarp = tarpDown(r, b, LITE ? 190 : 230);
  r.items = []; r.snack = null;
  if (LITE) {   // the name and one snack ride on the tarp itself, so they come down and go up with it
    r.word = el('word lite', {}, '<b class="cond"></b><span class="ko"></span>', el('wdw', {}, '', r.tarp));
    r.snack = stk('bungeo', 350, 300, 110, r.tarp); r.snack.classList.add('lite');
    if (GOLD || Math.random() < 1 / 20) r.snack.classList.add('gold');   // the rare golden one: same timing, just a little luck
    setWord(r, what);
    snackPop(r, 140);
    setTimeout(() => { if (r.tok === tok && r.state === 'in') cover(r); }, TARP);
    return;
  }
  buildPile(r, b);
  setWord(r, what);
  setTimeout(() => { if (r.tok === tok && r.state === 'in') cover(r); }, TARP);
}
// the full pile (?rain=full on tabs, and the celebrations): rice cakes, fish cakes, gimbap, corn dogs and tanghulu
// tumble in and pile up from the bottom, squashing as they land, the word slaps on and the screen jolts
function buildPile(r, b) {
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  let k = 0;
  for (let row = 0; row < 7; row++) for (let c = 0; c < 4; c++) {
    const n = KINDS[k++ % KINDS.length], long = ['corndog', 'tanghulu', 'odeng'].includes(n);
    const x = 54 + c * 108 + (row % 2) * 30 + (rnd() - 0.5) * 34, y = 905 - row * 140 + (rnd() - 0.5) * 40;
    const w = long ? 96 + rnd() * 20 : n === 'tteokbokki' ? 160 : 150 + rnd() * 50, rot = long ? (rnd() < 0.5 ? -1 : 1) * (55 + rnd() * 30) : (rnd() - 0.5) * 60;
    const e = stk(n, x, y, w, b); r.items.push([e, row]);
    const d = 90 + row * 48 + c * 14 + rnd() * 20;   // bottom rows land first, the pile grows upward
    run(r, e, [
      { transform: `translateY(${-y - 260}px) rotate(${rot - 140}deg) scale(1.3)`, easing: FALL },
      { transform: `translateY(0) rotate(${rot}deg) scale(1.14,.82)`, offset: 0.7, easing: 'ease-out' },
      { transform: `translateY(-14px) rotate(${rot}deg) scale(.95,1.07)`, offset: 0.86, easing: 'ease-in' },
      { transform: `translateY(0) rotate(${rot}deg) scale(1)` }], { duration: 270, delay: d, fill: 'both' });
  }
  r.word = el('word', {}, '<b class="cond"></b><span class="ko"></span>', el('wdw', {}, '', b));
  slap(r, r.word, -6, 470);
  shake(r, b, 500, 1.3);
}
const tarpDown = (r, b, dur) => {
  const t = el('tarp', {}, '', b);
  run(r, t, [{ transform: 'translateY(-105%)' }, { transform: 'translateY(2%)', offset: 0.75 }, { transform: 'translateY(0)' }], { duration: dur, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' });
  return t;
};
// the pile falls out of the bottom as the tarp rolls up
function pileAway(r) {
  run(r, r.word, [{ translate: '0 0', rotate: '0deg' }, { translate: '0 -70px', rotate: '-4deg', offset: 0.3 }, { translate: '0 1100px', rotate: '12deg' }], { duration: 300, easing: IN, fill: 'forwards' });
  r.items.forEach(([e, row]) => run(r, e, [{ translate: '0 0', rotate: '0deg' }, { translate: `${(Math.random() - 0.5) * 80}px ${1150 - row * 40}px`, rotate: `${(Math.random() - 0.5) * 120}deg` }], { duration: 280, delay: (6 - row) * 8 + Math.random() * 30, easing: FALL, fill: 'forwards' }));
}
function cover(r) {
  const tok = ++r.tok, p = pend; pend = null;
  r.state = 'hold';
  PAGES.forEach((pg) => { pg.classList.remove('fx-keep', 'fx-wait'); if (pg.hidden) stop(pg); });
  body.classList.toggle('tabv', body.classList.contains('tab'));
  if (p?.src) p.src();
  const go = () => {
    if (r.tok !== tok || r.state !== 'hold') return;
    const w = r.t0 + (r.art?.show ?? SHOW) - performance.now();
    if (w > 0) setTimeout(go, w); else reveal(r, p);
  };
  const f = $('#tabf');
  if (!$('#tabview').hidden && f._loading) { f.addEventListener('load', go, { once: true }); setTimeout(go, Math.max(HOLD_MAX, r.t0 + SHOW - performance.now())); }
  else go();
}
function reveal(r, p) {
  r.state = 'out'; const tok = ++r.tok;
  let gone = GONE;
  if (r.art) gone = r.art.out() + 20;
  else { run(r, r.tarp, [{ translate: '0 0' }, { translate: '0 -110%' }], { duration: LITE ? 230 : 260, easing: IN, fill: 'forwards' }); if (!LITE) pileAway(r); }
  setTimeout(() => { if (r.tok === tok) { r.state = 'idle'; stop(r); r.wrap.hidden = true; r.wrap.replaceChildren(); } }, gone);
  const menu = $('#menuv');
  if (!menu.hidden && !p?.was.includes(menu)) growMenu(60);
  if (p?.wasTab && !body.classList.contains('tab')) regrow(120);
}
// ---------------------------------------------------------------- rare moments: the full pile on a matcha tarp
// Level up and all of today's goals. Over everything (panels, the counter); no page swaps under it. It holds ~1 s
// and goes on its own; a tap sends it away early. loop.js waits until no other big moment is on screen.
const party = { wrap: el('rain party'), state: 'idle', tok: 0, items: [] };
party.wrap.hidden = true; body.appendChild(party.wrap);
party.wrap.addEventListener('pointerdown', () => { if (performance.now() - party.t0 > 350) party.end?.(); });
export function celebrate(big, small) {
  if (reduce.matches) return false;
  const r = party; stop(r); r.wrap.replaceChildren(); r.wrap.hidden = false;
  const tok = ++r.tok; r.t0 = performance.now(); r.state = 'in'; r.items = []; r.snack = null;
  const b = box430(r.wrap);
  r.tarp = tarpDown(r, b, 230);
  buildPile(r, b);
  const w = $('b', r.word); w.textContent = big; w.style.fontSize = `${Math.min(128, 330 / (big.length * 0.44))}px`;
  $('span', r.word).textContent = small;
  r.end = () => {
    if (r.tok !== tok || r.state !== 'in') return;
    r.state = 'out'; r.end = null;
    run(r, r.tarp, [{ translate: '0 0' }, { translate: '0 -110%' }], { duration: 260, easing: IN, fill: 'forwards' });
    pileAway(r);
    setTimeout(() => { if (r.tok === tok) { r.state = 'idle'; stop(r); r.wrap.hidden = true; r.wrap.replaceChildren(); } }, 360);
  };
  setTimeout(() => r.end?.(), 1700);
  return true;
}
export const celebrating = () => party.state !== 'idle';

function growMenu(d0 = 0) {
  const m = $('#menuv'); stop(m);
  run(m, $('.title', m), [{ translate: '-70px 0', opacity: 0 }], { duration: 280, delay: d0, easing: OUT });
  pop(m, $('.tot', m), d0 + 60);
  run(m, $('.subs', m), [{ translate: '0 -26px', opacity: 0 }], { duration: 240, delay: d0 + 70, easing: OUT });
  stagger(m, $$('.card', m), { translate: '0 40px', rotate: '4deg', opacity: 0 }, { d0: d0 + 50, step: 40, max: 6, dur: 240, easing: SLAP });
  run(m, $('.std', m), [{ translate: '0 20px', opacity: 0 }], { duration: 240, delay: d0 + 220, easing: OUT });
}

// ---------------------------------------------------------------- tabs, the default: one signature transition per tab
// 2026-12-09 late: on the phone the light tarp felt too little; the user wants artistic, whimsical transitions like
// Persona's. What makes Persona's work is not quantity: every destination has ONE big graphic gesture of its own
// (a silhouette that becomes the mask, an iris, a slanted band), two or three colours, ~0.6 s, and it is always the
// same for that destination, so it reads as that place's signature instead of noise.
//   店面 SHOP      the roller shutter slams down with REFILLIT sprayed on it, and rolls back up   · ink + matcha
//   菜單 MENU      a black cup silhouette pops in and zooms through the camera; a pink band sweeps the black off
//   常客 REGULARS  a regular leaps up as a black silhouette and fills the screen; it slices apart · sky blue
//   遠征 EXPEDITION two halves of Order's CRT map slam shut on a torn seam, our pin stabs in, they tear apart
//   朋友 FRIENDS   a cherry iris opens from the tab, a 4-cut photo strip drops in, flash 찰칵!, it is yanked away
// Each returns { cover, show, out }: ms until the screen is covered (the pages swap), earliest reveal, and the exit.
// ?tabfx=tarp is the light tarp, ?tabfx=pile (or ?rain=full) the old pile.
const MODE = (/[?&]tabfx=(art|tarp|pile)\b/.exec(location.search) || [])[1] || (LITE ? 'art' : 'pile');
const KIT = 'design/ui-explore/v2/kit/cut/';
['tall_girl_c', 'ui_pin', 'tall_girl_c_head', 'tall_boy_head', 'tall_girl_a_head', 'tall_barista_head'].forEach((n) => { const i = new Image(); i.src = `${KIT}${n}.png`; });
const SNAP = 'cubic-bezier(.6,0,.9,.5)';   // accelerating into an impact
const full = (b, cls = '', style = {}, html = '') => el(`full ${cls}`, { width: 430, height: 932, ...style }, html, b);
// the cover retreats to the right behind a slanted band of colour (Metaphor's white band, in our colour)
function sweepOff(r, b, cov, color, dur = 300) {
  const P = (L) => `polygon(${L}% 0%, 240% 0%, 240% 100%, ${L - 30}% 100%)`;
  const Q = (L) => `polygon(${L - 10}% 0%, ${L}% 0%, ${L - 30}% 100%, ${L - 40}% 100%)`;
  const o = { duration: dur, easing: 'cubic-bezier(.7,0,.25,1)', fill: 'both' };
  run(r, cov, [{ clipPath: P(-2) }, { clipPath: P(176) }], o);
  run(r, full(b, '', { background: color }), [{ clipPath: Q(-2) }, { clipPath: Q(176) }], o);
  return dur;
}
const CUP_SVG = `<svg viewBox="0 0 200 300"><g stroke="#fff" stroke-width="9" stroke-linejoin="round" paint-order="stroke">
  <rect x="112" y="-4" width="16" height="92" rx="5" transform="rotate(12 120 60)" fill="#17120F"/>
  <path d="M30 96 C 34 44, 166 44, 170 96 Z" fill="#17120F"/>
  <rect x="20" y="92" width="160" height="18" rx="6" fill="#17120F"/>
  <path d="M30 110 L170 110 L152 292 L48 292 Z" fill="#17120F"/></g>
  <path d="M37 176 L163 176 L159 222 L41 222 Z" fill="#F29BB0"/>
  <text x="100" y="214" text-anchor="middle" font-family="Cond" font-stretch="62%" font-weight="700" font-size="44" fill="#17120F">MENU</text></svg>`;
const MAP_BG = `linear-gradient(rgba(191,211,230,.16) 1px, transparent 1px) 0 0 / 100% 4px,
  linear-gradient(90deg, rgba(191,211,230,.22) 1.5px, transparent 1.5px) 0 0 / 48px 48px,
  linear-gradient(rgba(191,211,230,.22) 1.5px, transparent 1.5px) 0 0 / 48px 48px, #2B333C`;
function seam() {   // a torn diagonal from the top (x 270) to the bottom (x 150), zigzagging
  const pts = []; for (let k = 0; k <= 16; k++) { const y = (k / 16) * 100, x = 62.8 - (k / 16) * 27.9 + (k % 2 ? 2.6 : -2.6); pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`); }
  return pts;
}
const ART = {
  shop(r, b) {
    const sh = full(b, 'shutter', {}, `<div class="stencil cond">REFILLIT</div><div class="stencil2 ko">가게 · 店面</div><div class="hz"></div>`);
    run(r, sh, [{ transform: 'translateY(-102%)', easing: SNAP }, { transform: 'translateY(0)', offset: 0.72, easing: 'ease-out' }, { transform: 'translateY(-16px)', offset: 0.86, easing: 'ease-in' }, { transform: 'translateY(0)' }], { duration: 250, fill: 'both' });
    shake(r, b, 180, 0.6);
    run(r, $('.stencil', sh), [{ opacity: 0, transform: 'rotate(-4deg) scale(1.25)' }, { opacity: 1, transform: 'rotate(-4deg) scale(1)' }], { duration: 120, delay: 190, easing: OUT, fill: 'both' });
    run(r, $('.stencil2', sh), [{ opacity: 0, transform: 'translateX(-30px)' }, { opacity: 1, transform: 'none' }], { duration: 140, delay: 250, easing: OUT, fill: 'both' });
    return { cover: 190, show: 400, out: () => (run(r, sh, [{ transform: 'translateY(0)' }, { transform: 'translateY(-106%)' }], { duration: 250, easing: 'cubic-bezier(.5,0,.8,.3)', fill: 'forwards' }), 250) };
  },
  menu(r, b) {
    const cup = el('cupsil', { left: 95, top: 290, width: 240, height: 360 }, CUP_SVG, b);
    cup.style.transformOrigin = '50% 88%';
    run(r, cup, [{ opacity: 0, transform: 'rotate(-30deg) scale(.25)' }, { opacity: 1, transform: 'rotate(-7deg) scale(1)' }], { duration: 170, easing: BACK, fill: 'both' });
    run(r, cup, [{ scale: '1' }, { scale: '16' }], { duration: 170, delay: 200, easing: 'cubic-bezier(.7,0,1,.6)', fill: 'both' });
    let cov;
    setTimeout(() => { if (r.wrap.contains(cup)) { cov = full(b, '', { background: '#17120F' }); cup.remove(); } }, 370);
    return { cover: 370, show: 430, out: () => sweepOff(r, b, cov || full(b, '', { background: '#17120F' }), '#F29BB0', 300) };
  },
  regs(r, b) {
    const bg = full(b, 'halftone', { background: 'var(--sky)' });
    run(r, bg, [{ clipPath: 'polygon(0 100%, 0 100%, 0 100%, 0 100%)' }, { clipPath: 'polygon(0 -40%, 160% 0, 100% 100%, 0 100%)' }], { duration: 150, easing: OUT, fill: 'both' });
    const word = el('bigout cond', { left: 16, top: 912 }, 'REGULARS', b);
    run(r, word, [{ opacity: 0, transform: 'rotate(-90deg) translateX(-60px)' }, { opacity: 1, transform: 'rotate(-90deg) translateX(0)' }], { duration: 160, delay: 60, easing: OUT, fill: 'both' });
    const ko = el('regko ko', { left: 250, top: 70 }, '단골 · 常客', b);
    slap(r, ko, 4, 110);
    const sil = el('sil', { left: 40, top: 150, width: 420, height: 908 }, `<img src="${KIT}tall_girl_c.png" alt="">`, b);
    sil.style.transformOrigin = '48% 30%';
    run(r, sil, [{ opacity: 1, transform: 'translateY(760px) rotate(10deg)' }, { opacity: 1, transform: 'translateY(0) rotate(-4deg)' }], { duration: 180, delay: 40, easing: OUT, fill: 'both' });
    run(r, sil, [{ scale: '1' }, { scale: '9' }], { duration: 180, delay: 250, easing: 'cubic-bezier(.7,0,1,.6)', fill: 'both' });
    let cov;
    setTimeout(() => { if (r.wrap.contains(sil)) { cov = full(b, '', { background: '#17120F' }); sil.remove(); } }, 430);
    return {
      cover: 430, show: 470,
      out: () => {   // the black splits into skewed slices that slide off left and right
        cov?.remove(); bg.remove(); word.remove(); ko.remove();
        for (let k = 0; k < 6; k++) {
          const s = full(b, '', { background: '#17120F', clipPath: `polygon(0 ${k * 16.6 - 3}%, 100% ${k * 16.6 + 2}%, 100% ${(k + 1) * 16.6 + 3}%, 0 ${(k + 1) * 16.6 - 2}%)` });
          run(r, s, [{ transform: 'translateX(0)' }, { transform: `translateX(${k % 2 ? 112 : -112}%)` }], { duration: 230, delay: k * 22, easing: IN, fill: 'forwards' });
        }
        return 230 + 5 * 22;
      },
    };
  },
  exp(r, b) {
    const S = seam();
    const map = (side) => full(full(b, 'mapw'), 'maph', { background: MAP_BG, clipPath: side ? `polygon(${S.join(',')}, 100% 100%, 100% 0%)` : `polygon(0% 0%, ${S.join(',')}, 0% 100%)` },
      side ? '<span class="lbl mono" style="right:22px;top:560px">ROUTE 05-07 ▸▸</span><span class="lbl mono" style="right:30px;bottom:150px">ORDER · ZONE C</span>'
        : '<span class="lbl mono" style="left:22px;top:120px">ORDER MAP · SECTOR 5</span><span class="lbl mono" style="left:30px;top:640px">◎ 未調查</span>');
    const a = map(0).parentNode, c = map(1).parentNode;   // the wrapper carries the white torn edge (a filter outside the clip)
    run(r, a, [{ transform: 'translate(-104%, -6%) rotate(-5deg)' }, { transform: 'none' }], { duration: 170, easing: SNAP, fill: 'both' });
    run(r, c, [{ transform: 'translate(104%, 6%) rotate(-5deg)' }, { transform: 'none' }], { duration: 170, easing: SNAP, fill: 'both' });
    shake(r, b, 170, 0.8);
    const pin = el('pin', { left: 175, top: 380, width: 110, height: 110 }, `<img src="${KIT}ui_pin.png" alt="">`, b);
    run(r, pin, [{ opacity: 0, transform: 'translateY(-120px) scale(2.6) rotate(-20deg)' }, { opacity: 1, transform: 'none' }], { duration: 130, delay: 200, easing: SNAP, fill: 'both' });
    const tag = el('exptag cond', { left: 60, top: 520 }, 'EXPEDITION <span class="ko">원정 · 遠征</span>', b);
    slap(r, tag, -6, 260);
    return {
      cover: 170, show: 470,
      out: () => {
        run(r, a, [{ transform: 'none' }, { transform: 'translate(-115%, -10%) rotate(-12deg)' }], { duration: 280, easing: IN, fill: 'forwards' });
        run(r, c, [{ transform: 'none' }, { transform: 'translate(115%, 10%) rotate(10deg)' }], { duration: 280, easing: IN, fill: 'forwards' });
        run(r, pin, [{ translate: '0 0', rotate: '0deg' }, { translate: '60px -1000px', rotate: '200deg' }], { duration: 300, easing: IN, fill: 'forwards' });
        run(r, tag, [{ translate: '0 0' }, { translate: '0 900px' }], { duration: 260, easing: IN, fill: 'forwards' });
        return 300;
      },
    };
  },
  friends(r, b, i) {
    const x = 60 + Math.max(0, i) * 78, y = 890;
    const bg = full(b, 'dots', { background: 'var(--cherry)' });
    run(r, bg, [{ clipPath: `circle(0% at ${x}px ${y}px)` }, { clipPath: `circle(1150px at ${x}px ${y}px)` }], { duration: 230, easing: OUT, fill: 'both' });
    const heads = ['tall_girl_c_head', 'tall_boy_head', 'tall_girl_a_head', 'tall_barista_head'], cols = ['var(--sky)', 'var(--mustard)', 'var(--lavender)', 'var(--matcha)'];
    const strip = el('strip', { left: 115, top: 70, width: 200, height: 700 },
      heads.map((h, k) => `<div class="cell" style="background:${cols[k]}"><img src="${KIT}${h}.png" alt=""></div>`).join('') + '<div class="logo cond">REFILLIT 네컷</div>', b);
    strip.style.transformOrigin = '50% 0';
    run(r, strip, [{ transform: 'translateY(-900px) rotate(-14deg)', easing: SNAP }, { transform: 'translateY(0) rotate(6deg)', offset: 0.6, easing: 'ease-out' }, { transform: 'rotate(2deg)', offset: 0.82 }, { transform: 'rotate(4deg)' }], { duration: 300, delay: 60, fill: 'both' });
    const fl = full(b, '', { background: '#fff' });
    run(r, fl, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 160, delay: 330, fill: 'both' });
    const snd = sound(r, b, '찰칵!', 250, 600, 8, 340, 76);
    const tag = el('ftag cond', { left: 24, top: 40 }, 'FRIENDS <span class="ko">친구 · 朋友</span>', b);
    slap(r, tag, -4, 150);
    return {
      cover: 230, show: 520,
      out: () => {
        run(r, strip, [{ translate: '0 0', rotate: '0deg' }, { translate: '120px 1100px', rotate: '24deg' }], { duration: 260, easing: IN, fill: 'forwards' });
        [snd, tag].forEach((e) => run(r, e, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }));
        run(r, bg, [{ clipPath: `circle(1150px at 400px 40px)` }, { clipPath: `circle(0px at 400px 40px)` }], { duration: 300, delay: 40, easing: IN, fill: 'forwards' });
        return 340;
      },
    };
  },
};

// call right before the tab's own show/hide flips
export function tab(i, what) {
  if (reduce.matches) {
    const was = PAGES.filter((pg) => !pg.hidden);
    queueMicrotask(() => {
      body.classList.toggle('tabv', body.classList.contains('tab'));
      PAGES.filter((pg) => !pg.hidden && !was.includes(pg)).forEach((pg) => pg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 }));
    });
    return;
  }
  let r = rains.find((x) => x.state === 'in' || x.state === 'hold');
  if (r?.state === 'hold') {   // already covering: swap again under it, slap the new name on
    mark();
    if (!r.art) { setWord(r, what); if (LITE) snackPop(r, 0); else slap(r, r.word, -6, 0); }
    queueMicrotask(() => cover(r)); return;
  }
  if (r) { if (!r.art) setWord(r, what); return; }   // still dropping: same rain, new name (the pages swap when it covers)
  mark();
  rainIn(rains.find((x) => x.state === 'idle') || rains.find((x) => x.state === 'out'), what, i);
}
// the tab mocks' frame: if it is on screen right now, load the next mock only once the tarp covers it
export function tabSrc(f, url) {
  const set = () => {
    f._loading = true; f.addEventListener('load', () => { f._loading = false; }, { once: true });
    f.src = url;
  };
  if (pend && !$('#tabview').classList.contains('fx-wait')) pend.src = set; else set();
}
