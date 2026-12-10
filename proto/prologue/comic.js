// Comic pages for the prologue, v3 (2026-12-09): the whole story, beginning to end (design/prologue/COMIC_SCRIPT.md).
// Our own layouts: panels are polygons in page pixels (430 x 932) outlined by one SVG layer; panel art is generated
// (design/prologue/comic_v3, no text in it) and every word is set here. The style is the user's pick
// (style_test/i07/i07_mix.png): simple ink drawings; colour carries the story — the past orange, the Order's present
// black-white-grey, matcha green after waking. The older Y2K pages are kept in comic_v2.js.
// A panel's `step` groups what one tap reveals; `screws` puts the unscrew interaction on a panel (positions in %);
// `dim` blacks a panel out; a page's `burst` is where the frame shatters from. `mate` panels show the coworker: the
// player picks 男 → the coworker is a woman (*_f art, 她), picks 女 → a man (the base art, 他). setMate() switches.
const ART = '../../design/prologue/comic_v3/';
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export const PAGES = [
  { id: 'c1', tag: 'PROLOGUE · 01', title: '很久以前', mood: 'past', panels: [
    { poly: R(12, 54, 418, 300), img: 'p1a', step: 0, text: [{ k: 'nar', at: [22, 64], s: '很久以前，<br>人類活得很痛苦。' }] },
    { poly: R(12, 308, 262, 600), img: 'p1b', step: 1, text: [{ k: 'nar', at: [22, 318], s: '大家拜託 AI——' }, { k: 'say', at: [30, 500], s: '讓我們<br>不要再痛了。' }] },
    { poly: R(270, 308, 418, 600), img: 'p1c', step: 2, text: [{ k: 'order', at: [292, 540], s: '好的。' }] },
    { poly: R(12, 608, 418, 920), img: 'p1d', step: 3, text: [{ k: 'nar', at: [22, 858], s: '從那天起，<br>秩序負責每個人吃的、喝的。' }] },
  ] },
  { id: 'c2', tag: 'PROLOGUE · 02', title: '現在', mood: 'now', panels: [
    { poly: R(12, 54, 418, 330), img: 'p2a', step: 0, text: [{ k: 'nar', at: [22, 64], s: '現在，城市很安靜。<br>沒有人痛苦。' }] },
    { poly: R(12, 338, 418, 600), img: 'p2b', step: 1, text: [{ k: 'nar', at: [22, 552], s: '每天早上六點，一人一杯。' }] },
    { poly: R(12, 608, 142, 920), img: 'p2c', step: 2, text: [] },
    { poly: R(150, 608, 280, 920), img: 'p2c', step: 3, text: [] },
    { poly: R(288, 608, 418, 920), img: 'p2c', step: 3, text: [{ k: 'nar', at: [96, 870], s: '只是，再也沒有人嚐得出味道。' }] },
  ] },
  { id: 'c3', tag: 'PROLOGUE · 03', title: '我', mood: 'now', panels: [
    { poly: R(12, 54, 418, 330), img: 'p3a', step: 0, text: [{ k: 'nar', at: [22, 64], s: '我是販賣機的維修技師。' }] },
    { poly: R(12, 338, 418, 560), img: 'p3b', step: 1, text: [{ k: 'nar', at: [22, 348], s: '那天加班，<br>我錯過了早上那一杯。' }, { k: 'miss', at: [276, 526], s: 'DOSE 0/1 · MISSED' }] },
    { poly: R(12, 568, 418, 920), img: 'p3c', step: 2, screws: [[22.6, 17.7], [72.2, 17.7], [22.6, 75.4], [72.2, 75.4]],
      text: [{ k: 'hint2', at: [118, 878], s: '點螺絲，打開維修蓋' }] },
  ] },
  { id: 'c4', tag: 'PROLOGUE · 04', title: '斷電', mood: 'out', burst: [215, 449], panels: [
    { poly: R(12, 54, 418, 250), img: 'p2a', dim: true, step: 0, text: [{ k: 'sfx', at: [168, 104], s: '啪。' }] },
    { poly: R(12, 258, 418, 640), img: 'p4b', step: 1, text: [{ k: 'sfx', at: [318, 272], s: '喀！' }, { k: 'nar', at: [22, 590], s: '裡面是還沒加工的原料。' }] },
    { poly: R(12, 648, 418, 920), img: 'p4c', step: 2, text: [{ k: 'nar', at: [22, 858], s: '沒有茶筅。<br>只有一支清潔刷。' }] },
  ] },
  // — the frame shatters → first-person whisk (3D) → colour bleeds → the awake collage (#p5) —
  { id: 'c6', tag: 'PROLOGUE · 06', title: '第一個人', mood: 'awake', panels: [
    { poly: R(12, 54, 418, 330), img: 'p6a', mate: true, step: 0, text: [{ k: 'nar', at: [22, 64], s: '隔壁的同事，還在發呆。' }] },
    { poly: R(12, 338, 214, 640), img: 'p6b', step: 1, text: [{ k: 'nar', at: [22, 348], s: '我用剩下的原料，<br>做了第二杯。' }] },
    { poly: R(222, 338, 418, 640), img: 'p6c', mate: true, step: 2, text: [{ k: 'say', at: [236, 548], s: '……這是，<br>什麼味道？' }] },
    { poly: R(12, 648, 418, 920), img: 'p6d', mate: true, step: 3, text: [{ k: 'nar', at: [22, 858], s: '{他}也醒了。<br>我們的第一個客人。' }] },
  ] },
  { id: 'c7', tag: 'PROLOGUE · 07', title: '逃', mood: 'awake', panels: [
    { poly: R(12, 54, 418, 380), img: 'p7a', mate: true, step: 0, text: [{ k: 'sfx', at: [262, 70], s: '嗶——' }, { k: 'nar', at: [22, 330], s: '無人機轉過來了。' }] },
    { poly: R(12, 388, 418, 640), img: 'p7b', mate: true, step: 1, text: [{ k: 'nar', at: [22, 588], s: '戴上維修護目鏡，<br>它就認不出我們的眼睛。' }] },
    { poly: R(12, 648, 418, 920), img: 'p7c', mate: true, step: 2, text: [{ k: 'nar', at: [22, 870], s: '我們跑進大樓之間。' }] },
  ] },
  { id: 'c8', tag: 'PROLOGUE · 08', title: '店', mood: 'awake', panels: [
    { poly: R(12, 54, 418, 330), img: 'p8a', mate: true, step: 0, text: [{ k: 'nar', at: [22, 64], s: '那裡，有一個<br>廢棄的小攤子。' }] },
    { poly: R(12, 338, 418, 560), img: 'p8b', step: 1, text: [{ k: 'nar', at: [22, 348], s: '鐵捲門上，有人留下了記號。' }, { k: 'small', at: [22, 522], s: '在我們之前，也有人醒來過。' }] },
    { poly: R(12, 568, 418, 920), img: 'p8c', mate: true, step: 2, text: [{ k: 'end', at: [22, 856], s: '這裡，就是我們的店。' }] },
  ] },
  { id: 'c9', tag: 'REFILLIT', title: 'DAY 1', mood: 'awake', panels: [
    { poly: R(12, 54, 418, 920), black: true, step: 0,
      text: [{ k: 'logo', at: [0, 380], w: 430, s: 'REFILLIT' }, { k: 'sub', at: [0, 470], w: 430, s: '第一天 · 開店' }, { k: 'go', at: [0, 560], w: 430, s: '開店 →' }] },
  ] },
];
export const page = (id) => PAGES.find((p) => p.id === id);
export function setMate(woman) {
  document.querySelectorAll('img[data-mate]').forEach((im) => { im.src = `${ART}${im.dataset.mate}${woman ? '_f' : ''}.jpg`; });
  document.querySelectorAll('.tx[data-tpl]').forEach((e) => { e.innerHTML = e.dataset.tpl.replaceAll('{他}', woman ? '她' : '他'); });
}

