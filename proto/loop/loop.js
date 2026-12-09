// Refillit · the shop's loop (2026-12-09). Stage 1's skeleton (design/core/LIVE_OPS_PLAN.md): the 3D shop
// (proto/shop) and the hand-made counter (proto/matcha) joined into one loop, each in its own frame:
//   guests queue as stickers → tap one (or the MAKE lid, which always points at the most valuable job) → a feeling
//   order is read first → make it by hand (the counter irises open) → receipt → for a feeling order, the awakening bar
//   (how well you read them + how well you made it) → cut-in in their own colour → leaf pin = a new 常客 (regular)
//   → back in the shop, the colour spreads a little further and the regular starts taking the routine orders she knows.
// Rules it follows (design/core/CORE_DIRECTION.md 玩家要一直有事做): feeling orders are only yours; regulars only make
// what they know and only take routine orders; the inspector now and then wants Order's standard drink.
// State is kept in localStorage 'refillit.loopProto'; ?reset clears it. window.__loop for scripted runs.
const $ = (s, r = document) => r.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const q = new URLSearchParams(location.search);
const CUT = 'design/ui-explore/v2/kit/cut/';

// ---------------------------------------------------------------- who comes in
// Half-awake guests: a missed dose let something through, but they can't name a drink, only a feeling. Each one's
// words carry a clue for every choice on the receipt. When they wake they see their own colour first.
const FEELERS = [
  { id: 'c', img: 'tall_girl_c', she: '她', name: '小星', code: 'R-01', col: 'sky', word: ['SKY', 'BLUE'], zh: '天空藍', cast: true,
    say: '很苦，但最後有一點點甜。\n像夏天外婆家院子裡的井水，冰冰涼涼的。',
    truth: { kind: 'matcha', strength: '濃', sweet: '微糖', ice: '正常冰' }, wake: '……這是，\n味道？' },
  { id: 'a', img: 'tall_girl_a', she: '她', name: '薰', code: 'R-02', col: 'lavender', word: ['LAVEN', 'DER'], zh: '薰衣草紫',
    say: '粉紅色的……軟軟的，\n像小時候生日蛋糕上那一顆。\n要很甜很甜。不要太冰，我怕冷。',
    truth: { kind: 'berry', pulp: '綿密', sweet: '全糖', ice: '少冰' }, wake: '我想起來了，\n生日是這個顏色。' },
  { id: 'b', img: 'tall_boy_b', she: '他', name: '阿泰', code: 'R-03', col: 'mustard', word: ['MUST', 'ARD'], zh: '芥末黃',
    say: '一顆一顆的，咬得到的那種。\n酸酸甜甜，像放學路上偷摘的。\n冰塊不要。',
    truth: { kind: 'berry', pulp: '多果粒', sweet: '半糖', ice: '去冰' }, wake: '……酸的。\n原來酸是這種感覺。' },
];
// people who are already awake: they found the shop through friends and order by name
const NAMED = [
  { who: '智妍', img: 'tall_barista_head', line: '老樣子，但今天想換個口味。' },
  { who: '隔壁大樓的維修員', img: 'tall_boy_head', line: '快一點，休息時間只有十分鐘。' },
  { who: '韓先生', img: 'tall_barista_head', line: '跟上次一樣細心就好。' },
  { who: '戴護目鏡的學生', img: 'tall_boy_head', line: '朋友說這裡的飲料……有味道？' },
];
const INSPECTOR = { who: '巡檢機器人 R-7', tag: '秩序', line: '標準飲料一杯。請依規格製作。' };
const DRINK = { matcha: '冰抹茶拿鐵', berry: '草莓牛奶', std: '標準飲料 STD-07' };
const PRICE = { matcha: 4500, berry: 5000, std: 2000 };
const TIP = { S: 1500, A: 800, B: 300, C: 0, D: 0 };
const OPT = {
  kind: [['matcha', '冰抹茶拿鐵'], ['berry', '草莓牛奶']],
  strength: ['淡', '標準', '濃'], pulp: ['多果粒', '綿密'],
  sweet: ['無糖', '微糖', '半糖', '全糖'], ice: ['去冰', '少冰', '正常冰', '多冰'],
};
const WAKE_AT = 0.7;   // the awakening bar's threshold: 55% the making, 45% the reading

