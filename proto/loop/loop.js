// Refillit · the shop's loop (2026-12-09). Stage 1's skeleton (design/core/LIVE_OPS_PLAN.md): the 3D shop
// (proto/shop) and the hand-made counter (proto/matcha) joined into one loop, each in its own frame:
//   guests queue at the window → tap one (or the MAKE cup, which always points at the most valuable job) → a feeling
//   order is read first → make it by hand (the counter irises open) → receipt → for a feeling order, the awakening bar
//   (how well you read them + how well you made it) → cut-in in their own colour → leaf pin = a new 常客 (regular)
//   → back in the shop, the colour spreads a little further and the regular starts taking the routine orders she knows.
// Rules it follows (design/core/CORE_DIRECTION.md 玩家要一直有事做): feeling orders are only yours; regulars only make
// what they know and only take routine orders; the inspector now and then wants Order's standard drink.
// State is kept in localStorage 'refillit.loopProto'; ?reset clears it. window.__loop for scripted runs.
import { makeNav } from './nav.js';
import * as fx from './fx.js';
import { loopLog } from '../playlog/rec.js';   // the playtest log, read on proto/playlog/
const plog = loopLog();   // transitions only: it animates around the hidden / class flips made here
const $ = (s, r = document) => r.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const q = new URLSearchParams(location.search);
const CUT = 'design/ui-explore/v2/kit/cut/';