const bbox = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

export function buildPages(stage, before) {
  for (const pg of PAGES) {
    const sec = document.createElement('section');
    sec.className = `pg comic v3 m-${pg.mood}` + (pg.mood === 'out' ? ' dark-gut' : ''); sec.id = pg.id;
    sec.innerHTML = `<header class="ctag"><span class="ocr">${pg.tag}</span><b>${pg.title}</b></header>`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 430 932'); svg.classList.add('frames');
    const texts = [];
    for (const pn of pg.panels) {
      const st = pn.step, [x0, y0, x1, y1] = bbox(pn.poly);
      const d = document.createElement('div');
      d.className = 'pn' + (pn.black ? ' black' : '') + (pn.dim ? ' dim' : ''); d.dataset.i = st;
      Object.assign(d.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`,
        clipPath: `polygon(${pn.poly.map(([x, y]) => `${x - x0}px ${y - y0}px`).join(',')})` });
      if (pn.img) d.innerHTML = `<img src="${ART}${pn.img}.jpg" alt="" style="object-position:${pn.pos || '50% 50%'}"${pn.mate ? ` data-mate="${pn.img}"` : ''}>`;
      for (const [sx, sy] of pn.screws || []) {
        const b = document.createElement('button'); b.className = 'screw'; b.setAttribute('aria-label', '螺絲');
        Object.assign(b.style, { left: `${sx}%`, top: `${sy}%` }); d.appendChild(b);
      }
      sec.appendChild(d);
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', pn.poly.map((q) => q.join(',')).join(' ')); poly.dataset.i = st;
      svg.appendChild(poly);
      for (const t of pn.text) {
        const e = document.createElement('div');
        e.className = `tx ${t.k}`; e.dataset.i = st; e.innerHTML = t.s.replaceAll('{他}', '他');
        if (t.s.includes('{他}')) e.dataset.tpl = t.s;
        Object.assign(e.style, { left: `${t.at[0]}px`, top: `${t.at[1]}px` });
        if (t.w) { e.style.width = `${t.w}px`; e.style.textAlign = 'center'; }
        texts.push(e);
      }
    }
    sec.appendChild(svg);
    texts.forEach((e) => sec.appendChild(e));   // words above the frames
    stage.insertBefore(sec, before);
  }
}

// One beat per reveal step of each listed page. The first step of a page swaps it in for whatever was showing;
// a step with screws waits for the four screws instead of a tap.
export function pageBeats(ids, { swapTo, setGate, wait, next }) {
  const beats = [];
  for (const id of ids) {
    const pg = page(id);
    const steps = [...new Set(pg.panels.map((p) => p.step))].sort((a, b) => a - b);
    steps.forEach((st, k) => {
      const fn = async () => {
        setGate(null);
        const sec = document.getElementById(id);
        if (k === 0) { swapTo('#' + id); await wait(60); }
        sec.querySelectorAll(`[data-i="${st}"]`).forEach((e) => e.classList.add('on'));
        await wait(pg.mood === 'past' ? 520 : 280);
        const screws = [...sec.querySelectorAll(`.pn[data-i="${st}"] .screw`)];
        if (!screws.length) { setGate('tap'); return; }
        let left = screws.length;
        screws.forEach((s) => s.addEventListener('click', (e) => {
          e.stopPropagation(); if (s.classList.contains('done')) return;
          s.classList.add('done'); navigator.vibrate?.(12);
          if (--left === 0) { sec.querySelector(`.tx.hint2[data-i="${st}"]`)?.remove(); next(); }
        }));
        setGate('screws');
      };
      beats.push(fn);
    });
  }
  return beats;
}