// ---------------------------------------------------------------- state
const KEY = 'refillit.loopProto';
if (q.has('reset')) localStorage.removeItem(KEY);
const st = Object.assign({ won: 0, sus: 40, served: 0, no: 0, regs: [], sinceInsp: 0, lastFeel: -9, feelTries: {} }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(st));
const queue = [];   // { no, type: 'feel'|'named'|'std', f (feeler), g (named guest), order, by (regular code), t, dur }
let making = null, opened = false, clock = 0, nextArrive = 2.5, nextPatrol = 120, patrolT = 0;

// ---------------------------------------------------------------- the two frames
const shopF = $('#shop'), makeF = $('#matcha');
const ready = { shop: false, matcha: false };
const toShop = (m) => shopF.contentWindow?.postMessage(m, '*');
const toMake = (m) => makeF.contentWindow?.postMessage(m, '*');
addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'ready') { ready[m.who] = true; tapReady(); if (m.who === 'shop') syncShop(); }
  else if (m.type === 'served') served(m);
});
// a frame can finish loading before this module runs and miss its own 'ready' post: look for it (same origin) too
function pollReady() {
  try {
    if (!ready.shop && shopF.contentWindow.__shop) { ready.shop = true; syncShop(); }
    if (!ready.matcha && makeF.contentWindow.__mt) ready.matcha = true;
  } catch { /* not there yet */ }
  tapReady();
  if (!ready.shop || !ready.matcha) setTimeout(pollReady, 300);
}
setTimeout(pollReady, 300);
function tapReady() {
  $('#tap-sub').textContent = ready.shop && ready.matcha ? '' : `載入中… ${ready.shop ? '店面 ✓' : '店面'} · ${ready.matcha ? '櫃台 ✓' : '櫃台'}`;
}
tapReady();
function syncShop() {
  toShop({ cmd: 'awake', n: st.regs.length });
  const c = st.regs.includes('c'), atCounter = queue.some((x) => x.by === 'R-01');
  toShop({ cmd: 'cast', show: { sit: c && !atCounter, counter: c && atCounter } });
}

// ---------------------------------------------------------------- little sounds (the parent's own, for the shop side)
let ac = null;
function ping(f = 1320, dur = 0.12, vol = 0.12) {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.75, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
function toast(html, ms = 1800) { const el = $('#toast'); el.innerHTML = html; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), ms); }
const won = (n) => `₩ ${Math.round(n).toLocaleString('en-US')}`;

// ---------------------------------------------------------------- opening
$('#tap').addEventListener('click', () => {
  if (opened || !ready.shop) return;
  opened = true;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no audio */ }
  $('#tap').classList.add('off'); toShop({ cmd: 'open' });
  ping(880, 0.3, 0.08);
});
$('#dev-reset').addEventListener('click', () => { localStorage.removeItem(KEY); location.reload(); });