// ---------------------------------------------------------------- who comes in
// Half-awake guests: a missed dose let something through, but they can't name a drink, only a feeling. Each one's
// words carry a clue for every choice on the receipt. When they wake they see their own colour first.
const FEELERS = [
  { id: 'c', img: 'tall_girl_c', she: '她', name: '小星', code: 'R-01', col: 'cherry', word: ['CHER', 'RY'], zh: '櫻桃紅', cast: true,
    say: '我想喝苦苦的，但最後有一點點甜的那種。\n要冰冰涼涼的，像夏天外婆家院子裡的井水。',
    truth: { kind: 'matcha', strength: '濃', sweet: '微糖', ice: '正常冰' }, wake: '……等等，\n這就是味道嗎？' },
  { id: 'a', img: 'tall_girl_a', she: '她', name: '薰', code: 'R-02', col: 'lavender', word: ['LAVEN', 'DER'], zh: '薰衣草紫',
    say: '我想要粉紅色、軟軟綿綿的。\n就像小時候生日蛋糕上的那一顆。\n要很甜喔！冰少一點，我怕冷。',
    truth: { kind: 'berry', pulp: '綿密', sweet: '全糖', ice: '少冰' }, wake: '我想起來了……\n生日就是這個顏色。' },
  { id: 'b', img: 'tall_boy_b', she: '他', name: '阿泰', code: 'R-03', col: 'mustard', word: ['MUST', 'ARD'], zh: '芥末黃',
    say: '我要一顆一顆、咬得到果肉的那種。\n酸酸甜甜的，像放學路上偷摘來吃的。\n冰塊不用喔。',
    truth: { kind: 'berry', pulp: '多果粒', sweet: '半糖', ice: '去冰' }, wake: '……好酸。\n原來酸是這種感覺。' },
];
// people who are already awake: they found the shop through friends and order by name
const NAMED = [
  { who: '智妍', img: 'tall_barista_head', line: '今天不要老樣子了，想換個口味！' },
  { who: '隔壁大樓的維修員', img: 'tall_boy_head', line: '可以快一點嗎？我休息只有十分鐘。' },
  { who: '韓先生', img: 'tall_barista_head', line: '跟上次一樣就好，你做的我放心。' },
  { who: '戴護目鏡的學生', img: 'tall_boy_head', line: '我朋友說，這裡的飲料喝得出味道？' },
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
const WAKE_AT = 0.7;
// The shop starts as a disused warehouse (proto/shop DECOR); each of these swaps one part for the finished shop.
// Ordered by price: the clean-up is the first drink's worth, the cup on the roof is the long goal.
const FIX = [
  ['clean', '大掃除', '把上一任房客留下的紙箱、垃圾袋、倒掉的椅子清出去', 3000],
  ['window', '拆掉封窗木板', '後牆的圓窗重新見光，窗台可以放東西', 4000],
  ['plants', '綠植', '門口、窗台、天花板吊盆，都放上植物', 5000],
  ['sign', '招牌', '手寫紙板換成 REFILLIT 招牌', 6000],
  ['lights', '吊燈和燈串', '裸燈泡換成吊燈，天花板拉一串燈泡', 6000],
  ['porch', '門口磨石地和黑板', '人行道鋪一片磨石，擺黑板立牌', 7000],
  ['wall', '牆面粉刷', '發霉的灰磚牆刷上燕麥色灰泥，吧台後貼磁磚', 8000],
  ['awning', '條紋遮雨棚', '抹茶綠白條紋，花邊下掛燈串', 9000],
  ['shelf', '層架和菜單燈箱', '空鐵架換成木層架擺滿罐子，紙板菜單換成燈箱', 9000],
  ['floor', '木地板', '裂掉、有水漬的水泥地鋪上木地板', 10000],
  ['facade', '外牆木作', '灰牆換成深色木作，牆頂流下牛奶', 12000],
  ['table', '常客長桌', '棧板和木箱換成長桌、地毯和高腳椅', 14000],
  ['counter', '膠囊吧台', '油桶上的舊門板換成木作膠囊吧台', 15000],
  ['cup', '屋頂巨杯', '頂樓生鏽的架子上，立起一杯抹茶拿鐵', 30000],
];   // the awakening bar's threshold: 55% the making, 45% the reading

// ---------------------------------------------------------------- state
const KEY = 'refillit.loopProto';
if (q.has('reset')) localStorage.removeItem(KEY);
const st = Object.assign({ won: 0, sus: 40, served: 0, no: 0, regs: [], sinceInsp: 0, lastFeel: -9, feelTries: {}, decor: [], sold: {}, best: {}, byRegs: {}, xp: 0, lv: 1, vouchers: 0, day: null }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(st));
// what the menu page shows: cups sold per drink (yours and the regulars'), and the best hand-made grade
const GRADES = ['S', 'A', 'B', 'C', 'D'];
function sold(kind, grade, byReg) {
  st.sold[kind] = (st.sold[kind] || 0) + 1;
  if (byReg) st.byRegs[kind] = (st.byRegs[kind] || 0) + 1;
  if (grade && GRADES.includes(grade) && (!st.best[kind] || GRADES.indexOf(grade) < GRADES.indexOf(st.best[kind]))) st.best[kind] = grade;
}
const queue = [];   // { no, type: 'feel'|'named'|'std', f (feeler), g (named guest), order, by (regular code), t, dur }
let making = null, opened = false, clock = 0, nextArrive = 2.5, nextPatrol = 120, patrolT = 0;
let cup = null, cupWant = '';   // the 3D MAKE cup, once cup3d.js has loaded (see syncCup)

// ---------------------------------------------------------------- YOU (level) and 今日 (today's goals)
// XP comes from the work itself: cups you make (more for a good grade), the regulars' cups, the inspector's drink,
// an awakening, a renovation, a claimed goal. A level asks a little more each time. Levels unlock nothing yet.
// Today's five goals follow the loop's own verbs and reset at local midnight (wall-clock days, like the main game).
// Each claim pays a 研習券 (study voucher: drink upgrades will cost them, not built yet) + XP; all five, a bonus bag.
const XP = { make: 10, grade: { S: 10, A: 6, B: 3 }, reg: 3, std: 5, wake: 60, fix: 25, goal: 20 };
const lvNeed = (lv) => 60 + 40 * (lv - 1);
const GOALS = [
  { id: 'make', nm: '親手做 3 杯飲料', n: 3 },
  { id: 'grade', nm: '做出一杯 A 以上', n: 1 },
  { id: 'feel', nm: '接一張感覺訂單', n: 1 },
  { id: 'insp', nm: '做一杯巡檢的標準飲料', n: 1 },
  { id: 'earn', nm: '今天賺 ₩ 20,000', n: 20000, money: true },
];
const ALL_BONUS = { vouchers: 2, won: 3000 };
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function today() {
  if (!st.day || st.day.date !== dayKey()) st.day = { date: dayKey(), p: {}, got: [], all: false };
  return st.day;
}
const track = (id, n = 1) => { const d = today(); d.p[id] = (d.p[id] || 0) + n; };
const done = (g) => (today().p[g.id] || 0) >= g.n;
function gain(xp) {
  st.xp += xp; let up = false;
  while (st.xp >= lvNeed(st.lv)) { st.xp -= lvNeed(st.lv); st.lv++; up = true; }
  if (up) setTimeout(() => moment(`LV ${String(st.lv).padStart(2, '0')}`, '레벨 업 · 升級', () => {
    const me = $('#me'); me.classList.remove('up'); void me.offsetWidth; me.classList.add('up');
    ping(1320, 0.12, 0.1); setTimeout(() => ping(1980, 0.2, 0.1), 120);
  }, `升級 <b>LV ${String(st.lv).padStart(2, '0')}</b>`), 1300);
}
// a rare moment gets the full snack pile (fx.celebrate), but only once nothing else big is on screen: the counter,
// the awakening, the cut-in, the new regular's card, a feeling order, or another celebration. "Reduce motion": a toast.
function moment(big, small, then, fallback) {
  const busy = () => making || ['#wake', '#cut', '#card', '#read'].some((s) => !$(s).hidden) || fx.celebrating();
  const go = () => {
    if (busy()) { setTimeout(go, 400); return; }
    if (!fx.celebrate(big, small)) toast(fallback, 2200);
    then?.();
  };
  go();
}
function renderMe() {
  $('#me-lv').textContent = `LV ${String(st.lv).padStart(2, '0')}`;
  $('#me-ring').setAttribute('stroke-dasharray', `${(194.8 * st.xp / lvNeed(st.lv)).toFixed(1)} 200`);
  const d = today(), n = GOALS.filter(done).length;
  $('#td-n').textContent = `${n}/${GOALS.length}`;
  const can = GOALS.some((g) => done(g) && !d.got.includes(g.id)) || (d.got.length === GOALS.length && !d.all);
  $('#today').classList.toggle('can', can);
}
function untilMidnight() {
  const now = new Date(), m = new Date(now); m.setHours(24, 0, 0, 0);
  const min = Math.ceil((m - now) / 60000);
  return min >= 60 ? `還有 ${Math.floor(min / 60)} 小時 ${min % 60} 分` : `還有 ${min} 分`;
}
const STAMP = 'design/ui-explore/v2/kit/cut/ui_stamp.png';
function openToday() {
  if (making) return;
  const d = today(), n = GOALS.filter(done).length;
  $('#td-n2').textContent = `${n}/${GOALS.length}`;
  $('#td-left').textContent = untilMidnight();
  $('#td-list').innerHTML = GOALS.map((g) => {
    const v = Math.min(g.n, d.p[g.id] || 0), got = d.got.includes(g.id), ok = v >= g.n;
    const pg = g.money ? `${won(v)} / ${won(g.n)}` : `${v} / ${g.n}`;
    return `<li class="${got ? 'got' : ok ? 'can' : ''}" data-id="${g.id}"><span class="nm">${g.nm}</span>
      <span class="pg"><i style="--p:${Math.round((v / g.n) * 100)}%"></i>${pg}</span>
      <button data-id="${g.id}" ${ok && !got ? '' : 'disabled'}>${ok ? '<b>領取</b>' : ''}研習券 ×1</button>
      ${got ? `<img class="stamp" src="${STAMP}" alt="">` : ''}</li>`;
  }).join('');
  const all = $('#td-all');
  all.className = `all ${d.all ? 'got' : d.got.length === GOALS.length ? 'can' : ''}`;
  $('#td-allgo').disabled = !(d.got.length === GOALS.length && !d.all);
  $('#td-v').textContent = st.vouchers;
  $('#todayl').hidden = false;
}
$('#today').addEventListener('click', () => { ping(1560, 0.06, 0.05); openToday(); });
$('#td-go').addEventListener('click', () => { $('#todayl').hidden = true; });
$('#td-list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]'); if (!b || b.disabled) return;
  const d = today(), g = GOALS.find((x) => x.id === b.dataset.id);
  if (!g || !done(g) || d.got.includes(g.id)) return;
  d.got.push(g.id); st.vouchers++; gain(XP.goal); save();
  ping(990, 0.08, 0.1); setTimeout(() => ping(1480, 0.14, 0.1), 90);
  openToday(); renderMe();
});
$('#td-allgo').addEventListener('click', () => {
  const d = today(); if (d.all || d.got.length !== GOALS.length) return;
  d.all = true; st.vouchers += ALL_BONUS.vouchers; st.won += ALL_BONUS.won; save();
  bumpMoney(); ping(880, 0.2, 0.1); setTimeout(() => ping(1320, 0.3, 0.1), 160);
  moment('ALL CLEAR', `다 했다 · 今日全部完成 · 研習券 +${ALL_BONUS.vouchers}`, null, `今日全部完成 <b>研習券 +${ALL_BONUS.vouchers} · +${won(ALL_BONUS.won)}</b>`);
  openToday(); render();
});
$('#me').addEventListener('click', () => {
  toast(`LV ${String(st.lv).padStart(2, '0')} · 再 <b>${lvNeed(st.lv) - st.xp} XP</b> 升級 · 研習券 ${st.vouchers} 張`, 2400);
});

