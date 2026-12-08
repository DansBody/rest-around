// Y2K text-effect tryouts for the outlined headlines and handwritten notes (?fx=chrome|jelly|echo|holo|aura|speed).
// The user said the black-outlined text didn't feel fashion enough for Y2K; each variant swaps the plain ink outline
// for one Y2K treatment. Off without ?fx, so the mocks stay as they are.
(() => {
  const fx = new URLSearchParams(location.search).get('fx');
  if (!fx) return;
  const HEAD = '#make .count b, #make .count span, #result .grade b, #awaken .big b, #away .title b';
  const NOTE = 'svg text[paint-order="stroke"]';
  const base = `
.fxp{-webkit-text-stroke:0!important}
.fx-t{position:relative;display:inline-block;-webkit-text-stroke:0!important}
#awaken .big b.fx-t,#away .title b.fx-t,#result .grade b.fx-t{display:block}
.fx-t::before{content:attr(data-t);position:absolute;inset:0;pointer-events:none}
.fx-spark{position:absolute;color:#fff;font-family:Arial,sans-serif;font-weight:400;pointer-events:none;z-index:20;
  filter:drop-shadow(0 0 4px #fff) drop-shadow(0 0 10px var(--sky));-webkit-text-stroke:0!important;line-height:1}`;
  const V = {
    // liquid chrome: banded silver, thin ink edge, white bloom; the coloured second line keeps a tint
    chrome: `
.fx-t{color:transparent!important;background:linear-gradient(180deg,#fff 0%,#eef2f6 26%,#8d9aa7 47%,#fdfeff 53%,#c2cbd3 72%,#fff 100%);
  -webkit-background-clip:text;background-clip:text;
  filter:drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink)) drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink)) drop-shadow(0 0 12px rgba(255,255,255,.85))}
.fx-t.tint-sky{background-image:linear-gradient(180deg,#fff 0%,#d8efff 26%,#3f86bd 47%,#f4fbff 53%,#8cc8ee 72%,#fff 100%)}
.fx-t.tint-matcha{background-image:linear-gradient(180deg,#fff 0%,#eef5d8 26%,#6f8640 47%,#fbfff0 53%,#a8bc72 72%,#fff 100%)}
.fx-t::before{display:none}
.fx-n{fill:url(#fxChrome);stroke:var(--ink);stroke-width:1.6px;filter:drop-shadow(0 0 6px rgba(255,255,255,.9))}`,
    // glossy jelly: colour gradient, white gel highlight on the top half, white rim, hard ink drop
    jelly: `
.fx-t{color:transparent!important;background:linear-gradient(180deg,#fff 0%,#e4ded3 100%);-webkit-background-clip:text;background-clip:text;
  filter:drop-shadow(3px 0 0 #fff) drop-shadow(-3px 0 0 #fff) drop-shadow(0 3px 0 #fff) drop-shadow(0 -3px 0 #fff) drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink)) drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink)) drop-shadow(4px 5px 0 var(--ink))}
.fx-t.tint-sky{background-image:linear-gradient(180deg,#bfe5ff 0%,#8cc8ee 45%,#3f86bd 100%)}
.fx-t.tint-matcha{background-image:linear-gradient(180deg,#d9e8a8 0%,#a8bc72 45%,#6f8640 100%)}
.fx-t::before{color:transparent;background:linear-gradient(180deg,rgba(255,255,255,.95) 0%,rgba(255,255,255,.55) 30%,rgba(255,255,255,0) 46%);
  -webkit-background-clip:text;background-clip:text}
.fx-n{fill:url(#fxJelly);stroke:#fff;stroke-width:5px;filter:drop-shadow(1px 0 0 var(--ink)) drop-shadow(-1px 0 0 var(--ink)) drop-shadow(0 1px 0 var(--ink)) drop-shadow(0 -1px 0 var(--ink)) drop-shadow(3px 3px 0 var(--ink))}`,
    // stacked echo: clean fill, thin ink line, two offset colour layers like a 2000s magazine cover
    echo: `
.fx-t{-webkit-text-stroke:2px var(--ink)!important;paint-order:stroke fill;
  text-shadow:5px 5px 0 var(--ink),7px 7px 0 var(--sky),12px 12px 0 var(--ink),14px 14px 0 var(--matcha)}
.fx-t::before{display:none}
.fx-n{stroke-width:3px;filter:drop-shadow(3px 3px 0 var(--sky)) drop-shadow(3px 3px 0 var(--matcha))}`,
    // holographic foil: pastel iridescent fill, white rim, soft cool glow
    holo: `
.fx-t{color:transparent!important;background:linear-gradient(115deg,#ffd9f2 0%,#c9f0ff 22%,#dcffd0 42%,#fff4c6 60%,#e6d6ff 78%,#c9f0ff 100%);
  background-size:140% 100%;-webkit-background-clip:text;background-clip:text;
  filter:drop-shadow(2.5px 0 0 #fff) drop-shadow(-2.5px 0 0 #fff) drop-shadow(0 2.5px 0 #fff) drop-shadow(0 -2.5px 0 #fff) drop-shadow(0 0 1px var(--ink)) drop-shadow(0 0 14px rgba(160,220,255,.9))}
.fx-t::before{color:transparent;background:linear-gradient(180deg,rgba(255,255,255,.7) 0%,rgba(255,255,255,0) 40%);-webkit-background-clip:text;background-clip:text}
.fx-n{fill:url(#fxHolo);stroke:#fff;stroke-width:4px;filter:drop-shadow(0 0 1px var(--ink)) drop-shadow(0 0 8px rgba(160,220,255,.9))}`,
    // aura: no outline at all, the letters sit in a soft blurred colour glow
    aura: `
.fx-t{color:#fff!important;text-shadow:0 0 2px #fff,0 0 14px var(--sky),0 0 30px var(--sky),0 0 56px var(--matcha)}
.fx-t.tint-sky{color:#eaf6ff!important}
.fx-t.tint-matcha{color:#f3f9e2!important;text-shadow:0 0 2px #fff,0 0 14px var(--matcha),0 0 30px var(--matcha),0 0 56px var(--sky)}
.fx-t::before{display:none}
.fx-n{fill:#fff;stroke:none;filter:drop-shadow(0 0 4px var(--sky)) drop-shadow(0 0 10px var(--sky))}`,
    // speed: italic lean with fading ghost copies trailing behind
    speed: `
.fx-t{font-style:normal;transform:skewX(-12deg);-webkit-text-stroke:2.5px var(--ink)!important;paint-order:stroke fill;
  text-shadow:-10px 0 0 rgba(140,200,238,.75),-20px 0 0 rgba(140,200,238,.45),-30px 0 0 rgba(168,188,114,.25)}
.fx-t::before{display:none}
.fx-n{stroke-width:3.5px;filter:drop-shadow(-6px 0 0 rgba(140,200,238,.7)) drop-shadow(-6px 0 0 rgba(140,200,238,.4))}`,
  };
  if (!V[fx]) return;
  document.head.insertAdjacentHTML('beforeend', `<style>${base}${V[fx]}</style>`);
  const go = () => {
    document.body.classList.add('fx-' + fx);
    document.querySelectorAll(HEAD).forEach((el) => {
      const c = getComputedStyle(el).color.replace(/\s/g, '');   // read the colour before the effect clears it
      el.classList.add('fx-t'); el.dataset.t = el.textContent; el.parentElement.classList.add('fxp');
      if (c === 'rgb(140,200,238)') el.classList.add('tint-sky');
      if (c === 'rgb(168,188,114)') el.classList.add('tint-matcha');
    });
    document.querySelectorAll(NOTE).forEach((t) => t.classList.add('fx-n'));
    // gradients the SVG notes can point at
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute"><defs>
      <linearGradient id="fxChrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#9aa6b2"/><stop offset=".55" stop-color="#fdfeff"/><stop offset="1" stop-color="#c2cbd3"/></linearGradient>
      <linearGradient id="fxJelly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9f0ff"/><stop offset=".5" stop-color="#8cc8ee"/><stop offset="1" stop-color="#3f86bd"/></linearGradient>
      <linearGradient id="fxHolo" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#ffd9f2"/><stop offset=".3" stop-color="#c9f0ff"/><stop offset=".55" stop-color="#dcffd0"/><stop offset=".8" stop-color="#fff4c6"/><stop offset="1" stop-color="#e6d6ff"/></linearGradient>
    </defs></svg>`);
    // Y2K sparkles on the shiny variants
    if (['chrome', 'jelly', 'holo', 'aura'].includes(fx)) {
      document.querySelectorAll('#awaken .big, #away .title, #result .grade').forEach((h) => {
        [[ '✦', '-6%', '-4%', 34 ], [ '✧', '88%', '38%', 22 ], [ '✦', '96%', '-10%', 16 ]].forEach(([g, l, t, s]) => {
          const e = document.createElement('i'); e.className = 'fx-spark'; e.textContent = g;
          Object.assign(e.style, { left: l, top: t, fontSize: s + 'px', fontStyle: 'normal' }); h.appendChild(e);
        });
      });
    }
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', go); else go();
})();