// ---------------------------------------------------------------- arrivals
const knows = (code) => { const f = FEELERS.find((x) => x.code === code); return f ? f.truth.kind : null; };
const feelerWaiting = () => queue.find((x) => x.type === 'feel');
function nextFeeler() { return FEELERS.find((f) => !st.regs.includes(f.id)); }
function randomOrder(kind) {
  const o = { kind, sweet: pick(OPT.sweet), ice: pick(OPT.ice), milk: [{ i: pick([0, 0, 0, 1, 2]), p: 1 }] };
  if (kind === 'berry') o.pulp = pick(OPT.pulp); else o.strength = pick(OPT.strength);
  return o;
}
function arrive(type) {
  const no = ++st.no;
  let it;
  if (type === 'feel') it = { no, type, f: nextFeeler() };
  else if (type === 'std') it = { no, type, order: { kind: 'std' } };
  else {
    const g = pick(NAMED);
    it = { no, type: 'named', g, order: randomOrder(Math.random() < 0.45 ? 'berry' : 'matcha') };
  }
  it.t = clock; it.fresh = true;
  queue.push(it); save(); render(); ping(type === 'std' ? 520 : 1560, 0.1, 0.07);
  if (type === 'std') toast('秩序的巡檢機器人進店了');
}
function pickArrival() {
  if (!st.served && !st.regs.length && !queue.length) return 'feel';   // day 1: the first guest is the half-awake girl
  if (st.served >= 2 && st.sinceInsp >= 4 && !queue.some((x) => x.type === 'std') && making?.type !== 'std') return 'std';
  if (nextFeeler() && !feelerWaiting() && making?.type !== 'feel' && st.served - st.lastFeel >= 3) return 'feel';
  return 'named';
}

// ---------------------------------------------------------------- regulars take routine orders they know
function regsWork(dt) {
  for (const it of queue) {
    if (!it.by) continue;
    it.prog = Math.min(1, it.prog + dt / it.dur);
    if (it.prog >= 1) {
      const pay = Math.round(PRICE[it.order.kind] * 0.9);
      st.won += pay; st.served++; st.sinceInsp++;
      leave(it); toast(`${it.by} 做好了 #${String(it.no).padStart(2, '0')} ${DRINK[it.order.kind]} <b>+${won(pay)}</b>`);
      bumpMoney(); save(); syncShop();
    }
  }
  // a regular helps only when routine orders pile up (two or more waiting that she knows)
  for (const code of st.regs.map((id) => FEELERS.find((f) => f.id === id).code)) {
    if (queue.some((x) => x.by === code)) continue;
    const mine = queue.filter((x) => x.type === 'named' && !x.by && x !== making && x.order.kind === knows(code));
    const routine = queue.filter((x) => x.type === 'named' && !x.by && x !== making);
    if (routine.length >= 2 && mine.length) {
      const it = mine[0]; it.by = code; it.prog = 0; it.dur = rand(38, 50);
      toast(`${code} 接了 #${String(it.no).padStart(2, '0')}`); render(); syncShop();
    }
  }
}
function leave(it) {
  const i = queue.indexOf(it); if (i >= 0) queue.splice(i, 1);
  render();
}

// ---------------------------------------------------------------- the shop's own patrol (a drone down the street)
function patrolTick(dt) {
  if (patrolT > 0) { patrolT -= dt; if (patrolT <= 0) $('#patrolbar').hidden = true; return; }
  nextPatrol -= dt * (0.6 + st.sus / 100);
  if (nextPatrol <= 0 && !making) {
    nextPatrol = rand(150, 240); patrolT = 12;   // rare: the hologram disguise only shows while the drone is here
    toShop({ cmd: 'patrol' }); $('#patrolbar').hidden = false; ping(330, 0.4, 0.08);
  }
}

