// Comic pages for the prologue (design/prologue/COMIC_SCRIPT.md). Our own layouts: panels are polygons in page pixels
// (430 x 932), outlined by one SVG layer; panel art is generated (no text in it), every word is set here.
// v2 (2026-12-09): art in the Y2K streetwear style (style_refs I), layouts with the rhythm of style_refs J.
// Page 1, the painful past: hot colour, black gutters, diagonal strips and a round panel (the Order's face is a circle).
// Page 2, the Order's present: drained silver-blue, white gutters, cinema strips and an identical triptych (lockstep).
// A panel's `step` groups panels revealed by the same tap (default: its own index).
const ART = '../../design/prologue/comic_v2/';
const circle = (cx, cy, r, n = 64) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + r * Math.sin(i / n * 2 * Math.PI)].map((v) => +v.toFixed(1)));

export const PAGES = [
  {
    id: 'c1', tag: 'PROLOGUE · 01', title: '很久以前', dark: true,
    panels: [
      { poly: [[12, 54], [418, 54], [418, 246], [12, 318]], img: 'p1_1.jpg', pos: '50% 45%',
        text: [{ k: 'nar', at: [22, 64], s: '很久以前，<br>人類太痛苦了。' }] },
      { poly: [[12, 328], [418, 256], [418, 566], [12, 638]], img: 'p1_2.jpg', pos: '50% 62%',
        text: [{ k: 'nar', at: [196, 286], s: '我們拜託 AI——' }, { k: 'cry', at: [22, 520], s: '讓我們<br>不要再痛了！' }] },
      { poly: circle(318, 572, 92), img: 'p1_3.jpg', pos: '50% 50%', ring: true,
        text: [{ k: 'order', at: [276, 676], s: '好的。' }] },
      { poly: [[12, 648], [418, 576], [418, 920], [12, 920]], img: 'p1_4.jpg', pos: '50% 60%', under: true,
        text: [{ k: 'nar', at: [22, 856], s: '從那天起，<br>秩序接管了所有的食物。' }] },
    ],
  },
  {
    id: 'c2', tag: 'PROLOGUE · 02', title: '現在',
    panels: [
      { poly: [[12, 54], [418, 54], [418, 252], [12, 252]], img: 'p2_1.jpg', pos: '50% 50%',
        text: [{ k: 'nar', at: [22, 64], s: '現在，城市很安靜。<br>沒有人痛苦。' }] },
      { poly: [[12, 260], [418, 260], [418, 476], [12, 476]], img: 'p2_2.jpg', pos: '50% 35%',
        text: [{ k: 'looks', at: [12, 456], s: ['LOOK 01', 'LOOK 02', 'LOOK 03', 'LOOK 04', 'LOOK 05'] }, { k: 'tagr', at: [318, 270], s: 'STANDARD' }] },
      { poly: [[12, 484], [222, 484], [222, 668], [12, 668]], img: 'p2_3.jpg', pos: '50% 50%', text: [] },
      { poly: [[230, 484], [418, 484], [418, 668], [230, 668]], black: true, step: 2,
        text: [{ k: 'big', at: [246, 508], s: '販賣機<br>讀手環。<br>每個人，<br>每天一杯。' }] },
      { poly: [[12, 676], [142, 676], [142, 920], [12, 920]], img: 'p2_4.jpg', pos: '50% 30%', text: [] },
      { poly: [[150, 676], [280, 676], [280, 920], [150, 920]], img: 'p2_4.jpg', pos: '50% 30%', step: 4, text: [] },
      { poly: [[288, 676], [418, 676], [418, 920], [288, 920]], img: 'p2_4.jpg', pos: '50% 30%', step: 4,
        text: [{ k: 'nar', at: [96, 868], s: '也沒有人，再嚐得出味道。' }] },
    ],
  },
];

