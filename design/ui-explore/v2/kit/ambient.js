// Colour-block motion for the UI v2 mocks (topic 4, after the user said the blocks themselves should move a little).
// On with ?amb=1. Two parts:
//  1. entry: the colour blocks arrive first (ink slab sweeps in, 5-07 slams, logo brush wipes), the content grows after them;
//  2. idle: paper-cut "boil" on the ink slab at 4 fps, hazard tape stripes crawl, halftone and 5-07 drift,
//     the MAKE lid drips a drop now and then. All slow and small, so the screen still reads as still (rule 2).
(() => {
  if (new URLSearchParams(location.search).get('amb') !== '1') return;
  const css = `
@keyframes amb-boil{0%{clip-path:polygon(0 12%,62% 0,100% 6%,96% 70%,100% 100%,30% 94%,4% 100%)}
  33%{clip-path:polygon(1% 11%,61% 1%,99% 5%,97% 69%,99% 100%,31% 95%,3% 99%)}
  66%{clip-path:polygon(0 13%,63% 0,100% 7%,95% 71%,100% 99%,29% 93%,4% 100%)}}
@keyframes amb-slab-in{0%{transform:rotate(-8deg) translateX(-110%) skewX(-14deg)}100%{transform:rotate(-8deg)}}
@keyframes amb-num-in{0%{transform:rotate(-8deg) translateY(-40px) scale(1.4);opacity:0;filter:blur(4px)}60%{transform:rotate(-8deg) scale(.96);opacity:1;filter:none}100%{transform:rotate(-8deg)}}
@keyframes amb-drift{0%{translate:0 0}100%{translate:-7px 5px}}
@keyframes amb-crawl45{to{background-position:22.63px 0}}
@keyframes amb-crawl20{to{background-position:28.28px 0}}
@keyframes amb-pan{to{background-position:14px 7px}}
@keyframes amb-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes amb-grow{from{opacity:0;translate:0 12px}to{opacity:1;translate:0 0}}
@keyframes amb-drop{0%{transform:scale(.2,.2);opacity:0}12%{opacity:1}55%{transform:scale(1,1.25) translateY(0)}100%{transform:scale(.8,1.4) translateY(46px);opacity:0}}
.amb .slab{animation:amb-slab-in .32s cubic-bezier(.16,1,.3,1) both, amb-boil .75s steps(1) .4s infinite}
.amb .supernum{animation:amb-num-in .24s cubic-bezier(.2,.9,.3,1) .12s both, amb-drift 6s ease-in-out .4s infinite alternate}
.amb .halftone{animation:amb-pan 5s linear infinite}
.amb .hazard{animation:amb-crawl20 1.6s linear infinite}
.amb .nav .tape{animation:amb-crawl45 1.3s linear infinite}
.amb .logo .brush{animation:amb-wipe .3s cubic-bezier(.16,1,.3,1) .2s both}
.amb .grow{animation:amb-grow .22s cubic-bezier(.16,1,.3,1) both}
.amb .drop{position:absolute;width:12px;height:14px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#A8BC72;border:2.5px solid #17120F;
  transform-origin:50% 0;opacity:0;animation:amb-drop 1.4s cubic-bezier(.5,0,.8,.6) infinite;z-index:2}
`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style><style id="amb-hold">.screen{visibility:hidden}</style>`);
  // start only once fonts and pictures are in, so the entry plays on the finished page
  Promise.all([document.fonts.ready, new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r)))]).then(() => {
    document.body.classList.add('amb'); document.getElementById('amb-hold').remove();
    setTimeout(() => { window.__motionDone = 'amb'; }, 6000);   // lets the recorder stop
  });
  const screen = document.querySelector('.screen:not([hidden])') || document;
  // content grows in after the blocks: queue stickers, header chips, the MAKE lid
  const kids = [...document.querySelectorAll('.screen .me, .screen .money, .screen .today, .screen .q, .screen .make, .screen .street')];
  kids.forEach((k, i) => { k.classList.add('grow'); k.style.animationDelay = `${300 + i * 45}ms`; });
  // drips under the MAKE lid (tips of the two drips in the lid's 236x178 box)
  document.querySelectorAll('.make').forEach((mk) => {
    [[159, 158, '0s', '3.4s'], [52, 168, '1.7s', '4.1s']].forEach(([x, y, delay, dur]) => {
      const d = document.createElement('i'); d.className = 'drop';
      d.style.left = `${x - 6}px`; d.style.top = `${y - 6}px`; d.style.animationDelay = delay; d.style.animationDuration = dur;
      mk.appendChild(d);
    });
  });
  void screen;
})();