// ---------------------------------------------------------------- the screen
const HEAD = (it) => (it.type === 'feel' ? `${it.f.img}_head` : it.type === 'std' ? null : it.g.img);
function best() {   // what the MAKE lid points at: a feeling order, then the inspector, then the oldest routine order
  const free = queue.filter((x) => !x.by);
  return free.find((x) => x.type === 'feel') || free.find((x) => x.type === 'std') || free[0] || null;
}
function optsLine(o) {
  if (o.kind === 'std') return '照規格';
  return [o.kind === 'berry' ? o.pulp : o.strength, o.sweet, o.ice].join(' / ');
}
function render() {
  const el = $('#queue'), W = el.clientWidth, n = queue.length, b = best();
  const keep = new Set();
  queue.forEach((it, i) => {
    let s = el.querySelector(`[data-no="${it.no}"]`);
    if (!s) {
      s = document.createElement('div'); s.dataset.no = it.no; s.className = 'q in';
      s.addEventListener('click', () => { if (!it.by) begin(it); });
      el.appendChild(s);
    }
    keep.add(s);
    const no = `#${String(it.no).padStart(2, '0')}`;
    const head = HEAD(it);
    s.className = `q ${it.fresh ? 'in' : ''} ${it.type} ${it.type === 'feel' ? 'grey' : ''} ${it.by ? 'taken' : ''} ${it === b ? 'next' : ''}`;
    it.fresh = false;
    const reg = it.by && FEELERS.find((f) => f.code === it.by);
    const html = `${head ? `<img class="head sticker" src="${CUT}${head}.png" alt="">` : `<img class="head sticker" src="${CUT}crt.png" alt="" style="width:70px">`}
      <div class="pos ${it.type === 'std' ? 'crt' : ''}"><span class="tiny">${no} · ${it.type === 'feel' ? '剛醒來' : it.type === 'std' ? '秩序' : '熟客'}</span>
      ${it.type === 'feel' ? `<b>「${it.f.say.split('\n')[0]}」</b>` : `<b>${DRINK[it.order.kind]}</b><span class="o">${optsLine(it.order)}</span>`}<div class="bar"></div></div>
      ${it.type === 'feel' ? '<div class="only">只有你能做</div>' : ''}
      ${reg ? `<div class="who"><img src="${CUT}${reg.img}_head.png" alt="">${reg.code}<i></i></div>` : ''}`;
    if (s._html !== html) { s.innerHTML = html; s._html = html; }   // (rebuilding it every tick would reload the pictures)
    if (reg) s.querySelector('.who i').style.setProperty('--p', `${Math.round(it.prog * 100)}%`);
    const step = n > 1 ? Math.min(136, (W - 130) / (n - 1)) : 0;
    s.style.left = `${i * step}px`; s.style.top = `${[16, 0, 22, 6][i % 4]}px`;
    s.style.transform = `rotate(${[-7, 5, -3, 4][i % 4]}deg)`; s.style.zIndex = 10 - i;
  });
  [...el.children].forEach((c) => { if (!keep.has(c)) c.remove(); });
  // the lid
  const mb = $('#makebtn');
  mb.classList.toggle('idle', !b); mb.classList.toggle('pulse', !!b && b.type === 'feel'); mb.classList.toggle('hot', !!b && b.type === 'std');
  $('#makesub').textContent = !b ? '等客人上門…' : b.type === 'feel' ? `#${String(b.no).padStart(2, '0')} 只有你能喚醒${b.f.she}`
    : b.type === 'std' ? '巡檢 · 標準飲料' : `#${String(b.no).padStart(2, '0')} ${DRINK[b.order.kind]}`;
  // header
  $('#tag').textContent = `抹茶巷 5-07 · AWAKE ${st.regs.length}`;
  $('#money').innerHTML = `<small>WON</small>${won(st.won)}`;
  const pips = Math.ceil(st.sus / 20);
  $('#sus span').innerHTML = '<i class="on"></i>'.repeat(pips) + '<i></i>'.repeat(5 - pips);
  $('#sus').classList.toggle('hot', pips >= 4);
  // regulars
  $('#regs').innerHTML = st.regs.map((id) => {
    const f = FEELERS.find((x) => x.id === id), busy = queue.find((x) => x.by === f.code);
    return `<div class="reg" style="--g:var(--${f.col})"><img src="${CUT}${f.img}_head.png" alt=""><div>${f.code} ${f.name}<small>${busy ? `在做 #${String(busy.no).padStart(2, '0')}` : `會做${DRINK[f.truth.kind]} · 待命`}</small></div></div>`;
  }).join('');
}
function bumpMoney() { const m = $('#money'); m.classList.add('bump'); setTimeout(() => m.classList.remove('bump'), 220); }
$('#makebtn').addEventListener('click', () => { const b = best(); if (b) begin(b); else toast('還沒有客人'); });