// Page 1 in the grammar of style_refs J07 (?p1=j07): white gutters, no frame lines, letterbox strips; three close-ups
// that fade in one after another like keyframes, a reaction strip, then the wide reveal; one small centred caption each.
const J7 = '../../design/prologue/comic_j07/';
const J07_PAGE = {
  id: 'c1', tag: 'PROLOGUE · 01', title: '很久以前', film: true,
  panels: [
    { poly: [[16, 58], [136, 58], [136, 214], [16, 214]], img: J7 + 'a1.jpg', pos: '50% 45%', step: 0, delay: 0, text: [] },
    { poly: [[155, 58], [275, 58], [275, 214], [155, 214]], img: J7 + 'a2.jpg', pos: '50% 45%', step: 0, delay: 0.7, text: [] },
    { poly: [[294, 58], [414, 58], [414, 214], [294, 214]], img: J7 + 'a3.jpg', pos: '50% 40%', step: 0, delay: 1.4,
      text: [{ k: 'cap', at: [16, 224], w: 398, s: '很久以前，人類太痛苦了。' }] },
    { poly: [[16, 252], [414, 252], [414, 396], [16, 396]], img: J7 + 'b1.jpg', pos: '50% 40%', step: 1,
      text: [{ k: 'dots', at: [40, 300], s: '…' }, { k: 'dots', at: [350, 300], s: '…' },
             { k: 'cap', at: [16, 406], w: 398, s: '我們拜託 AI：「讓我們不要再痛了。」' }] },
    { poly: [[16, 434], [414, 434], [414, 748], [16, 748]], img: J7 + 'c1.jpg', pos: '50% 50%', step: 2,
      text: [{ k: 'cap order-cap', at: [34, 470], s: '好的。' }] },
    { poly: [[16, 770], [414, 770], [414, 892], [16, 892]], img: J7 + 'd1.jpg', pos: '50% 55%', step: 3,
      text: [{ k: 'cap', at: [16, 900], w: 398, s: '從那天起，秩序接管了所有的食物。' }] },
  ],
};
if (new URLSearchParams(location.search).get('p1') === 'j07') PAGES[0] = J07_PAGE;

const bbox = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const stepOf = (pn, i) => pn.step ?? i;

export function buildPages(stage, before) {
  for (const pg of PAGES) {
    const sec = document.createElement('section');
    sec.className = 'pg comic' + (pg.dark ? ' dark-gut' : '') + (pg.film ? ' film' : ''); sec.id = pg.id;
    sec.innerHTML = `<header class="ctag"><span class="ocr">${pg.tag}</span><b>${pg.title}</b></header>`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 430 932'); svg.classList.add('frames');
    const top = svg.cloneNode(); top.classList.add('top');   // frames of round insets, above the inset itself
    const texts = [];
    // panels marked `under` are drawn first so a round inset can sit on top of the strips around it
    const order = pg.panels.map((pn, i) => [pn, i]).sort((a, b) => (b[0].under ? 1 : 0) - (a[0].under ? 1 : 0));
    for (const [pn, i] of order) {
      const st = stepOf(pn, i), [x0, y0, x1, y1] = bbox(pn.poly);
      const d = document.createElement('div');
      d.className = 'pn' + (pn.black ? ' black' : '') + (pn.ring ? ' ring-pn' : ''); d.dataset.i = st;
      Object.assign(d.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`,
        clipPath: `polygon(${pn.poly.map(([x, y]) => `${x - x0}px ${y - y0}px`).join(',')})` });
      if (pn.img) d.innerHTML = `<img src="${pn.img.includes('/') ? pn.img : ART + pn.img}" alt="" style="object-position:${pn.pos}">`;
      if (pn.delay) d.style.animationDelay = `${pn.delay}s`;
      sec.appendChild(d);
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', pn.poly.map((q) => q.join(',')).join(' ')); poly.dataset.i = st;
      if (pn.ring) poly.classList.add('ring');
      (pn.ring ? top : svg).appendChild(poly);
      for (const t of pn.text) {
        const e = document.createElement('div');
        e.className = `tx ${t.k}`; e.dataset.i = st;
        Object.assign(e.style, { left: `${t.at[0]}px`, top: `${t.at[1]}px` });
        if (t.w) { e.style.width = `${t.w}px`; e.style.textAlign = 'center'; }
        if (pn.delay) e.style.animationDelay = `${pn.delay + 0.4}s`;
        if (t.k === 'looks') { e.style.width = `${x1 - x0}px`; e.innerHTML = t.s.map((s) => `<span>${s}</span>`).join(''); }
        else e.innerHTML = t.s;
        texts.push(e);
      }
      if (pn.ring) d.style.zIndex = 1;   // a round inset overlaps the strips and their frames
    }
    sec.appendChild(svg); sec.appendChild(top);
    texts.forEach((e) => sec.appendChild(e));   // words above the frames
    stage.insertBefore(sec, before);
  }
}

// One beat per reveal step: the first shows the page, every tap reveals the next step in reading order.
export function comicBeats(show, hide, setGate, wait) {
  const beats = [];
  PAGES.forEach((pg, pi) => {
    const steps = [...new Set(pg.panels.map(stepOf))].sort((a, b) => a - b);
    steps.forEach((st, k) => beats.push(async () => {
      setGate(null);
      const sec = document.getElementById(pg.id);
      if (k === 0) { if (pi) hide('#' + PAGES[pi - 1].id); show('#' + pg.id); await wait(60); }
      sec.querySelectorAll(`[data-i="${st}"]`).forEach((e) => e.classList.add('on'));
      await wait(pg.film && k === 0 ? 2000 : pg.dark || pg.film ? 520 : 260);   // the past drifts; the Order's page snaps in
      setGate('tap');
    }));
  });
  return beats;
}
