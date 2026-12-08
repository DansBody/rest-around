// Bottom-nav variants for the UI v2 mocks: add ?nav=A|B|C|D to shop.html (or any mock with a .nav and #t-nav-icons).
// A cup sleeve band · B die-cut stickers on a torn strip · C gel blob that rises out of the bar · D tilted slab with numbered segments.
(() => {
  const v = new URLSearchParams(location.search).get('nav');
  if (!v) return;
  const L = [['店面', 'SHOP'], ['菜單', 'MENU'], ['常客', 'REGULARS'], ['遠征', 'EXPEDITION'], ['朋友', 'FRIENDS']];
  const icons = [...document.getElementById('t-nav-icons').content.querySelectorAll('svg')].map((s) => s.outerHTML);
  const css = `
.nav.vx{height:140px;z-index:14}
.nav.vx svg.i{width:26px;height:26px;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;display:block}
.nav.vx .bdg{position:absolute;right:4px;top:-8px;z-index:3;background:var(--coral);color:var(--ink);font-family:Bahn;font-weight:700;font-size:var(--fs-body,14px);min-width:22px;height:22px;border-radius:11px;border:var(--line-s) solid var(--ink);display:grid;place-items:center;padding:0 5px}
.nav.vx .tmr{position:absolute;left:50%;top:-20px;z-index:3;transform:translateX(-50%) rotate(4deg);background:var(--foam);color:var(--ink);font-family:Bahn;font-weight:700;font-size:var(--fs-caption,12px);padding:2px 7px;border:var(--line-s) solid var(--ink);white-space:nowrap}
.nav.vx .q{font-family:Bahn;font-weight:700;font-size:var(--fs-head,28px)}

/* A: cup sleeve band, the current tab is a POS sticker that pops out of it */
.vA .band{position:absolute;left:-14px;right:-14px;bottom:18px;height:68px;transform:rotate(-2deg);display:flex;align-items:center;padding:0 26px;
  background:var(--kraft);background-image:repeating-linear-gradient(90deg,rgba(0,0,0,.07) 0 2px,transparent 2px 5px);border-top:var(--line) solid var(--ink);border-bottom:var(--line) solid var(--ink)}
.vA .band::before,.vA .band::after{content:"";position:absolute;left:0;right:0;border-top:var(--line-s) dashed rgba(23,18,15,.35)}
.vA .band::before{top:6px} .vA .band::after{bottom:6px}
.vA .s{flex:1;height:100%;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.vA .s svg.i{stroke:var(--ink)}
.vA .s .n{font-family:Bahn;font-weight:700;font-size:var(--fs-micro,10px);letter-spacing:.12em;color:rgba(23,18,15,.55)}
.vA .s.lock{color:rgba(23,18,15,.35)}
.vA .s.on{flex:1.5}
.vA .pos{position:absolute;bottom:12px;left:50%;transform:translateX(-50%) rotate(5deg);width:96px;background:var(--white);border:var(--line-s) solid var(--ink);padding:9px 6px 6px;text-align:center;box-shadow:var(--sh-s);z-index:2}
.vA .pos svg.i{margin:0 auto;stroke:var(--ink)}
.vA .pos b{display:block;font-family:var(--zh);font-size:var(--fs-label,16px);margin-top:3px}
.vA .pos .t{font-family:Bahn;font-weight:700;font-size:var(--fs-micro,10px);letter-spacing:.12em;color:var(--roast)}
.vA .pos i{display:block;height:8px;margin-top:4px;background:repeating-linear-gradient(90deg,var(--ink) 0 1px,transparent 1px 3px,var(--ink) 3px 5px,transparent 5px 6px)}
.vA .pos::before{content:"";position:absolute;left:-6px;top:-8px;width:40px;height:14px;background:rgba(168,188,114,.85);transform:rotate(-14deg)}

/* B: die-cut stickers of different shapes on a torn black strip */
.vB .strip{position:absolute;left:0;right:0;bottom:0;height:80px;background:var(--ink);
  clip-path:polygon(0 18%,6% 8%,12% 20%,19% 6%,26% 16%,33% 4%,40% 18%,48% 8%,55% 20%,62% 6%,70% 16%,78% 4%,85% 18%,92% 8%,100% 16%,100% 100%,0 100%)}
.vB .row{position:absolute;left:12px;right:12px;bottom:14px;display:flex;justify-content:space-between;align-items:flex-end}
.vB .k{width:76px;display:flex;flex-direction:column;align-items:center;position:relative}
.vB .wrap{filter:var(--edge) drop-shadow(1px 3px 2px rgba(0,0,0,.4))}
.vB .sh{width:54px;height:54px;background:var(--foam);display:grid;place-items:center}
.vB .sh svg.i{stroke:var(--ink)}
.vB .k:nth-child(1) .sh{clip-path:polygon(50% 0,100% 40%,100% 100%,0 100%,0 40%);padding-top:10px}
.vB .k:nth-child(2) .sh{width:48px;clip-path:polygon(0 0,100% 0,100% 88%,88% 100%,75% 88%,62% 100%,50% 88%,38% 100%,25% 88%,12% 100%,0 88%)}
.vB .k:nth-child(3) .sh{border-radius:50%}
.vB .k:nth-child(4) .sh{clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%)}
.vB .k:nth-child(5) .sh{border-radius:50% 50% 50% 10%}
.vB .k.on .wrap{transform:translateY(-16px) rotate(-8deg)}
.vB .k.on .sh{width:72px;height:72px;background:var(--matcha)}
.vB .k.on .sh svg.i{width:32px;height:32px}
.vB .k.on .lab{position:absolute;bottom:-12px;font-family:var(--zh);font-weight:700;font-size:var(--fs-caption,12px);color:var(--foam);white-space:nowrap}
.vB .k.lock .sh{background:var(--ink-2);color:var(--foam)}

/* C: one black bar; the current tab rises out of it as a gel blob (BE YOU merge), milk drips on the edge */
.vC svg.bar{position:absolute;left:0;bottom:0;width:430px;height:130px}
.vC .s{position:absolute;bottom:12px;width:70px;margin-left:-35px;display:flex;flex-direction:column;align-items:center}
.vC .s svg.i{stroke:var(--foam)}
.vC .s.lock{color:var(--roast-d)}
.vC .s.on{bottom:57px}
.vC .s.on .dot{width:62px;height:62px;border-radius:50%;background:var(--matcha);display:grid;place-items:center;border:var(--line) solid var(--ink)}
.vC .s.on .dot svg.i{stroke:var(--ink);width:30px;height:30px}
.vC .lab{position:absolute;bottom:-40px;font-family:var(--zh);font-weight:700;font-size:var(--fs-caption,12px);color:var(--matcha);white-space:nowrap}

/* D: tilted slab, numbered skewed segments; the current one widens with its English word (ZZZ energy) */
.vD .tape{position:absolute;left:-10px;right:-10px;bottom:90px;height:9px;transform:rotate(-2deg);background:repeating-linear-gradient(-45deg,var(--ink) 0 8px,var(--matcha) 8px 16px)}
.vD .sl{position:absolute;left:-8px;right:-8px;bottom:12px;height:76px;background:var(--ink);transform:rotate(-2deg);display:flex;align-items:stretch;padding:8px 16px;gap:5px}
.vD .g{flex:1;transform:skewX(-12deg);border:var(--line-s) solid var(--ink-2);display:grid;place-items:center;position:relative}
.vD .g > div{transform:skewX(12deg);display:flex;flex-direction:column;align-items:center;gap:3px}
.vD .g svg.i{stroke:var(--foam)}
.vD .g .n{font-family:Bahn;font-weight:700;font-size:var(--fs-micro,10px);letter-spacing:.12em;color:var(--roast)}
.vD .g.lock{color:var(--roast-d);border-style:dashed}
.vD .g.on{flex:2.7;background:var(--matcha);border-color:var(--matcha);transform:skewX(-12deg) translateY(-12px);box-shadow:var(--sh)}
.vD .g.on > div{flex-direction:row;gap:8px}
.vD .g.on svg.i{stroke:var(--ink)}
.vD .g.on .w{font-family:Bahn;font-stretch:62%;font-weight:700;font-variation-settings:"wdth" 62,"wght" 700;font-size:var(--fs-head,28px);line-height:.8;color:var(--ink)}
.vD .g.on .z{display:block;font-family:var(--zh);font-weight:700;font-size:var(--fs-caption,12px);color:var(--ink);margin-top:2px}
`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
  const ic = (i) => icons[i].replace('<svg', '<svg class="i"');
  document.querySelectorAll('.screen .nav').forEach((nav) => {
    const locked = nav.querySelectorAll('.tab.lock').length;
    const open = 5 - locked, hasBadge = !!nav.querySelector('.badge'), hasTimer = !!nav.querySelector('.timer');
    const extra = (i) => (i === 2 && hasBadge ? '<span class="bdg">1</span>' : '') + (i === 3 && hasTimer ? '<span class="tmr">1:20</span>' : '');
    const lock = (i) => i >= open;
    let h = '';
    if (v === 'A') {
      h = '<div class="band">' + L.map((l, i) => i === 0
        ? `<div class="s on"><div class="pos"><span class="t">No.01 · ${l[1]}</span>${ic(i)}<b>${l[0]}</b><i></i></div></div>`
        : lock(i) ? `<div class="s lock"><span class="q">?</span></div>`
        : `<div class="s">${ic(i)}<span class="n">0${i + 1}</span>${extra(i)}</div>`).join('') + '</div>';
    } else if (v === 'B') {
      h = '<div class="strip"></div><div class="row">' + L.map((l, i) => `<div class="k${i === 0 ? ' on' : ''}${lock(i) ? ' lock' : ''}"><div class="wrap"><div class="sh">${lock(i) ? '<span class="q">?</span>' : ic(i)}</div></div>${i === 0 ? `<span class="lab">${l[0]}</span>` : ''}${extra(i)}</div>`).join('') + '</div>';
    } else if (v === 'C') {
      const cx = 43, x = (i) => 43 + i * 86;
      h = `<svg class="bar" viewBox="0 0 430 130">
        <path d="M0 80H${cx + 46}C${cx + 34} 80 ${cx + 32} 72 ${cx + 30} 62A36 36 0 1 0 ${cx - 30} 62C${cx - 32} 72 ${cx - 34} 80 ${cx - 46} 80H0z" fill="var(--ink)"/>
        <path d="M0 80H430V130H0z" fill="var(--ink)"/>
        <path d="M118 80h60c-6 0-8 4-8 9v8c0 5-3 7-6 7s-6-2-6-7v-4c0-4-2-6-6-6h-34z" fill="var(--foam)" opacity=".92"/>
        <path d="M262 80h70c-7 0-9 5-9 11v14c0 5-3 8-7 8s-7-3-7-8v-9c0-5-3-7-7-7h-40z" fill="var(--foam)" opacity=".92"/>
        <path d="M380 80h40c-5 0-7 3-7 7v4c0 4-2 6-5 6s-5-2-5-6v-1c0-4-2-6-5-6h-18z" fill="var(--foam)" opacity=".92"/>
      </svg>` + L.map((l, i) => i === 0
        ? `<div class="s on" style="left:${x(i)}px"><div class="dot">${ic(i)}</div><span class="lab">${l[0]}</span></div>`
        : `<div class="s${lock(i) ? ' lock' : ''}" style="left:${x(i)}px">${lock(i) ? '<span class="q">?</span>' : ic(i)}${extra(i)}</div>`).join('');
    } else if (v === 'D') {
      h = '<div class="tape"></div><div class="sl">' + L.map((l, i) => i === 0
        ? `<div class="g on"><div>${ic(i)}<span><span class="w">${l[1]}</span><span class="z">${l[0]}</span></span></div></div>`
        : lock(i) ? `<div class="g lock"><div><span class="q">?</span></div></div>`
        : `<div class="g"><div>${ic(i)}<span class="n">0${i + 1}</span></div>${extra(i)}</div>`).join('') + '</div>';
    }
    nav.className = `nav vx v${v}`;
    nav.innerHTML = h;
  });
})();