// ---------------------------------------------------------------- a job: read (feeling orders) → make
let guess = null;
function begin(it) {
  if (making || !opened) return;
  if (it.type === 'feel') { openRead(it); return; }
  startMake(it, { ...it.order, no: it.no, guest: it.type === 'std' ? INSPECTOR : { who: it.g.who, tag: '熟客', line: it.g.line } });
}
function openRead(it) {
  const f = it.f, L = $('#read');
  L.style.setProperty('--g', `var(--${f.col})`);
  $('.fig', L).src = `${CUT}${f.img}.png`;
  $('#rd-no').textContent = `No.${String(it.no).padStart(3, '0')} · 剛醒來`;
  $('#rd-say').textContent = f.say;
  guess = { kind: null, strength: null, pulp: null, sweet: null, ice: null };
  L.hidden = false; L.dataset.no = it.no;
  drawRows();
}
function drawRows() {
  const rows = [['DRINK', 'kind', OPT.kind]];
  if (guess.kind === 'berry') rows.push(['FRUIT', 'pulp', OPT.pulp]);
  else rows.push(['MATCHA', 'strength', OPT.strength]);
  rows.push(['SWEET', 'sweet', OPT.sweet], ['ICE', 'ice', OPT.ice]);
  $('#rd-rows').innerHTML = `<div class="no"><span class="tiny">YOUR GUESS · 你的解讀</span><span class="tiny">MILK 鮮奶</span></div>` + rows.map(([k, key, opts]) =>
    `<div class="row"><span class="k">${k}</span><span class="chips">${opts.map((o) => {
      const [v, label] = Array.isArray(o) ? o : [o, o];
      const off = key === 'strength' && !guess.kind;
      return `<button class="c ${guess[key] === v ? 'pick' : ''}" data-k="${key}" data-v="${v}" ${off ? 'style="opacity:.45"' : ''}>${label}</button>`;
    }).join('')}</span></div>`).join('');
}
$('#rd-rows').addEventListener('click', (e) => {
  const c = e.target.closest('.c'); if (!c) return;
  guess[c.dataset.k] = c.dataset.v; ping(1900, 0.05, 0.05); drawRows();
});
$('#rd-back').addEventListener('click', () => { $('#read').hidden = true; });
$('#rd-go').addEventListener('click', () => {
  const missing = !guess.kind ? '飲品' : !(guess.kind === 'berry' ? guess.pulp : guess.strength) ? (guess.kind === 'berry' ? '果肉' : '濃度') : !guess.sweet ? '甜度' : !guess.ice ? '冰量' : null;
  if (missing) { toast(`還沒圈${missing}`); return; }
  const it = queue.find((x) => x.no === +$('#read').dataset.no);
  $('#read').hidden = true;
  const o = { kind: guess.kind, sweet: guess.sweet, ice: guess.ice, milk: [{ i: 0, p: 1 }], feel: true };
  if (guess.kind === 'berry') o.pulp = guess.pulp; else o.strength = guess.strength;
  it.guess = { ...guess };
  startMake(it, { ...o, no: it.no, guest: { who: `No.${String(it.no).padStart(3, '0')}`, tag: '剛醒來', line: it.f.say.split('\n')[0] } });
});
function startMake(it, order) {
  making = it;
  const r = $('#makebtn').getBoundingClientRect();
  $('#make').style.setProperty('--ix', `${r.left + r.width * 0.45}px`); $('#make').style.setProperty('--iy', `${r.top + r.height * 0.5}px`);
  toMake({ cmd: 'make', order, sus: st.sus });
  document.body.classList.add('making');
  requestAnimationFrame(() => $('#make').classList.add('open'));
  setTimeout(() => toShop({ cmd: 'pause', on: true }), 560);
  ping(1180, 0.1, 0.06);
}
function closeMake() {
  toShop({ cmd: 'pause', on: false });
  $('#make').classList.remove('open');
  setTimeout(() => { toMake({ cmd: 'pause', on: true }); document.body.classList.remove('making'); }, 560);
}