// ---------------------------------------------------------------- the two frames
// ?face=0: the counter without the guest at its window (proto/matcha/guestface.js). A new frame, not a new src:
// re-pointing the half-loaded one left the counter's module never running
if (q.get('face') === '0') {
  const f = $('#matcha').cloneNode(); f.src = 'proto/matcha/index.html?embed=1&face=0';
  $('#matcha').replaceWith(f);
}
const shopF = $('#shop'), makeF = $('#matcha');
const ready = { shop: false, matcha: false };
const toShop = (m) => shopF.contentWindow?.postMessage(m, '*');
const toMake = (m) => makeF.contentWindow?.postMessage(m, '*');
addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'ready') { ready[m.who] = true; tapReady(); if (m.who === 'shop') syncShop(); }
  else if (m.type === 'served') served(m);
  else if (m.type === 'guest') { const it = queue.find((x) => x.no === m.no); if (it && !it.by) begin(it); }   // tapped in the shop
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
  toShop({ cmd: 'decor', own: st.decor });
  toShop({ cmd: 'awake', n: st.regs.length });
  const c = st.regs.includes('c'), atCounter = queue.some((x) => x.by === 'R-01');
  toShop({ cmd: 'cast', show: { sit: c && !atCounter, counter: c && atCounter } });
  syncGuests();
}
// the queue as people at the window: the shop walks them in and out (proto/shop guests) and their tags carry what the
// ticket stickers did: how long they have waited, the regular making theirs, and which one the cup will make next
const WAIT_FULL = 90;   // s to a full wait bar (no penalty: it only shows who has waited longest)
function syncGuests() {
  const b = best();
  toShop({ cmd: 'guests', list: queue.map((x) => {
    const reg = x.by && FEELERS.find((f) => f.code === x.by);
    return { no: x.no, type: x.type, next: x === b, wait: Math.min(1, Math.max(0, (clock - x.t) / WAIT_FULL)),
      by: reg ? { code: reg.code, img: `${CUT}${reg.img}_head.png`, prog: x.prog || 0 } : null };
  }) });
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
  $('#tap').classList.add('off'); toShop({ cmd: 'open' }); plog.ev('open', { served: st.served, regs: st.regs.length });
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
  queue.push(it); save(); render(); ping(type === 'std' ? 520 : 1560, 0.1, 0.07); plog.ev('arrive', { no, type });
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
      st.won += pay; st.served++; st.sinceInsp++; sold(it.order.kind, null, true); track('earn', pay); gain(XP.reg);
      plog.ev('regDone', { no: it.no, by: it.by });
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
      const it = mine[0]; it.by = code; it.prog = 0; it.dur = rand(38, 50); plog.ev('take', { no: it.no, by: code });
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
  const b = best();
  // 2026-12-09: no ticket stickers. Each order is a person in line at the window (their tag: number, wait, the regular
  // making it) and the cup at the bottom right shows the one it will make next (#cupinfo).
  // the cup and its line: which order it makes next, and how many are waiting
  syncCup(); cupInfo(b); syncGuests();
  const mb = $('#makebtn');
  mb.classList.toggle('idle', !b); mb.classList.toggle('pulse', !!b && b.type === 'feel'); mb.classList.toggle('hot', !!b && b.type === 'std');
  // header
  $('#tag').textContent = `抹茶巷 5-07 · AWAKE ${st.regs.length}`;
  $('#money').innerHTML = `<small>WON</small>${won(st.won)}`;
  renderMe();
  const pips = Math.ceil(st.sus / 20);
  $('#sus span').innerHTML = '<i class="on"></i>'.repeat(pips) + '<i></i>'.repeat(5 - pips);
  $('#sus').classList.toggle('hot', pips >= 4);
  if (render.regs !== st.regs.length) { render.regs = st.regs.length; nav.paint(); }
  if (!$('#menuv').hidden) renderMenu();
  $('#fixbtn').classList.toggle('can', FIX.some(([id, , , p]) => !st.decor.includes(id) && st.won >= p));
  // regulars
  $('#regs').innerHTML = st.regs.map((id) => {
    const f = FEELERS.find((x) => x.id === id), busy = queue.find((x) => x.by === f.code);
    return `<div class="reg" style="--g:var(--${f.col})"><img src="${CUT}${f.img}_head.png" alt=""><div>${f.code} ${f.name}<small>${busy ? `在做 #${String(busy.no).padStart(2, '0')}` : `會做${DRINK[f.truth.kind]} · 待命`}</small></div></div>`;
  }).join('');
}
// ---------------------------------------------------------------- 菜單: the real menu page
// Each drink: price, mastery (from cups sold, yours and the regulars'), its real steps at the counter (proto/matcha
// STEPS_N / STEPS_B), the best hand-made grade, and which regulars know it. The best seller wears the 招牌 tag.
// The third drink waits on the expedition (LIVE_OPS_PLAN stage 1: three drinks); Order's STD-07 is never on the menu.
const MENU = [
  { kind: 'matcha', img: 'cup_matcha', tint: 'matcha', steps: '冰·糖·奶·篩·刷·分·封' },
  { kind: 'berry', img: 'cup_straw', tint: 'cherry', steps: '莓·糖·搗·冰·奶·封' },
];
const MASTER = [0, 3, 8, 16, 30];   // cups for 熟練 1..5
function mastery(n) {
  let lv = 0; while (lv < MASTER.length - 1 && n >= MASTER[lv + 1]) lv++;
  const max = lv === MASTER.length - 1;
  return { lv: lv + 1, max, p: max ? 1 : (n - MASTER[lv]) / (MASTER[lv + 1] - MASTER[lv]), need: max ? 0 : MASTER[lv + 1] - n };
}
function renderMenu() {
  const top = MENU.map((d) => st.sold[d.kind] || 0), sig = Math.max(...top) > 0 ? MENU[top.indexOf(Math.max(...top))].kind : null;
  const total = MENU.reduce((a, d) => a + (st.sold[d.kind] || 0), 0);
  const tot = `<small>賣出</small>${total} 杯`;
  if ($('#mn-tot').innerHTML !== tot) $('#mn-tot').innerHTML = tot;
  const regs3 = Math.min(3, st.regs.length);
  const html = MENU.map((d) => {
    const n = st.sold[d.kind] || 0, m = mastery(n), by = st.byRegs[d.kind] || 0;
    const who = st.regs.map((id) => FEELERS.find((f) => f.id === id)).filter((f) => f.truth.kind === d.kind);
    return `<div class="card"><div class="bgc" style="background:var(--tint-${d.tint})"></div>
      <img class="ph sticker" src="${CUT}${d.img}.png" alt="">${sig === d.kind ? '<span class="sig cond">招牌 · 賣最好</span>' : ''}
      <h3>${DRINK[d.kind]}</h3><div class="pr cond">${won(PRICE[d.kind])}</div>
      <div class="lv"><span>熟練 ${m.lv}${m.max ? ' MAX' : ''}</span><span class="b" style="--p:${Math.round(m.p * 100)}%"></span><span>${m.max ? '' : `再 ${m.need} 杯`}</span></div>
      <div class="stp">${d.steps}</div>
      <div class="num"><span>賣出 <b>${n}</b> 杯${by ? ` · 常客做 ${by}` : ''}</span>${st.best[d.kind] ? `<span class="g">${st.best[d.kind]}</span>` : '<span style="color:var(--roast)">還沒親手做過</span>'}</div>
      <div class="who">${who.length ? who.map((f) => `<img src="${CUT}${f.img}_head.png" alt="">`).join('') + ' 會做' : '還沒有常客會做'}</div></div>`;
  }).join('') + `<div class="card lock"><img class="ph" src="${CUT}cup_einspanner.png" alt="">
      <h3>奶油咖啡</h3><div class="pr cond">₩ ?</div>
      <ol><li class="${regs3 >= 3 ? 'ok' : ''}"><i>${regs3 >= 3 ? '✓' : ''}</i><span>喚醒 3 位常客，開放遠征 (${regs3}/3)</span></li>
      <li><i></i><span>遠征：從地下咖啡倉帶回豆子</span></li></ol></div>
    <div class="card new"><div><b class="cond">+</b><span style="font-size:var(--fs-body)">之後的飲品<br>柚子氣泡飲……</span></div></div>`;
  const c = $('#mn-cards'); if (c._html !== html) { c.innerHTML = html; c._html = html; }
  const std = `<b>不在菜單上 · 標準飲料 STD-07</b><br>秩序的巡檢機器人點的規格飲料，照規格做、一杯 ${won(PRICE.std)}。被要求做過 ${st.sold.std || 0} 杯。`;
  if ($('#mn-std').innerHTML !== std) $('#mn-std').innerHTML = std;
  $('#menuv .grid').style.setProperty('--h', `${$('#menuv').scrollHeight}px`);
}
$('#menuv .subs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-lock]'); if (b) toast(`還沒開放 · ${b.dataset.lock}`);
});

// ---------------------------------------------------------------- the bottom nav: the shop is home; the other tabs show their kit mocks
const ALL_TABS = q.get('tabs') === 'all';
let seenRegs = st.regs.length;
const nav = makeNav({
  isOpen: (i) => ALL_TABS || i <= 1 || (i === 2 && st.regs.length > 0),
  badge: (i) => (i === 2 && st.regs.length > seenRegs ? st.regs.length - seenRegs : 0),
  onTab: (i, what) => {
    if (i < 0) { toast(`還沒開放 · ${what}`); return; }
    plog.ev('tab', { what });
    const home = i === 0;
    fx.tab(i, what);   // the snack rain: keeps what is on screen until it is covered, then swaps
    document.body.classList.toggle('tab', !home);
    const menu = what === 'menu';
    $('#menuv').hidden = !menu; $('#tabview').hidden = home || menu;
    if (menu) { renderMenu(); $('#menuv').scrollTop = 0; }
    toShop({ cmd: 'pause', on: !home });
    if (i === 2) { seenRegs = st.regs.length; nav.paint(); }
    if (!home && !menu) {
      const f = $('#tabf');
      f.onload = () => { try { f.contentDocument.head.insertAdjacentHTML('beforeend', '<style>.nav{display:none!important}</style>'); } catch { /* not loaded */ } };
      fx.tabSrc(f, `design/ui-explore/v2/kit/tabs.html?s=${what}`);
    }
    ping(home ? 520 : 760, 0.08, 0.06);
  },
});