// ---------------------------------------------------------------- served: pay, or the awakening
function served(m) {
  const it = making; if (!it) return;
  making = null;
  if (m.sus != null) st.sus = m.sus;
  closeMake();
  st.served++;
  if (it.type === 'std') {
    st.sinceInsp = 0; st.won += PRICE.std;
    toast(`巡檢 ${({ PASS: '通過', WARN: '警告', FLAG: '記一筆' })[m.verdict] || ''} <b>+${won(PRICE.std)}</b>`);
  } else if (it.type === 'named') {
    st.sinceInsp++;
    const pay = PRICE[it.order.kind] + (TIP[m.grade] || 0); st.won += pay;
    toast(`#${String(it.no).padStart(2, '0')} ${m.grade} <b>+${won(pay)}</b>${TIP[m.grade] ? ' · 含小費' : ''}`);
  } else {
    st.sinceInsp++;
    leave(it); save(); bumpMoney();
    setTimeout(() => wake(it, m), 520);
    return;
  }
  leave(it); bumpMoney(); save(); syncShop();
}
function wake(it, m) {
  const f = it.f, t = f.truth, g = it.guess, L = $('#wake');
  L.style.setProperty('--guest', `var(--${f.col})`); L.style.setProperty('--guest-d', `var(--${f.col === 'sky' ? 'sky-d' : f.col})`);
  L.style.setProperty('--gs', '.9');
  $('.head', L).src = `${CUT}${f.img}_head.png`;
  const rows = [['DRINK', DRINK[g.kind], g.kind === t.kind, DRINK[t.kind]]];
  if (g.kind === t.kind) rows.push([t.kind === 'berry' ? 'FRUIT' : 'MATCHA', t.kind === 'berry' ? g.pulp : g.strength, (t.kind === 'berry' ? g.pulp === t.pulp : g.strength === t.strength), t.kind === 'berry' ? t.pulp : t.strength]);
  else rows.push([t.kind === 'berry' ? 'FRUIT' : 'MATCHA', '—', false, t.kind === 'berry' ? t.pulp : t.strength]);
  rows.push(['SWEET', g.sweet, g.sweet === t.sweet, t.sweet], ['ICE', g.ice, g.ice === t.ice, t.ice]);
  const read = (rows[0][2] ? 2 : 0) + rows.slice(1).filter((r) => r[2]).length;   // the drink counts double
  const readK = read / 5, craft = m.total ?? 0;
  const val = Math.min(1, 0.55 * craft + 0.45 * readK);
  $('#wk-rows').innerHTML = rows.map(([k, mine, ok, truth]) => `<li><small>${k}</small><span>${mine}${ok ? '' : `<em>她想要的是 ${truth}</em>`}</span><i class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'}</i></li>`).join('')
    + `<li><small>MADE</small><span>手做 ${m.grade || '—'}<em>${Math.round(craft * 100)} 分</em></span><i class="${craft >= 0.8 ? 'ok' : 'bad'}">${craft >= 0.8 ? '✓' : '△'}</i></li>`;
  const N = 20, segs = $('#wk-segs');
  segs.innerHTML = Array.from({ length: N }, (_, i) => `<i class="${i === Math.round(WAKE_AT * N) - 1 ? 'th' : ''}"></i>`).join('');
  $('#wk-msg').textContent = ''; $('#wk-go').hidden = true; $('#wk-pct').textContent = '0%';
  L.hidden = false;
  const ok = val >= WAKE_AT;
  const t0 = performance.now(), dur = 1600;
  const tick = (now) => {
    let k = Math.min(1, (now - t0) / dur), v = val * (1 - Math.pow(1 - k, 2.4));
    if (ok) v = Math.min(v, 0.99);   // it stops at 99, holds, then snaps
    [...segs.children].forEach((s, i) => s.classList.toggle('on', i < Math.round(v * N)));
    $('#wk-pct').textContent = `${Math.floor(v * 100)}%`;
    if (k < 1) { requestAnimationFrame(tick); return; }
    if (ok) {
      setTimeout(() => {
        [...segs.children].forEach((s) => s.classList.add('on')); $('#wk-pct').textContent = '100%';
        L.style.setProperty('--gs', '0'); ping(1760, 0.25, 0.12);
        setTimeout(() => { L.hidden = true; cutIn(f); }, 650);
      }, 600);
    } else {
      st.feelTries[f.id] = (st.feelTries[f.id] || 0) + 1; st.lastFeel = st.served; save();
      $('#wk-msg').textContent = `${f.she}的眼睛亮了一下，又暗回去了。\n還差一點……${f.she}會再來的。`;
      $('#wk-go-t').textContent = '回店裡 →'; $('#wk-go').hidden = false; ping(440, 0.3, 0.08);
    }
  };
  requestAnimationFrame(tick);
}
$('#wk-go').addEventListener('click', () => { $('#wake').hidden = true; render(); });
function cutIn(f) {
  const L = $('#cut');
  L.style.setProperty('--guest', `var(--${f.col})`); L.style.setProperty('--guest-d', `var(--${f.col === 'sky' ? 'sky-d' : f.col})`);
  $('#ct-big').innerHTML = `<b>${f.word[0]}</b><b>${f.word[1]}</b>`;
  $('#ct-tag').textContent = `醒了 · ${f.she}的顏色是${f.zh}`;
  $('.fig', L).src = `${CUT}${f.img}.png`;
  $('#ct-say').textContent = f.wake;
  $('#ct-go-t').textContent = `給${f.she}葉子別針 · 成為常客 →`;
  L.hidden = false; L.classList.remove('show'); void L.offsetWidth; L.classList.add('show');
  L.dataset.id = f.id;
}
$('#ct-go').addEventListener('click', () => {
  const f = FEELERS.find((x) => x.id === $('#cut').dataset.id);
  $('#cut').hidden = true;
  st.regs.push(f.id); st.lastFeel = st.served; st.sus = Math.min(100, st.sus + 10); save();
  const L = $('#card');
  L.style.setProperty('--guest', `var(--${f.col})`);
  $('#cd-code').textContent = f.code; $('.head', L).src = `${CUT}${f.img}_head.png`;
  $('#cd-name').textContent = `${f.name}`;
  $('#cd-knows').textContent = DRINK[f.truth.kind];
  L.hidden = false; L.classList.remove('show'); void L.offsetWidth; L.classList.add('show');
  ping(1320, 0.14, 0.1); setTimeout(() => ping(1760, 0.2, 0.1), 140);
});
$('#cd-go').addEventListener('click', () => {
  $('#card').hidden = true; render(); syncShop();
  toast(`可疑度 +10 · 喚醒的人越多，秩序越注意這裡`, 2600);
});

// ---------------------------------------------------------------- the clock
let last = performance.now(), renderT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const busy = !$('#read').hidden || !$('#wake').hidden || !$('#cut').hidden || !$('#card').hidden;
  if (opened && !busy) {
    clock += dt;
    nextArrive -= dt;
    if (nextArrive <= 0) {
      if (queue.length < 4) arrive(pickArrival());
      nextArrive = queue.length ? rand(26, 40) : rand(6, 10);
    }
    regsWork(dt);
    patrolTick(dt);
    st.sus = Math.max(0, st.sus - dt * 0.05);   // time cools it down
    renderT -= dt; if (renderT <= 0) { renderT = 0.5; render(); }
  }
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
addEventListener('resize', render);
window.__loop = { st, queue, arrive, begin, served, get making() { return making; }, render, FEELERS, toShop, toMake };