// ---------------------------------------------------------------- renovating
function openFix() {
  if (making || !opened) return;
  const n = st.decor.length, next = FIX.find(([id]) => !st.decor.includes(id));
  $('#fx-n').textContent = `${n}/${FIX.length}`;
  $('#fx-have').textContent = won(st.won);
  $('#fx-bar').style.width = `${(n / FIX.length) * 100}%`;
  $('#fx-list').innerHTML = FIX.map(([id, nm, ln, p]) => {
    const done = st.decor.includes(id);
    return `<li class="${done ? 'done' : ''} ${next && next[0] === id ? 'next' : ''}"><span class="nm">${nm}</span><span class="ln">${ln}</span>
      <button data-id="${id}" ${done || st.won < p ? 'disabled' : ''}>${done ? '完成 ✓' : won(p)}</button></li>`;
  }).join('');
  $('#fix').hidden = false;
}
$('#fixbtn').addEventListener('click', openFix);
$('#fx-go').addEventListener('click', () => { $('#fix').hidden = true; });
$('#fx-list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]'); if (!b || b.disabled) return;
  const it = FIX.find(([id]) => id === b.dataset.id); if (!it || st.won < it[3]) return;
  st.won -= it[3]; st.decor.push(it[0]); gain(XP.fix); save();
  $('#fix').hidden = true;
  toShop({ cmd: 'decor', own: st.decor, focus: it[0] });
  bumpMoney(); ping(660, 0.18, 0.1); setTimeout(() => ping(990, 0.25, 0.1), 900);
  setTimeout(() => toast(`裝修完成：<b>${it[1]}</b>`, 2200), 950);
  render();
});
function bumpMoney() { const m = $('#money'); m.classList.add('bump'); setTimeout(() => m.classList.remove('bump'), 220); }
$('#makebtn').addEventListener('click', () => { const b = best(); if (b) begin(b); else toast('還沒有客人'); });
$('#cupinfo').addEventListener('click', () => { const b = best(); if (b) begin(b); });

// ---------------------------------------------------------------- the MAKE cup (proto/loop/cup3d.js)
// A real 3D iced cup stands where the lid was: empty with no one waiting, filled with the next drink when a guest
// comes, and tapped it dives you into that drink, which drains away off the counter. The flat lid stays as the
// fallback (no WebGL, or "reduce motion").
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const DRINK_OF = (kind) => (kind === 'std' ? 'berry' : kind || 'matcha');   // Order's STD-07 is a strawberry milk
const cupKind = (it) => (it.type === 'feel' ? 'matcha' : DRINK_OF(it.order.kind));   // a feeling order: no one knows yet
function syncCup() {
  if (!cup || making) return;
  const b = best(), want = b ? `order:${cupKind(b)}` : 'idle';
  if (want === cupWant) return;
  const was = cupWant; cupWant = want;
  if (b) cup.play('order', { kind: cupKind(b), full: was.startsWith('order') });   // another drink comes first: no re-pour
  else cup.play('idle');
}
// beside the cup: the order it makes next in one line, and how many are in line
function cupInfo(b) {
  const el = $('#cupinfo');
  el.hidden = !b;
  if (!b) return;
  const no = `#${String(b.no).padStart(2, '0')}`, wait = queue.filter((x) => !x.by).length;
  el.className = `ui ${b.type}`;
  const html = b.type === 'feel' ? `<small>${no} · 剛醒來</small><b>說不出名字</b><span>只說得出感覺 · 只有你能做</span>`
    : b.type === 'std' ? `<small>${no} · 秩序 STD-07</small><b>標準飲料</b><span>照規格</span>`
    : `<small>${no} · 熟客</small><b>${DRINK[b.order.kind]}</b><span>${optsLine(b.order)}</span>`;
  const full = `${html}${wait > 1 ? `<i class="n cond">${wait}<em>人</em></i>` : ''}`;
  if (el._html !== full) { el.innerHTML = full; el._html = full; }
}
function cupAnchor() { const r = $('#makebtn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 6 }; }
function openMakeNow() {   // the screen is all drink: put the counter underneath at once
  const m = $('#make'); m.style.transition = 'none'; m.classList.add('open'); void m.offsetWidth; m.style.transition = '';
}
if (!reduce.matches && !new URLSearchParams(location.search).has('flatcup')) {
  import('./cup3d.js').then(({ createCup }) => createCup({
    drinks: { matcha: 'proto/loop/drink_matcha.jpg', berry: 'proto/loop/drink_berry.jpg' },
    anchor: cupAnchor, onCover: openMakeNow, paused: () => document.body.classList.contains('tabv'),
  })).then((c) => {
    cup = c; document.body.classList.add('cup3'); cup.relayout();
    if (making) cup.show(false);
    syncCup();
  }).catch((e) => console.warn('3D cup off, the flat lid stays:', e));
}

// ---------------------------------------------------------------- a job: read (feeling orders) → make
let guess = null;
function begin(it) {
  if (making || !opened) return;
  plog.ev('begin', { no: it.no, type: it.type, waited: Math.round(clock - it.t) });
  if (it.type === 'feel') { openRead(it); return; }
  startMake(it, { ...it.order, no: it.no, guest: it.type === 'std' ? INSPECTOR : { who: it.g.who, tag: '熟客', line: it.g.line } });
}
// 2026-12-09: no guessing form. The player picks only which drink it is (the guest says when it isn't); how strong,
// how sweet, how cold is found at the counter, where the guest tastes as you make it (proto/matcha TASTE).
const NOT_THIS = { matcha: '嗯……好像不是這個顏色。', berry: '不是粉紅色那個啦。' };
function openRead(it) {
  const f = it.f, L = $('#read');
  L.style.setProperty('--g', `var(--${f.col})`);
  $('.fig', L).src = `${CUT}${f.img}.png`;
  $('#rd-no').textContent = `No.${String(it.no).padStart(3, '0')} · 剛醒來`;
  $('#rd-say').textContent = f.say;
  guess = { kind: null, no: [], she: f.she };
  $('.note', L).innerHTML = `<span class="tiny cond">邊做邊問</span>苦不苦、甜不甜、冰不冰，做的時候${f.she}會告訴你`;
  L.hidden = false; L.dataset.no = it.no;
  drawRows();
}
function drawRows() {
  $('#rd-rows').innerHTML = `<div class="no"><span class="tiny">${guess.she}想喝的是…… · WHICH DRINK</span><span class="tiny">MILK 鮮奶</span></div>
    <div class="row pick2"><span class="chips">${OPT.kind.map(([v, label]) => `<button class="c big ${guess.kind === v ? 'pick' : ''} ${guess.no.includes(v) ? 'no' : ''}" data-v="${v}">${label}</button>`).join('')}</span></div>`;
  $('#rd-go').classList.toggle('off', !guess.kind);
}
$('#rd-rows').addEventListener('click', (e) => {
  const c = e.target.closest('.c'); if (!c || c.classList.contains('no')) return;
  const it = queue.find((x) => x.no === +$('#read').dataset.no), v = c.dataset.v;
  if (!it) { $('#read').hidden = true; return; }   // she left the line while the card was open
  if (v === it.f.truth.kind) { guess.kind = v; ping(1900, 0.05, 0.05); $('#rd-say').textContent = '對，就是這個！'; }
  else { guess.no.push(v); ping(420, 0.12, 0.06); $('#rd-say').textContent = NOT_THIS[v]; }
  drawRows();
});
$('#rd-back').addEventListener('click', () => { $('#read').hidden = true; });
$('#rd-go').addEventListener('click', () => {
  if (!guess.kind) { toast(`先選${guess.she}想喝的是哪一杯`); return; }
  const it = queue.find((x) => x.no === +$('#read').dataset.no);
  $('#read').hidden = true;
  if (!it) return;
  const t = it.f.truth;
  const o = { kind: t.kind, sweet: t.sweet, ice: t.ice, milk: [{ i: 0, p: 1 }], feel: true };
  if (t.kind === 'berry') o.pulp = t.pulp; else o.strength = t.strength;
  it.guess = { kind: t.kind, miss: guess.no.length };
  startMake(it, { ...o, no: it.no, guest: { who: `No.${String(it.no).padStart(3, '0')}`, tag: '剛醒來', line: it.f.say.split('\n')[0], img: it.f.img } });
});
function startMake(it, order) {
  making = it; plog.ev('make', { no: it.no, type: it.type, kind: order.kind });
  const r = $('#makebtn').getBoundingClientRect();
  $('#make').style.setProperty('--ix', `${r.left + r.width * 0.45}px`); $('#make').style.setProperty('--iy', `${r.top + r.height * 0.5}px`);
  toMake({ cmd: 'make', order, sus: st.sus });
  document.body.classList.add('making');
  if (cup && !reduce.matches) {   // dive into the drink; the counter opens under it (openMakeNow), then the drink drains off
    cupWant = '';
    cup.play('go', { kind: DRINK_OF(order.kind), slow: fx.firstToday('dive') ? 1 : 0.55 })   // every drink: full dive once a day, ~0.7 s after.then(() => { if (making === it) cup.show(false); });
  } else requestAnimationFrame(() => $('#make').classList.add('open'));
  setTimeout(() => toShop({ cmd: 'pause', on: true }), 560);
  ping(1180, 0.1, 0.06);
}
function closeMake() {
  toShop({ cmd: 'pause', on: false });
  $('#make').classList.remove('open');
  setTimeout(() => { toMake({ cmd: 'pause', on: true }); document.body.classList.remove('making'); if (cup) { cup.show(true); syncCup(); } }, 560);
}

// ---------------------------------------------------------------- served: pay, or the awakening
function served(m) {
  const it = making; if (!it) return;
  plog.cup(m.log ? { ...m.log, no: it.no, type: it.type } : null); plog.ev('served', { no: it.no, type: it.type, grade: m.grade || m.verdict });
  making = null;
  if (m.sus != null) st.sus = m.sus;
  closeMake();
  st.served++;
  track('make'); gain(XP.make + (XP.grade[m.grade] || 0));
  if (m.grade === 'S' || m.grade === 'A') track('grade');
  if (it.type === 'std') {
    st.sinceInsp = 0; st.won += PRICE.std; sold('std'); track('insp'); track('earn', PRICE.std); gain(XP.std);
    toast(`巡檢 ${({ PASS: '通過', WARN: '警告', FLAG: '記一筆' })[m.verdict] || ''} <b>+${won(PRICE.std)}</b>`);
  } else if (it.type === 'named') {
    st.sinceInsp++;
    const pay = PRICE[it.order.kind] + (TIP[m.grade] || 0); st.won += pay; sold(it.order.kind, m.grade); track('earn', pay);
    toast(`#${String(it.no).padStart(2, '0')} ${m.grade} <b>+${won(pay)}</b>${TIP[m.grade] ? ' · 含小費' : ''}`);
  } else {
    st.sinceInsp++; sold(it.guess.kind, m.grade); track('feel');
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
  // the taste: how close each thing she tasted came (the counter's own items), the drink found first try or not
  const TASTED = t.kind === 'berry' ? ['果肉', '甜度', '冰塊'] : ['抹茶粉', '甜度', '冰塊'];
  const NAME = { 抹茶粉: '苦度', 果肉: '口感', 甜度: '甜度', 冰塊: '冰' };
  const its = (m.items || []).filter((x) => TASTED.includes(x.k));
  const taste = its.length ? its.reduce((a, x) => a + x.s, 0) / its.length : 0, craft = m.total ?? 0;
  const val = Math.max(0, Math.min(1, 0.6 * taste + 0.4 * craft - 0.1 * (g.miss || 0)));
  const say = (s) => (s >= 0.99 ? '剛好' : s >= 0.5 ? '差一點' : '差很多');
  $('#wk-rows').innerHTML = `<li><small>DRINK</small><span>${DRINK[t.kind]}${g.miss ? '<em>第二次才找對</em>' : ''}</span><i class="${g.miss ? 'bad' : 'ok'}">${g.miss ? '△' : '✓'}</i></li>`
    + its.map((x) => `<li><small>${NAME[x.k]}</small><span>${say(x.s)}${x.s < 0.99 ? `<em>${f.she}要的是 ${x.k === '抹茶粉' ? t.strength : x.k === '果肉' ? t.pulp : x.k === '甜度' ? t.sweet : t.ice}</em>` : ''}</span><i class="${x.s >= 0.99 ? 'ok' : 'bad'}">${x.s >= 0.99 ? '✓' : x.s >= 0.5 ? '△' : '✗'}</i></li>`).join('')
    + `<li><small>MADE</small><span>手做 ${m.grade || '—'}<em>${Math.round(craft * 100)} 分</em></span><i class="${craft >= 0.8 ? 'ok' : 'bad'}">${craft >= 0.8 ? '✓' : '△'}</i></li>`;
  const N = 20, segs = $('#wk-segs');
  segs.innerHTML = Array.from({ length: N }, (_, i) => `<i class="${i === Math.round(WAKE_AT * N) - 1 ? 'th' : ''}"></i>`).join('');
  $('#wk-msg').textContent = ''; $('#wk-go').hidden = true; $('#wk-pct').textContent = '0%';
  L.hidden = false;
  const ok = val >= WAKE_AT;
  plog.ev('wake', { no: it.no, ok, val: Math.round(val * 100) / 100 });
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
  st.regs.push(f.id); st.lastFeel = st.served; st.sus = Math.min(100, st.sus + 10); gain(XP.wake); save();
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

// what was on the player's plate every 5 s (proto/playlog/rec.js): orders only you can take now (not a regular's, not
// the one being made), whether one of them is a feeling order or the inspector, and what is on screen
plog.sampler(() => {
  const free = queue.filter((x) => !x.by && x !== making);
  const screen = making ? 'make' : ['read', 'wake', 'cut', 'card'].find((s) => !$(`#${s}`).hidden) || (document.body.classList.contains('tab') ? 'tab' : 'shop');
  return { screen, q: queue.length, free: free.length, feel: free.some((x) => x.type === 'feel'), std: free.some((x) => x.type === 'std'), regs: queue.filter((x) => x.by).length };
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
window.__loop = { st, queue, arrive, begin, served, get cup() { return cup; }, get making() { return making; }, render, FEELERS, FIX, openFix, renderMenu, openToday, GOALS, toShop, toMake };
