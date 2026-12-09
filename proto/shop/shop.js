// 飲料店 · 店面盆景 v3 (2026-12-08). The B shop type of design/shop/concept_v1_sheet.jpg built in 3D: a small
// ground-floor drink shop cut away on its +x side and over the right of its roof, so the bar, the fridge, the back
// counter, the menu light box and the seats show from the game camera. Spec: design/core/SHOP_DIORAMA_SPEC.md.
// Same tools as the street trial: every part a box (or a small primitive) merged into ONE vertex-material mesh
// (src/vbuild.js), drawn by the toon pipeline (src/vtoon.js) in its pixel mode by default. The shop's own signs are
// drawn on a canvas atlas here (invented text only). The shutter is the one separate mesh, so it can roll up.
// Around the shop: an Order building with its standard-drink vending machine and three identical planters, the
// backdrop block, the road with a zebra, a pole and a cold LED lamp. Outside the awake field the world is grey.
// URL: ?r=toon|pixel  ?t=day|dusk|night (default: the local hour)  ?v=full|counter|seats|vend|roof  ?a=0|3|10  ?beat=0
import * as THREE from 'three';
import { VB, S, VB_U, roundBox } from '../../src/vbuild.js';
import { vbToonMaterial, charToonMaterial, ToonPipeline, TU, AU, setLightPools } from '../../src/vtoon.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from '../../vendor/three/addons/utils/SkeletonUtils.js';

const q = new URLSearchParams(location.search);
// ?embed=1: inside proto/loop. No button bar or HUD, no patrol of its own, the cast hidden until the loop shows them;
// the parent drives it with postMessage {cmd: open | awake n | cast {sit, counter} | view v | patrol | pause on}
const EMBED = q.has('embed');
if (EMBED) document.body.classList.add('embed');
await Promise.race([document.fonts.load('900 40px "Refillit Grotesk"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});

// ---------------------------------------------------------------------------------------------- palette & helpers
const C = {
  espresso: '#2A211B', oat: '#ECE7DE', foam: '#FAF8F3', roast: '#8C847A', matcha: '#A8BC72', matchaDk: '#7E9450',
  wood: '#B08D62', woodDk: '#6B4E36', plank: '#C9A57A', steel: '#4A4F55', steelL: '#A9AEB2', dark: '#2C2F33',
  // the Order's city: cool, clean, aligned
  white: '#DCDDD8', grey: '#C3C5C2', conc: '#B4B6B3', slate: '#55626F', walk: '#C8C9C5', curb: '#9A9C99',
  asphalt: '#5A5D62', paint: '#EDEDE8', soil: '#7B7268', gravel: '#97948C', plinth: '#26292C',
  red: '#D9483B', coral: '#FF6B4A', berry: '#E86A7E', leaf: '#5E8C3A', leafB: '#79A64A', terracotta: '#C6764A', bulb: '#FFE2A8',
};
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
const M = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------------------------- the shop's atlas
const A = {};
const FONT = '"Refillit Grotesk", "Bahnschrift", "Arial Narrow", sans-serif';
const CJK = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
const KR = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
function shopAtlas() {
  const W = 1024, H = 1024, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const cell = (name, px, py, pw, ph, draw) => {
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); draw(px, py, pw, ph); x.restore();
    A[name] = [px / W, 1 - (py + ph) / H, (px + pw) / W, 1 - py / H];
  };
  const R = (px, py, w, h, col, r = 0) => { x.fillStyle = col; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
  const T = (s, cx, cy, size, col, w = 800, font = CJK, align = 'center', stretch) => {
    x.font = `${w} ${size}px ${font}`; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, cx, cy);
  };
  const O = (cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
  // a takeaway cup with two layers (the menu's icons)
  const cup = (cx, y0, h, low, high, lid = '#E9F1F2') => {
    const w0 = h * 0.62, w1 = h * 0.46, y1 = y0 + h;
    const at = (t) => [cx - (w0 + (w1 - w0) * t) / 2, cx + (w0 + (w1 - w0) * t) / 2, y0 + h * t];
    const band = (t0, t1, col) => {
      const [a0, b0, yy0] = at(t0), [a1, b1, yy1] = at(t1);
      x.fillStyle = col; x.beginPath(); x.moveTo(a0, yy0); x.lineTo(b0, yy0); x.lineTo(b1, yy1); x.lineTo(a1, yy1); x.closePath(); x.fill();
    };
    band(0.08, 0.5, high); band(0.5, 1, low);
    x.fillStyle = lid; x.beginPath(); x.ellipse(cx, y0 + h * 0.06, w0 * 0.55, h * 0.09, 0, Math.PI, 0); x.fill();
    R(cx - w0 * 0.56, y0 + h * 0.04, w0 * 1.12, h * 0.06, lid, 3);
    x.strokeStyle = '#2C2F33'; x.lineWidth = 2;
    const [a0, b0] = at(0.08), [a1, b1] = at(1);
    x.beginPath(); x.moveTo(a0, y0 + h * 0.08); x.lineTo(a1, y1); x.lineTo(b1, y1); x.lineTo(b0, y0 + h * 0.08); x.stroke();
    R(cx + w0 * 0.1, y0 - h * 0.22, h * 0.06, h * 0.3, '#5E7330', 2);   // straw
  };

  // the fascia over the shutter: REFILLIT, its Korean name, what it is
  cell('fascia', 0, 0, 512, 64, (px, py) => {
    R(px, py, 512, 64, '#1E1814'); R(px + 3, py + 3, 506, 58, '#2A211B', 29);
    O(px + 34, py + 32, 17, C.matcha); R(px + 26, py + 24, 16, 14, '#2A211B', 3);
    T('REFILLIT', px + 64, py + 33, 40, C.oat, 900, FONT, 'left');
    T('리필잇', px + 470, py + 22, 22, C.matcha, 800, KR, 'right');
    T('手作飲料 · HAND MADE', px + 470, py + 46, 13, '#B9AE9C', 700, CJK, 'right');
  });
  // the menu light box on the back wall: three drinks, two names each, a price in won
  cell('menu', 0, 64, 512, 192, (px, py) => {
    R(px, py, 512, 192, '#FAF8F3');
    R(px, py, 512, 30, '#2A211B'); T('MENU · 메뉴 · 菜單', px + 256, py + 16, 16, C.oat, 800, FONT);
    [['抹茶拿鐵', '말차 라떼', '₩4.8', '#F4EFE2', '#8FAE4E'], ['草莓牛奶', '딸기 라떼', '₩5.2', '#F7E3E6', C.berry], ['奶油咖啡', '아인슈페너', '₩5.5', '#5A3B28', '#F4EAD6']]
      .forEach(([zh, kr, p, low, high], i) => {
        const cx = px + 86 + i * 170;
        cup(cx, py + 50, 70, low, high);
        T(zh, cx, py + 140, 20, '#2C2F33', 900);
        T(kr, cx, py + 162, 12, '#8C847A', 700, KR);
        T(p, cx, py + 180, 13, '#5E7330', 900, FONT);
      });
    x.fillStyle = '#E3DED3'; x.fillRect(px + 170, py + 44, 2, 140); x.fillRect(px + 340, py + 44, 2, 140);
  });
  // chalk A-frame, in disguise: what the Order may read (repairs, standard drinks); a leaf for the awake
  cell('chalk', 512, 0, 128, 192, (px, py) => {
    R(px, py, 128, 192, '#B08D62'); R(px + 7, py + 7, 114, 178, '#2F3A33', 3);
    T('SECTOR 07', px + 64, py + 24, 13, '#C9D3DC', 900, FONT); T('販賣機維修', px + 64, py + 48, 18, '#FAFAF5', 900);
    T('VENDING REPAIR', px + 64, py + 68, 10, '#C9D3DC', 800, FONT);
    x.strokeStyle = '#FAFAF5'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 22, py + 80); x.lineTo(px + 106, py + 80); x.stroke();
    T('標準飲品', px + 64, py + 102, 16, '#FAFAF5', 800); T('補給 ✓', px + 64, py + 124, 14, '#FAFAF5', 800);
    T('營業 09–21', px + 64, py + 150, 13, '#F2C230', 800);
    x.fillStyle = '#C9DD8E'; x.beginPath(); x.ellipse(px + 104, py + 172, 7, 4, -0.6, 0, Math.PI * 2); x.fill();   // the leaf: only awake eyes look twice
  });
  // the Order's licence on the pier: why the shop may stand here at all
  cell('licence', 0, 512, 96, 128, (px, py) => {
    R(px, py, 96, 128, '#55626F', 6); R(px + 5, py + 5, 86, 118, '#3E4A56', 4);
    x.strokeStyle = '#C9D3DC'; x.lineWidth = 3; x.beginPath(); x.arc(px + 48, py + 34, 16, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#C9D3DC'; x.fillRect(px + 40, py + 32, 16, 4);
    T('核可', px + 48, py + 68, 16, '#E9ECEE', 900); T('SECTOR 07', px + 48, py + 88, 11, '#C9D3DC', 900, FONT);
    T('維修 #0712', px + 48, py + 106, 11, '#9FB2C2', 800);
  });
  // the Order's standard-drink machine: a CRT face, rows of the same grey cup, the dose times
  cell('vend', 640, 0, 128, 256, (px, py) => {
    R(px, py, 128, 256, '#55626F');
    R(px + 8, py + 8, 112, 50, '#1E2A33', 6);
    O(px + 46, py + 30, 5, '#9FD0DA'); O(px + 82, py + 30, 5, '#9FD0DA'); R(px + 50, py + 44, 28, 3, '#9FD0DA', 1);   // the calm face
    x.fillStyle = 'rgba(159,208,218,.12)'; for (let y = py + 10; y < py + 56; y += 4) x.fillRect(px + 10, y, 108, 1);
    T('標準配給 · STANDARD', px + 64, py + 70, 10, '#C9D3DC', 800);
    R(px + 8, py + 80, 112, 112, '#C9D3DC', 3);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const cx = px + 22 + c * 28, cy = py + 88 + r * 35;
      x.fillStyle = '#9AA3AC'; x.beginPath(); x.moveTo(cx - 8, cy); x.lineTo(cx + 8, cy); x.lineTo(cx + 6, cy + 24); x.lineTo(cx - 6, cy + 24); x.closePath(); x.fill();
      R(cx - 9, cy - 3, 18, 4, '#7E8892', 1);
    }
    R(px + 8, py + 198, 112, 18, '#2E3740', 3); T('DOSE 07 · 12 · 19', px + 64, py + 207, 11, '#9FD0DA', 800, FONT);
    R(px + 92, py + 222, 18, 24, '#8E99A3', 2); R(px + 14, py + 226, 66, 20, '#1E2A33', 4);
  });
  // Order's poster: stay calm
  cell('calm', 768, 0, 96, 128, (px, py) => {
    R(px, py, 96, 128, '#6F8193');
    O(px + 48, py + 44, 26, '#C9D3DC'); O(px + 48, py + 44, 17, '#6F8193'); O(px + 48, py + 44, 8, '#C9D3DC');
    T('保持平靜', px + 48, py + 88, 17, '#F1F4F6', 900); T('STAY CALM', px + 48, py + 106, 10, '#C9D3DC', 800, FONT);
    R(px, py + 116, 96, 12, '#3E4A56'); T('ORDER', px + 48, py + 122, 8, '#C9D3DC', 900, FONT);
  });
  // the mark someone left on the shop before you (sprayed; clear between the strokes)
  cell('mark', 864, 0, 128, 128, (px, py) => {
    x.strokeStyle = '#B7C98A'; x.fillStyle = '#B7C98A'; x.lineCap = 'round'; x.lineWidth = 9;
    x.beginPath(); x.arc(px + 60, py + 58, 38, 0.3, Math.PI * 2 - 0.2); x.stroke();
    x.beginPath(); x.moveTo(px + 60, py + 82); x.quadraticCurveTo(px + 34, py + 56, px + 60, py + 30); x.quadraticCurveTo(px + 86, py + 56, px + 60, py + 82); x.fill();
    x.lineWidth = 5; x.beginPath(); x.moveTo(px + 96, py + 64); x.lineTo(px + 97, py + 104); x.stroke();   // a drip
    for (const dx of [18, 28, 38]) { x.beginPath(); x.moveTo(px + dx, py + 108); x.lineTo(px + dx + 2, py + 124); x.stroke(); }
  });
  // the queue board with the POS cup stickers stuck on it
  cell('queue', 768, 128, 96, 160, (px, py) => {
    R(px, py, 96, 160, '#ECE7DE'); R(px, py, 96, 30, '#2A211B');
    T('排隊 · 줄', px + 48, py + 16, 14, '#ECE7DE', 900);
    [[8, 40, -0.1], [50, 46, 0.08], [10, 84, 0.06], [52, 92, -0.07], [28, 124, 0.03]].forEach(([a, b, r], i) => {
      x.save(); x.translate(px + a + 18, py + b + 13); x.rotate(r);
      R(-18, -13, 36, 26, '#FFFFFF', 2); x.fillStyle = '#9A9C99'; for (let l = -7; l < 9; l += 5) x.fillRect(-13, l, i % 2 ? 18 : 24, 2);
      R(7, -10, 8, 8, i < 2 ? '#A8BC72' : '#E3DED3', 2);
      x.restore();
    });
  });
  // the fridge's glass: three milks (fresh, low fat, oat), as the matcha prototype pours them
  cell('fridge', 512, 192, 128, 192, (px, py) => {
    R(px, py, 128, 192, '#D9DCDD'); R(px + 8, py + 8, 112, 176, '#EAF1F1', 3);
    [['鮮奶', '#FFFFFF', '#3B6FD9'], ['低脂', '#FFFFFF', '#9FD3E6'], ['燕麥', '#E9D9B5', '#8A5A3C']].forEach(([name, body, cap], r) => {
      const y = py + 14 + r * 56;
      for (let c = 0; c < 5; c++) { const bx = px + 16 + c * 20; R(bx, y + 6, 14, 34, body, 3); R(bx + 3, y, 8, 7, cap, 1); x.fillStyle = '#C9CED2'; x.fillRect(bx, y + 20, 14, 1.5); }
      R(px + 8, y + 42, 112, 10, '#BFC6C8'); T(name, px + 64, y + 47, 9, '#2C2F33', 900);
    });
    R(px + 112, py + 70, 5, 50, '#9AA3AC', 2);
  });
  // the Order block's sector band
  cell('sector', 0, 256, 512, 64, (px, py) => {
    R(px, py, 512, 64, '#3E4A56');
    T('SECTOR 07', px + 24, py + 33, 26, '#C9D3DC', 900, FONT, 'left');
    T('第七配給區 · 請依時領取', px + 488, py + 33, 20, '#9FB2C2', 800, CJK, 'right');
  });
  cell('open', 864, 128, 128, 64, (px, py) => {
    R(px, py, 128, 64, '#1E1814', 8);
    T('영업중', px + 64, py + 22, 18, '#C9DD8E', 900, KR); T('OPEN', px + 64, py + 46, 17, '#FAF8F3', 900, FONT);
  });
  // a tag on the empty greenhouse: strawberries, some day
  cell('berry', 864, 192, 96, 96, (px, py) => {
    R(px, py, 96, 96, '#C9A06A', 6);
    x.fillStyle = C.berry; x.beginPath(); x.moveTo(px + 30, py + 30); x.quadraticCurveTo(px + 48, py + 22, px + 66, py + 30); x.quadraticCurveTo(px + 66, py + 62, px + 48, py + 74); x.quadraticCurveTo(px + 30, py + 62, px + 30, py + 30); x.fill();
    x.fillStyle = '#5E8C3A'; x.fillRect(px + 38, py + 22, 20, 8);
    T('?', px + 78, py + 70, 26, '#2C2F33', 900, FONT);
  });
  // the POS cup sticker (on the counter's printer)
  cell('sticker', 0, 320, 128, 48, (px, py) => {
    R(px, py, 128, 48, '#FFFFFF');
    T('#023 抹茶 L', px + 6, py + 14, 13, '#2C2F33', 900, CJK, 'left'); T('半糖 · 少冰 · 燕麥', px + 6, py + 33, 11, '#5A5D62', 700, CJK, 'left');
    x.fillStyle = '#2C2F33'; for (let i = 0; i < 18; i++) x.fillRect(px + 92 + i * 1.8, py + 8, i % 3 ? 1 : 1.6, 32);
  });
  // a whisk stroke (chasen bristles dragged once) with the shop's daily line
  cell('swash', 0, 400, 512, 96, (px, py) => {
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    x.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const o = (rnd() - 0.5) * 56, w = 2 + rnd() * 5, s0 = 14 + rnd() * 30, s1 = 470 + rnd() * 34;
      x.strokeStyle = rnd() < 0.82 ? C.matcha : '#8FAE4E'; x.lineWidth = w; x.beginPath();
      x.moveTo(px + s0, py + 50 + o * 0.9); x.bezierCurveTo(px + 170, py + 38 + o, px + 330, py + 60 + o, px + s1, py + 44 + o * 0.7); x.stroke();
    }
    x.fillStyle = C.matcha; x.beginPath(); x.ellipse(px + 250, py + 49, 215, 26, -0.03, 0, Math.PI * 2); x.fill();
    T('오늘도 한 잔', px + 150, py + 49, 27, '#1E1814', 900, KR);
    T('今天也來一杯', px + 352, py + 49, 25, '#1E1814', 900, CJK);
  });
  // the Order's paper notice beside its vending machine
  cell('notice', 96, 512, 96, 128, (px, py) => {
    R(px, py, 96, 128, '#F2F3F1'); R(px, py, 96, 22, '#3E4A56');
    T('校準通知', px + 48, py + 12, 13, '#E9ECEE', 900);
    T('CALIBRATION', px + 48, py + 36, 10, '#3E4A56', 900, FONT);
    x.fillStyle = '#9FA8B0'; for (let i = 0; i < 6; i++) x.fillRect(px + 10, py + 50 + i * 9, i % 3 === 2 ? 50 : 76, 3);
    x.strokeStyle = '#3E4A56'; x.lineWidth = 2; x.beginPath(); x.arc(px + 72, py + 108, 11, 0, Math.PI * 2); x.stroke();
    T('S07', px + 26, py + 110, 11, '#3E4A56', 900, FONT);
  });
  // stickers the regulars slapped on the shop's pier (cut out: clear around them)
  cell('stickers', 192, 512, 128, 128, (px, py) => {
    x.fillStyle = '#FAF8F3'; x.beginPath(); x.arc(px + 30, py + 30, 24, 0, Math.PI * 2); x.fill();
    x.fillStyle = C.matcha; x.beginPath(); x.ellipse(px + 30, py + 30, 15, 9, -0.7, 0, Math.PI * 2); x.fill();
    R(px + 62, py + 10, 60, 30, '#E86A7E', 6); T('단골', px + 92, py + 26, 17, '#FAF8F3', 900, KR);
    x.save(); x.translate(px + 40, py + 92); x.rotate(-0.15); R(-34, -18, 68, 36, '#F2C230', 4); T('REFILL', 0, 1, 15, '#2C2F33', 900, FONT); x.restore();
    x.fillStyle = '#FAF8F3'; x.beginPath(); x.moveTo(px + 92, py + 60); x.lineTo(px + 120, py + 76); x.lineTo(px + 110, py + 118); x.lineTo(px + 80, py + 112); x.closePath(); x.fill();
    T('☺', px + 101, py + 92, 24, '#5E7330', 900, FONT);
  });
  // recipe cards taped up in the kitchen, in a hurried hand
  cell('notes', 320, 512, 192, 96, (px, py) => {
    const card = (cx, cy, rot, bg, lines) => {
      x.save(); x.translate(px + cx, py + cy); x.rotate(rot); R(-28, -38, 56, 76, bg, 2);
      R(-10, -42, 20, 9, 'rgba(240,230,200,0.95)');
      lines.forEach(([t, c, sz], i) => T(t, 0, -18 + i * 17, sz, c, 800, CJK));
      x.restore();
    };
    card(32, 48, -0.06, '#FAF6EA', [['抹茶', '#5E7330', 13], ['7g·70°', '#2C2F33', 11], ['M字刷', '#2C2F33', 11]]);
    card(94, 46, 0.05, '#F7E3E6', [['草莓', '#B5475A', 13], ['等遠征', '#2C2F33', 11], ['?', '#2C2F33', 14]]);
    card(158, 50, -0.03, '#FFF4C9', [['燕麥奶', '#7A4A2A', 12], ['最難倒', '#2C2F33', 11], ['慢!', '#C8423A', 13]]);
  });
  // the regulars' wall: snapshots of drinks and of each other, crooked
  cell('photos', 512, 512, 192, 128, (px, py) => {
    const pol = (cx, cy, rot, a, b) => {
      x.save(); x.translate(px + cx, py + cy); x.rotate(rot); R(-24, -28, 48, 56, '#FBFAF6', 2);
      R(-19, -23, 38, 36, a); O(0, -2, 11, b); R(-5, 4, 10, 9, b);
      x.restore();
    };
    pol(28, 32, -0.12, '#C9D7A0', '#5E7330'); pol(80, 30, 0.08, '#F7E3E6', '#E86A7E'); pol(132, 34, -0.05, '#F1E3CC', '#7A4A2A');
    pol(166, 92, 0.1, '#D7E3EE', '#5A7FA8'); pol(54, 94, 0.06, '#FFE9B8', '#C98A4A'); pol(110, 96, -0.09, '#E8DFF0', '#8A6BB8');
  });
  // the Order's manhole: its ring, its sector
  cell('manhole', 704, 512, 128, 128, (px, py) => {
    O(px + 64, py + 64, 60, '#4A4C4F'); x.strokeStyle = '#6A6D70'; x.lineWidth = 4;
    for (const r of [52, 34]) { x.beginPath(); x.arc(px + 64, py + 64, r, 0, Math.PI * 2); x.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(px + 64 + Math.cos(a) * 36, py + 64 + Math.sin(a) * 36); x.lineTo(px + 64 + Math.cos(a) * 50, py + 64 + Math.sin(a) * 50); x.stroke(); }
    T('S07', px + 64, py + 64, 22, '#7C8084', 900, FONT);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------------------------------------- the model
const W = 6.5, FH = 3.5;
const SX0 = -1.7, SX1 = 5.0, SZ0 = -4.2, SZ1 = 1.2;   // the shop's footprint
const RX = 1.2, MY = 5.0, PZ = -1.3;   // the roof is kept over x < RX; past it the shop is open to the sky (the cutaway)
const OPEN0 = -1.2, OPEN1 = 2.6;
const OX1_ = SX0;   // the Order block's east face (its station portal)   // the shutter opening in the street wall

function buildShop() {
  const v = new VB();
  const box = (x0, x1, y0, y1, z0, z1, c, t = 0, o = {}) => v.bx(x0, x1, y0, y1, z0, z1, { c, t, ...o });
  const geo = (g, c, m, o = {}) => v.add(g, { c, ...o }, m);
  const paint = (name, w, h, m, g = 0) => v.paint(w, h, m, { uv: A[name], g });
  const rod = (a, b, r, c, seg = 5) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    v.add(g, { c, t: S.STEEL }, new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), _s));
  };
  const RB = (w, h, d, r, s = 2) => roundBox(w, h, d, r, s).g;
  // the Order is built from sharp boxes: right angles, aligned, repeated
  const sbox = (x0, x1, y0, y1, z0, z1, c, t = 0, o = {}) => box(x0, x1, y0, y1, z0, z1, c, t, { r: 0, ...o });
  // the shop is drawn in curves: a flat outline (xy) pushed out along +z by depth, placed by m
  const ext = (shape, depth, c, m, o = {}, bev = 0) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, curveSegments: o.seg ?? 8, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: o.bs ?? 1 });
    geo(g, c, m, o);
  };
  const FLAT = (x, y, z, ry = 0) => M(x, y, z, ry, -Math.PI / 2);   // an outline lying flat: shape x -> x, shape y -> -z, depth -> up
  // a rounded rectangle; r is one radius or [bottom-left, bottom-right, top-right, top-left]
  const rr = (x0, y0, x1, y1, r, s = new THREE.Shape()) => {
    const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
    s.moveTo(x0 + a, y0); s.lineTo(x1 - b, y0); if (b) s.absarc(x1 - b, y0 + b, b, -Math.PI / 2, 0);
    s.lineTo(x1, y1 - c); if (c) s.absarc(x1 - c, y1 - c, c, 0, Math.PI / 2);
    s.lineTo(x0 + d, y1); if (d) s.absarc(x0 + d, y1 - d, d, Math.PI / 2, Math.PI);
    s.lineTo(x0, y0 + a); if (a) s.absarc(x0 + a, y0 + a, a, Math.PI, Math.PI * 1.5);
    return s;
  };
  const stadium = (w, d) => rr(-w / 2, -d / 2, w / 2, d / 2, d / 2 - 0.001);
  // a hand-made blob: a smooth closed curve through n jittered points (foam, a spill, a rug)
  const blob = (rx, ry, n = 9, seed = 1, k = 0.16) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, j = 1 + k * Math.sin(seed * 12.9898 + i * 78.233) * Math.cos(seed * 3.1 + i * 1.7);
      pts.push(new THREE.Vector2(Math.cos(a) * rx * j, Math.sin(a) * ry * j));
    }
    if (n < 7) return new THREE.Shape(pts);   // a chip: just the jittered polygon
    const cv = new THREE.SplineCurve([...pts, pts[0], pts[1]]), sp = cv.getSpacedPoints(n * 3).slice(0, n * 3);
    return new THREE.Shape(sp);
  };
  // milk running off an edge: a band from x0 to x1 (top at y), drips [x, length, width] hanging below
  const drips = (x0, x1, y, band, list) => {
    const s = new THREE.Shape(), b = y - band, f = 0.035;
    s.moveTo(x0, y); s.lineTo(x1, y); s.lineTo(x1, b);
    for (const [xc, L, w] of [...list].sort((p, q) => q[0] - p[0])) {
      const h = w / 2;
      s.lineTo(xc + h + f, b); s.quadraticCurveTo(xc + h, b, xc + h, b - f);
      s.lineTo(xc + h, b - L + h); s.absarc(xc, b - L + h, h, 0, Math.PI, true);
      s.lineTo(xc - h, b - f); s.quadraticCurveTo(xc - h, b, xc - h - f, b);
    }
    s.lineTo(x0, b); s.lineTo(x0, y);
    return s;
  };
  const steel = { c: C.steel, t: S.STEEL };
  const leafBall = (x, y, z, r, k = 3, seed = 0) => {
    for (let i = 0; i < k; i++) {
      const g = new THREE.IcosahedronGeometry(r * (1 - i * 0.12), 0); g.scale(1, 0.85, 1); g.rotateY(i * 1.7 + seed);
      geo(g, (i + seed) % 2 ? C.leaf : C.leafB, M(x + Math.cos(i * 2.1 + seed) * r * 0.45, y + i * r * 0.5, z + Math.sin(i * 2.1 + seed) * r * 0.45), { t: S.LEAF });
    }
  };
  const pot = (x, z, r, h, c = C.terracotta, k = 3, seed = 0, y0 = 0) => { v.cyl(x, y0, y0 + h, z, r, { c, t: S.CONC }, 10); leafBall(x, y0 + h + r * 0.9, z, r * 1.25, k, seed); };
  const string = (a, b, sag, step = 0.42) => {   // bulbs on a sagging wire
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const cvv = new THREE.QuadraticBezierCurve3(a, mid, b);
    v.add(new THREE.TubeGeometry(cvv, 14, 0.014, 3, false), { c: C.dark });
    const L = cvv.getLength();
    for (let s = step / 2; s < L; s += step) { const p = cvv.getPointAt(s / L); v.add(new THREE.SphereGeometry(0.06, 6, 4), { c: C.bulb, g: 1.6 }, M(p.x, p.y - 0.06, p.z)); }
  };
  const cable = (a, b, sag) => { const mid = a.clone().lerp(b, 0.5); mid.y -= sag; v.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 16, 0.02, 3, false), { c: C.dark }); };
  // a takeaway cup: two layers, a domed lid, a straw (r: radius at the rim)
  const drink = (x, y, z, r, low, high, glow = 0) => {
    const h = r * 2.6, rb = r * 0.74;
    v.add(new THREE.CylinderGeometry(r * 0.87, rb, h * 0.55, 10), { c: low, g: glow }, M(x, y + h * 0.275, z));
    v.add(new THREE.CylinderGeometry(r, r * 0.87, h * 0.45, 10), { c: high, g: glow }, M(x, y + h * 0.775, z));
    const lid = new THREE.SphereGeometry(r * 1.02, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2); lid.scale(1, 0.45, 1);
    v.add(lid, { c: '#EEF4F4' }, M(x, y + h, z));
    v.add(new THREE.CylinderGeometry(r * 0.09, r * 0.09, h * 0.7, 5), { c: '#5E7330' }, M(x + r * 0.25, y + h + h * 0.22, z, 0, 0, -0.15));
  };

  // ---- plinth: cut-away layers, a dark frame, a thin matcha line (as the street trial)
  const Z0 = -W, Z1 = W;
  sbox(-W, W, -0.55, -0.25, Z0, Z1, C.grey, S.CONC);
  sbox(-W, W, -1.3, -0.55, Z0, Z1, C.gravel, S.CONC);
  sbox(-W, W, -1.9, -1.3, Z0, Z1, C.soil, S.CONC);
  sbox(-W - 0.12, W + 0.12, -2.6, -1.9, Z0 - 0.12, Z1 + 0.12, C.plinth);
  sbox(-W - 0.125, W + 0.125, -2.0, -1.94, Z0 - 0.125, Z1 + 0.125, C.matcha);
  for (const [z, r] of [[-3.5, 0.26], [0.5, 0.18], [4.5, 0.3]]) {   // the Order's tidy pipes in the section
    const g = new THREE.CylinderGeometry(r, r, 0.04, 16); g.rotateZ(Math.PI / 2); g.translate(W + 0.02, -0.95, z); v.add(g, { c: C.dark });
  }

  // ---- ground: the lots, the sidewalk with its tactile strip and kerb, the road with a zebra
  const zW0 = SZ1, zW1 = 3.6;
  sbox(-W, W, -0.25, 0, Z0, zW0, C.conc, S.CONC);
  sbox(-W, W, -0.25, 0, zW0, zW1, C.walk, S.PAVE, { a: 0.6, b: 0.6 });
  sbox(-W, W, 0, 0.015, zW1 - 1.05, zW1 - 0.8, '#E8C23A', S.PAVE, { a: 0.3, b: 0.25 });
  sbox(-W, W, -0.25, 0.01, zW1 - 0.16, zW1, C.curb, S.CONC);
  sbox(-W, W, -0.25, -0.2, zW1, Z1, C.asphalt, S.ASPHALT);
  for (let x = 2.4; x < W - 0.3; x += 0.78) sbox(x, x + 0.42, -0.2, -0.19, zW1 + 0.25, Z1 - 0.25, C.paint);
  sbox(-W, 1.8, -0.2, -0.19, zW1 + 1.4, zW1 + 1.52, C.paint);   // the stop line runs up to the crossing
  v.cyl(-2.6, -0.2, -0.185, zW1 + 1.6, 0.4, { c: '#4a4c4f', t: S.STEEL }, 16);
  paint('manhole', 0.8, 0.8, M(-2.6, -0.184, zW1 + 1.6, 0, -Math.PI / 2));
  for (const x of [-5.4, 0.6]) sbox(x, x + 0.55, -0.2, -0.185, zW1 + 0.05, zW1 + 0.3, '#2a2c2f');   // drain grates

  // ---- the Order block (left): three storeys of clean panels, a lit glass entrance, the sector band
  const OX0 = -W + 0.2, OX1 = SX0, OZ0 = -W + 0.2, OZ1 = 0.9, OT = 2 * FH + 0.4;
  sbox(OX0, OX1, 0, OT, OZ0, OZ1, C.white, S.PANEL, { a: 1.5, b: 1.75 });
  sbox(OX0 - 0.05, OX1 + 0.02, OT, OT + 0.3, OZ0 - 0.05, OZ1 + 0.05, C.conc, S.CONC);
  sbox(OX0 + 0.6, OX0 + 2.0, 0.02, 2.7, OZ1 - 0.25, OZ1 + 0.01, '#CFE3F0', 0, { g: 0.55 });   // the entrance: a cold even light
  for (const x of [OX0 + 0.95, OX0 + 1.65]) sbox(x - 0.03, x + 0.03, 0.02, 2.7, OZ1, OZ1 + 0.03, C.steelL, S.STEEL);
  sbox(OX0 + 0.45, OX0 + 2.15, 2.7, 2.85, OZ1, OZ1 + 0.4, C.slate);   // its canopy
  for (let f = 1; f < 2; f++) {
    for (let k = 0; k < 2; k++) sbox(OX0 + 0.5 + k * 2.2, OX0 + 2.2 + k * 2.2, f * FH + 0.8, f * FH + 2.4, OZ1 - 0.2, OZ1 + 0.02, '#fff', S.WIN, { a: 0.85, b: 0 });
    sbox(OX1 - 0.02, OX1 + 0.02, f * FH + 0.8, f * FH + 2.4, -3.2, -1.0, '#fff', S.WIN, { a: 1.1, b: 0 });   // its side, over the shop's roof
  }
  sbox(OX0 + 0.2, OX1 - 0.2, FH - 0.05, FH + 0.5, OZ1 + 0.01, OZ1 + 0.05, '#3E4A56');
  paint('sector', 4.0, 0.5, M((OX0 + OX1) / 2, FH + 0.22, OZ1 + 0.055), 0.35);
  sbox(-4.1, -3.3, 2.1, 2.16, OZ1, OZ1 + 0.24, C.steelL, S.STEEL);   // the emitter under the hologram poster
  sbox(-4.08, -3.32, 2.16, 2.17, OZ1 + 0.18, OZ1 + 0.22, '#8FE3F0', 0, { g: 1.6 });
  // a camera on the corner, watching the shop
  sbox(OX1 - 0.35, OX1 - 0.05, 3.0, 3.06, OZ1, OZ1 + 0.3, C.steelL, S.STEEL);
  geo(RB(0.16, 0.14, 0.36, 0.04), '#E9ECEE', M(OX1 - 0.12, 2.9, OZ1 + 0.4, 0.55, 0.25));
  sbox(OX1 - 0.11, OX1 - 0.07, 2.86, 2.9, OZ1 + 0.6, OZ1 + 0.63, '#E8473C', 0, { g: 1.2 });
  // the standard-drink vending machine, slate blue, out on the walk
  const vx = -2.85, vz0 = OZ1, vz1 = OZ1 + 0.78;
  sbox(vx - 0.5, vx + 0.5, 0, 1.9, vz0, vz1, C.slate);
  sbox(vx - 0.54, vx + 0.54, 1.9, 2.0, vz0 - 0.02, vz1 + 0.04, '#3E4A56');
  paint('vend', 0.9, 1.8, M(vx, 0.96, vz1 + 0.005), 0.75);
  sbox(vx + 0.55, vx + 0.7, 1.0, 1.25, vz1 - 0.35, vz1 - 0.15, '#3E4A56');   // the wrist reader
  paint('notice', 0.36, 0.48, M(-2.03, 1.45, OZ1 + 0.005));
  sbox(vx + 0.7, vx + 0.71, 1.07, 1.18, vz1 - 0.31, vz1 - 0.19, '#8FE3F0', 0, { g: 1.6 });
  // three identical planters, equally spaced, perfectly aligned
  for (const x of [-5.7, -4.85, -4.0]) {
    sbox(x - 0.3, x + 0.3, 0, 0.5, 1.45, 1.95, '#D3D5D2', S.CONC);
    sbox(x - 0.25, x + 0.25, 0.5, 1.0, 1.45, 1.95, '#7F9A6E', S.LEAF);   // shrubs clipped into cubes
  }

  // ---- the backdrop block behind the shop
  const BX0 = SX0, BX1 = W - 0.2, BZ0 = -W + 0.2, BZ1 = SZ0 - 0.05, BT = 4.3;
  sbox(BX0, BX1, 0, BT, BZ0, BZ1, C.grey, S.PANEL, { a: 1.6, b: 1.6 });
  sbox(BX0 - 0.03, BX1 + 0.05, BT, BT + 0.25, BZ0 - 0.05, BZ1 + 0.05, C.conc, S.CONC);
  sbox(BX1 - 0.02, BX1 + 0.04, 1.0, BT - 0.6, BZ0 + 0.4, BZ1 - 0.4, C.steelL, S.LOUVRE, { a: 0.14 });
  sbox(BX1, BX1 + 0.5, 2.6, 3.15, -5.6, -4.7, '#E4E4DE', S.CONC);
  // the maglev: a white guideway along x on the backdrop's roof, running into the Order block's station
  const MZ0 = -5.75, MZ1 = -4.85;
  sbox(OX1 - 0.05, W + 0.12, MY - 0.34, MY, MZ0, MZ1, C.white, S.PANEL, { a: 2.0, b: 0 });
  for (const z of [MZ0, MZ1 - 0.07]) sbox(OX1, W + 0.12, MY, MY + 0.07, z, z + 0.07, C.steelL, S.STEEL);
  sbox(OX1, W + 0.12, MY - 0.24, MY - 0.2, MZ1, MZ1 + 0.012, '#BFE6F2', 0, { g: 1.6 });   // its cold light line
  for (const x of [1.4, 4.7]) { sbox(x - 0.18, x + 0.18, BT + 0.25, MY - 0.34, -5.48, -5.12, C.white, S.CONC); sbox(x - 0.3, x + 0.3, MY - 0.42, MY - 0.34, -5.6, -5.0, C.conc, S.CONC); }
  sbox(OX1 - 0.03, OX1 + 0.01, MY - 0.1, MY + 1.15, MZ0 - 0.2, MZ1 + 0.2, '#161B21');   // the station portal
  for (const z of [MZ0 - 0.22, MZ1 + 0.2]) sbox(OX1, OX1 + 0.04, MY - 0.1, MY + 1.15, z - 0.03, z, '#CFEFF7', 0, { g: 1.4 });
  sbox(OX1, OX1 + 0.04, MY + 1.15, MY + 1.19, MZ0 - 0.25, MZ1 + 0.2, '#CFEFF7', 0, { g: 1.4 });

  // ---- the shop's shell -----------------------------------------------------------------------------------------
  const IN0 = SX0 + 0.15, IZ0 = SZ0 + 0.18, IZ1 = SZ1 - 0.18;   // inner faces
  const oatW = { c: '#E8E0D2', t: S.PLASTER };
  box(SX0, SX1, 0, 0.12, SZ0, SZ1, C.plank, S.WOOD, { a: 0.2, b: 0 });   // the plank floor (raised one step)
  box(SX1 - 0.02, SX1 + 0.02, -0.25, 0.12, SZ0, SZ1, C.plinth);               // the cut's section line
  box(SX1 + 0.02, SX1 + 0.03, -0.05, 0.0, SZ0, SZ1, C.matcha);
  // back wall with its window (right half)
  // back wall with a round window (right half), like looking out through the bottom of a glass
  const WCX = 3.6, WCY = 1.9, WR = 0.78;
  { const bw = rr(SX0, 0.12, SX1, FH, 0); bw.holes.push(new THREE.Path().absarc(WCX, WCY, WR, 0, Math.PI * 2, true));
    ext(bw, IZ0 - SZ0, oatW.c, M(0, 0, SZ0), { t: S.PLASTER, seg: 28 });
    geo(new THREE.CircleGeometry(WR, 28), '#fff', M(WCX, WCY, SZ0 + 0.08), { t: S.WIN, a: 1, b: 1 });
    geo(new THREE.TorusGeometry(WR, 0.05, 6, 32), C.wood, M(WCX, WCY, IZ0 + 0.01));
    box(WCX - 0.02, WCX + 0.02, WCY - WR, WCY + WR, SZ0 + 0.08, SZ0 + 0.12, C.wood);
    box(WCX - WR, WCX + WR, WCY - 0.02, WCY + 0.02, SZ0 + 0.08, SZ0 + 0.12, C.wood); }
  ext(stadium(2.25, 0.3), 0.06, C.wood, FLAT(WCX, 1.0, IZ0 + 0.14), { seg: 8, t: S.WOOD });   // the sill as a plant shelf
  box(SX1 - 0.02, SX1 + 0.01, 0.12, FH, SZ0, IZ0, C.plinth);   // section cap of the back wall
  // left wall: the Order block's wall, plastered warm inside
  box(SX0, IN0, 0.12, FH, IZ0, IZ1, oatW.c, S.PLASTER);
  // the street wall: piers, the header over the shutter, and past x = 3 a low wall cut down (the second cut)
  const dark = '#5A4636';   // the street wall: a warm dark timber, not black
  {  // one outline: an arched opening (a cup lid's curve), a soft step down to the low wall, a rounded shoulder
    const AT = 2.62, AR = 0.75, st = 0.28, sh = 0.38, bv = 0.025;
    const w = new THREE.Shape();
    w.moveTo(SX0, 0); w.lineTo(OPEN0, 0); w.lineTo(OPEN0, AT - AR);
    w.absarc(OPEN0 + AR, AT - AR, AR, Math.PI, Math.PI / 2, true); w.lineTo(OPEN1 - AR, AT);
    w.absarc(OPEN1 - AR, AT - AR, AR, Math.PI / 2, 0, true); w.lineTo(OPEN1, 0);
    w.lineTo(SX1, 0); w.lineTo(SX1, 0.95); w.lineTo(3.0 + st, 0.95);
    w.absarc(3.0 + st, 0.95 + st, st, -Math.PI / 2, -Math.PI, true); w.lineTo(3.0, FH - sh);
    w.absarc(3.0 - sh, FH - sh, sh, 0, Math.PI / 2); w.lineTo(SX0, FH); w.lineTo(SX0, 0);
    ext(w, SZ1 - IZ1 - 2 * bv, dark, M(0, 0, IZ1 + bv), { t: S.CONC, seg: 10 }, bv);
  }
  box(3.0, SX1, 0.95, 1.0, IZ1 - 0.25, SZ1 + 0.06, C.wood, S.WOOD, { r: 0.025 });   // its top is a ledge: the window bar
  box(SX1 - 0.02, SX1 + 0.01, 0, 0.95, IZ1, SZ1, C.plinth);
  { const g = new THREE.CylinderGeometry(0.12, 0.12, OPEN1 - OPEN0 + 0.12, 14); g.rotateZ(Math.PI / 2);   // the shutter's drum: a roll
    geo(g, '#2A2D31', M((OPEN0 + OPEN1) / 2, 2.74, SZ1 + 0.15)); }
  for (const x of [OPEN0 - 0.07, OPEN1 + 0.07]) v.cyl(x, 2.6, 2.88, SZ1 + 0.15, 0.06, { c: '#2A2D31' }, 10);
  // milk running off the wall top, and off the window bar
  ext(drips(SX0 - 0.02, 2.7, FH + 0.01, 0.13, [[-1.52, 0.5, 0.11], [-1.3, 0.24, 0.08], [-0.55, 0.06, 0.07], [0.9, 0.05, 0.08], [2.05, 0.07, 0.07], [2.45, 0.36, 0.1]]), 0.025, C.foam, M(0, 0, SZ1 + 0.005), { seg: 6 });
  ext(drips(3.25, SX1, 0.95, 0.05, [[3.55, 0.3, 0.1], [4.2, 0.14, 0.07], [4.7, 0.42, 0.11]]), 0.02, C.foam, M(0, 0, SZ1 + 0.005), { seg: 6 });
  paint('swash', 1.62, 0.3, M(4.02, 0.42, SZ1 + 0.008));   // a whisk stroke on the low wall
  // the fascia: a stadium, like the side of a cup sleeve
  ext(stadium(3.3, 0.46), 0.06, '#1E1814', M(0.68, 3.12, SZ1 + 0.01), { seg: 10 }, 0.012);
  paint('fascia', 2.9, 0.37, M(0.68, 3.12, SZ1 + 0.085), 0.55);
  paint('mark', 0.42, 0.42, M((SX0 + OPEN0) / 2, 1.45, SZ1 + 0.005));   // the mark on the left pier
  paint('stickers', 0.36, 0.36, M((SX0 + OPEN0) / 2, 0.75, SZ1 + 0.006, 0, 0, 0.1));
  paint('open', 0.36, 0.18, M(2.8, 1.85, SZ1 + 0.005), 0.9);
  paint('licence', 0.27, 0.36, M(2.8, 1.3, SZ1 + 0.005), 0.25);
  // roof over the left part, its cut edge, a rail along the street
  box(SX0, RX, FH, FH + 0.2, SZ0, SZ1 + 0.05, C.conc, S.CONC);
  box(RX - 0.02, RX + 0.01, FH, FH + 0.2, SZ0, SZ1 + 0.05, C.plinth);
  for (let x = SX0 + 0.15; x <= RX - 0.05; x += 0.48) box(x - 0.025, x + 0.025, FH + 0.2, FH + 1.05, SZ1 - 0.06, SZ1 - 0.01, C.steel, S.STEEL);
  box(SX0 + 0.1, RX - 0.05, FH + 1.0, FH + 1.06, SZ1 - 0.08, SZ1 + 0.0, C.steel, S.STEEL);
  // open part: beams on two posts at the cut, the wall tops
  for (const z of [-2.5, -0.5]) box(RX, SX1, FH - 0.14, FH, z - 0.05, z + 0.05, C.steelL, S.STEEL);   // two thin beams, cut with the room

  // ---- inside: the walk-up counter at the opening --------------------------------------------------------------
  const CZ0 = 0.42, CZ1 = SZ1 - 0.1, CT = 1.05;
  const CCX = (OPEN0 + 0.05 + 1.45) / 2, CCZ = (CZ0 + CZ1) / 2, CD = CZ1 - CZ0;
  ext(stadium(1.45 - OPEN0 - 0.05, CD), CT - 0.12, C.wood, FLAT(CCX, 0.12, CCZ), { seg: 10, t: S.WOOD, b: 1 });   // a capsule counter
  for (let x = OPEN0 + 0.05 + CD / 2 + 0.06; x < 1.45 - CD / 2; x += 0.14) v.cyl(x, 0.2, CT - 0.08, CZ1, 0.035, { c: C.woodDk }, 6);   // reeded front
  ext(stadium(1.5 - OPEN0 - 0.02, CD + 0.15), 0.05, C.foam, FLAT(CCX, CT, CCZ + 0.025), { seg: 10 }, 0.01);
  const top = CT + 0.06;
  // POS with its screen toward the barista, the sticker printer and a strip of stickers
  box(-0.95, -0.55, top, top + 0.06, 0.55, 0.85, C.dark, 0, { r: 0.02 });
  geo(RB(0.36, 0.26, 0.03, 0.01, 1), '#1E2124', M(-0.75, top + 0.22, 0.62, 0, -0.35));
  box(-0.88, -0.62, top + 0.12, top + 0.31, 0.635, 0.64, '#8FBFD0', 0, { g: 0.8 });
  box(-0.35, -0.05, top, top + 0.2, 0.55, 0.85, '#E4E4DE', 0, { r: 0.04 });
  paint('sticker', 0.22, 0.09, M(-0.2, top + 0.12, 0.856), 0.1);
  // today's drinks waiting at the pickup end, a whisk bowl and the shaker
  drink(0.25, top, 0.88, 0.075, '#F4EFE2', '#8FAE4E');
  drink(0.48, top, 0.92, 0.075, '#F4EFE2', '#8FAE4E');
  drink(0.7, top, 0.86, 0.075, '#F7E3E6', C.berry);
  drink(1.18, top, 0.88, 0.075, '#5A3B28', '#F4EAD6');
  { const g = new THREE.SphereGeometry(0.14, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); geo(g, '#F1EBDD', M(0.65, top + 0.14, 0.55)); }
  v.cyl(0.65, top + 0.12, top + 0.13, 0.55, 0.12, { c: '#8FAE4E' }, 12);
  v.cyl(0.9, top, top + 0.14, 0.5, 0.05, { c: '#D9C6A5' }, 8);   // the chasen, standing
  v.cyl(1.25, top, top + 0.26, 0.52, 0.06, { c: '#C3C5C2', t: S.STEEL }, 10);
  // pickup bell
  { const g = new THREE.SphereGeometry(0.05, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); geo(g, '#C9A646', M(1.4, top, 0.95)); }
  // a mat where the barista stands
  box(-0.9, 1.3, 0.12, 0.13, -0.2, 0.35, '#3A3F45');

  // ---- the back counter: lever machine, ice well, syrup pumps; shelves and the menu box over it ------------------
  const BCX0 = IN0 + 0.75, BCX1 = 1.85, BZ = IZ0, BZf = IZ0 + 0.62, BT2 = 0.92;
  box(BCX0, BCX1, 0.12, BT2, BZ, BZf, '#E4DED2', 0, { r: 0.09, rs: 2 });
  for (let x = BCX0 + 0.35; x < BCX1; x += 0.6) box(x, x + 0.02, 0.2, BT2 - 0.06, BZf, BZf + 0.01, '#BDB5A6');
  box(BCX0 - 0.02, BCX1 + 0.02, BT2, BT2 + 0.05, BZ, BZf + 0.04, C.foam, 0, { r: 0.025 });
  box(BCX0 - 0.08, BCX1 + 0.08, BT2 + 0.05, 2.32, IZ0, IZ0 + 0.012, '#DCE7DF', S.TILE, { a: 0.15, b: 0.075, r: 0 });   // a tiled splashback
  const bt = BT2 + 0.05;
  // the lever machine: a steel body, a copper dome, two levers
  box(-0.75, 0.05, bt, bt + 0.55, BZ + 0.05, BZ + 0.5, C.steelL, S.STEEL, { r: 0.05, rs: 2 });
  v.cyl(-0.35, bt + 0.55, bt + 0.75, BZ + 0.27, 0.16, { c: '#C07A4A' }, 14);
  { const g = new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); geo(g, '#C07A4A', M(-0.35, bt + 0.75, BZ + 0.27)); }
  for (const x of [-0.55, -0.15]) rod(V(x, bt + 0.42, BZ + 0.52), V(x, bt + 0.85, BZ + 0.62), 0.02, C.dark);
  // the ice well (open steel box with cubes) and three syrup pumps
  box(0.25, 0.95, bt, bt + 0.12, BZ + 0.08, BZ + 0.52, C.steelL, S.STEEL);
  box(0.3, 0.9, bt + 0.12, bt + 0.13, BZ + 0.12, BZ + 0.48, '#E8F3F6', 0, { g: 0.15 });
  [['#E7C98E', 1.2], ['#7A4A2A', 1.4], ['#E86A7E', 1.6]].forEach(([c, x]) => {
    v.cyl(x, bt, bt + 0.26, BZ + 0.3, 0.07, { c }, 8);
    v.cyl(x, bt + 0.26, bt + 0.36, BZ + 0.3, 0.025, { c: C.dark }, 5);
    box(x - 0.01, x + 0.1, bt + 0.34, bt + 0.37, BZ + 0.28, BZ + 0.32, C.dark);
  });
  // cup tower
  for (let i = 0; i < 2; i++) v.add(new THREE.CylinderGeometry(0.08, 0.065, 0.5, 10), { c: '#F4F6F6' }, M(1.72 - i * 0.18, bt + 0.25, BZ + 0.35));
  // shelves: jars of matcha, strawberry, caramel; stacked cups; a small plant
  for (const y of [1.55, 2.0]) {
    box(BCX0, BCX1, y, y + 0.04, BZ, BZ + 0.3, C.wood, S.WOOD);
    for (const x of [BCX0 + 0.1, BCX1 - 0.1]) box(x - 0.02, x + 0.02, y - 0.12, y, BZ, BZ + 0.05, C.dark);
  }
  [['#8FAE4E', -0.6], ['#8FAE4E', -0.4], ['#E86A7E', -0.15], ['#C98A4A', 0.1], ['#F4EFE2', 0.35]].forEach(([c, x]) => {
    v.cyl(x, 1.59, 1.82, BZ + 0.16, 0.08, { c }, 10); v.cyl(x, 1.82, 1.86, BZ + 0.16, 0.085, { c: C.woodDk }, 10);
  });
  for (let i = 0; i < 4; i++) v.add(new THREE.CylinderGeometry(0.075, 0.06, 0.32, 10), { c: i % 2 ? '#F4F6F6' : '#E3DED3' }, M(0.8 + i * 0.17, 1.75, BZ + 0.16));
  pot(1.75, BZ + 0.16, 0.08, 0.17, '#E3DED3', 2, 1, 2.04);
  [['#C9A06A', -0.55], ['#D8B47E', -0.2]].forEach(([c, x]) => geo(RB(0.3, 0.26, 0.26, 0.03), c, M(x, 2.17, BZ + 0.16, 0.08)));
  for (let i = 0; i < 6; i++) v.cyl(0.25 + i * 0.13, 2.04, 2.22, BZ + 0.16, 0.045, { c: ['#F4F6F6', '#A8BC72', '#F4F6F6', '#E86A7E', '#F4F6F6', '#F2C230'][i] }, 8);
  // the menu light box
  ext(rr(-1.0, 2.36, 1.9, 3.38, 0.16), 0.1, '#1E1814', M(0, 0, IZ0), { seg: 6 });
  paint('menu', 2.6, 0.97, M(0.45, 2.87, IZ0 + 0.105), 0.9);
  // the partition: the legal front (the repair counter) and, behind it, the kitchen and the room for the regulars.
  // In the world it is a full wall; the cut keeps it waist-high so the player sees both halves.
  const FX0 = 1.95, FX1 = 2.65, FD = 0.55;
  box(IN0, FX0, 0.12, 1.0, PZ - 0.06, PZ + 0.06, oatW.c, S.PLASTER, { r: 0 });
  box(FX1, SX1, 0.12, 1.0, PZ - 0.06, PZ + 0.06, oatW.c, S.PLASTER, { r: 0 });
  for (const [a, b] of [[IN0, FX0], [FX1, SX1]]) box(a, b, 1.0, 1.03, PZ - 0.065, PZ + 0.065, C.plinth, 0, { r: 0 });   // the cut's section line
  // the milk fridge stands in the doorway: its glass door swings out, and the hidden room's light spills through
  box(FX0, FX0 + 0.05, 0.12, 2.2, PZ - 0.06, PZ + FD, '#E9ECEE', 0, { r: 0.015 });
  box(FX1 - 0.05, FX1, 0.12, 2.2, PZ - 0.06, PZ + FD, '#E9ECEE', 0, { r: 0.015 });
  box(FX0, FX1, 2.15, 2.25, PZ - 0.06, PZ + FD, '#E9ECEE', 0, { r: 0.03 });
  box(FX0, FX1, 0.12, 0.22, PZ - 0.06, PZ + FD, '#C3C5C2', 0, { r: 0 });
  box(FX0 + 0.05, FX1 - 0.05, 0.22, 2.15, PZ - 0.08, PZ - 0.05, '#FFD9A0', 0, { g: 1.3 });   // the passage, lit
  for (const y of [0.8, 1.4]) box(FX0 + 0.05, FX1 - 0.05, y, y + 0.025, PZ + FD - 0.2, PZ + FD - 0.02, '#F4F6F6');   // glass shelves left in the frame
  { const dm = M(FX1 - 0.02, 0.17, PZ + FD, 1.05), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);   // hinged on the right, swung out
    geo(new THREE.BoxGeometry(FX1 - FX0 - 0.04, 2.0, 0.045), '#E9ECEE', dm.clone().multiply(T(-(FX1 - FX0) / 2, 1.0, 0.0)));
    v.paint(FX1 - FX0 - 0.12, 1.86, dm.clone().multiply(T(-(FX1 - FX0) / 2, 1.0, 0.026)), { uv: A.fridge, g: 0.55 }); }
  ext(blob(0.5, 0.32, 8, 4, 0.1), 0.004, '#F2DDBA', FLAT((FX0 + FX1) / 2 - 0.1, 0.121, PZ + FD + 0.35), { seg: 4, g: 0.22 });   // the hidden room's light on the floor
  // the legal front: a pegboard of tools, a vending front panel waiting for repair
  box(IN0, IN0 + 0.03, 1.1, 2.45, -1.15, 0.3, '#CDBB98', S.PEG, { a: 0.05 });
  [[-0.95, 1.9, 0.35, C.dark], [-0.7, 1.75, 0.45, C.steel], [-0.4, 1.95, 0.3, '#C8423A'], [-0.15, 1.8, 0.4, C.dark]].forEach(([z, y, h, c]) => v.cyl(IN0 + 0.06, y - h / 2, y + h / 2, z, 0.025, { c }, 5));
  box(IN0 + 0.03, IN0 + 0.12, 1.3, 1.45, 0.0, 0.25, '#7E9450');
  { const pm = M(IN0 + 0.2, 0.84, -0.6, Math.PI / 2, 0, 0); pm.multiply(new THREE.Matrix4().makeRotationX(0.12));
    geo(new THREE.BoxGeometry(0.72, 1.44, 0.05), C.slate, pm);
    v.paint(0.66, 1.32, pm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.026)), { uv: A.vend, g: 0.4 }); }
  // the kitchen's left wall: recipe cards, and the regulars' photo wall over them
  paint('photos', 0.9, 0.6, M(IN0 + 0.006, 1.85, -2.85, Math.PI / 2));
  paint('notes', 0.66, 0.33, M(IN0 + 0.006, 1.3, -2.85, Math.PI / 2));
  // the kitchen keeps its crates of milk out of sight
  for (const [y, ry] of [[0.12, 0.05], [0.44, -0.08]]) geo(RB(0.55, 0.32, 0.42, 0.04), '#7E9450', M(IN0 + 0.4, y + 0.16, -1.8, ry));
  for (let i = 0; i < 6; i++) v.cyl(IN0 + 0.22 + (i % 3) * 0.17, 0.76, 1.0, -1.9 + Math.floor(i / 3) * 0.18, 0.05, { c: '#FFFFFF' }, 6);
  { const g = new THREE.SphereGeometry(0.24, 10, 6); g.scale(1, 0.7, 0.8); geo(g, '#E3EEF2', M(IN0 + 0.35, 0.3, -0.85)); }

  // ---- seats: the window bar on the low street wall, a communal table under pendants, the back window ----------
  const stool = (x, z, h, c) => {
    v.cyl(x, 0.12, h - 0.04, z, 0.025, { c: C.dark }, 5);
    for (const a of [0, 2.1, 4.2]) rod(V(x + Math.cos(a) * 0.16, 0.12, z + Math.sin(a) * 0.16), V(x, h - 0.25, z), 0.015, C.dark);
    v.cyl(x, h - 0.05, h, z, 0.17, { c }, 12);
  };
  // the repair room: a workbench on the window ledge, an Order machine opened up on the bench of the partition
  geo(RB(0.42, 0.22, 0.26, 0.03), '#C8423A', M(3.5, 1.11, 0.85, 0.1));   // toolbox
  for (let i = 0; i < 3; i++) v.cyl(4.2 + i * 0.16, 1.0, 1.06 + i * 0.03, 0.8, 0.06, { c: C.steelL, t: S.STEEL }, 8);
  { // an Order vending machine laid on its back on two trestles, opened up: the raw-ingredient tank, the empty additive slot
    const x0 = 2.95, x1 = 4.85, z0 = -1.12, z1 = -0.42, y0 = 0.5, y1 = 0.9;
    for (const x of [x0 + 0.3, x1 - 0.3]) { box(x - 0.03, x + 0.03, 0.12, y0, z0 + 0.05, z1 - 0.05, C.woodDk, 0, { r: 0 }); box(x - 0.2, x + 0.2, y0 - 0.06, y0, z0 + 0.02, z1 - 0.02, C.wood, 0, { r: 0 }); }
    box(x0, x1, y0, y0 + 0.08, z0, z1, C.slate, 0, { r: 0 });   // its back, now the bottom
    for (const [a, b] of [[z0, z0 + 0.05], [z1 - 0.05, z1]]) box(x0, x1, y0, y1, a, b, C.slate, 0, { r: 0 });
    for (const [a, b] of [[x0, x0 + 0.05], [x1 - 0.05, x1]]) box(a, b, y0, y1, z0, z1, C.slate, 0, { r: 0 });
    box(x0 + 0.05, x1 - 0.05, y0 + 0.08, y0 + 0.09, z0 + 0.05, z1 - 0.05, '#232A31', 0, { r: 0 });
    const tank = new THREE.CylinderGeometry(0.16, 0.16, 0.7, 14); tank.rotateZ(Math.PI / 2);
    geo(tank, '#DDE8D0', M(3.55, y0 + 0.26, (z0 + z1) / 2));   // the raw-ingredient tank: real matcha, before the additive
    const fill = new THREE.CylinderGeometry(0.155, 0.155, 0.6, 14, 1, false, Math.PI * 0.5, Math.PI); fill.rotateZ(Math.PI / 2);
    geo(fill, '#8FAE4E', M(3.55, y0 + 0.25, (z0 + z1) / 2));
    box(4.05, 4.6, y0 + 0.09, y0 + 0.2, z0 + 0.12, z1 - 0.12, '#C9CDD0', 0, { r: 0 });   // the empty slot where the additive went
    for (let i = 0; i < 4; i++) box(3.0 + i * 0.07, 3.03 + i * 0.07, y0 + 0.09, y0 + 0.3, z0 + 0.1, z0 + 0.13, ['#C8423A', '#2C2F33', '#5A7FA8', '#C9A94E'][i]);   // wires
  }
  geo(new THREE.BoxGeometry(0.5, 0.18, 0.22), '#fff', M(4.55, 0.21, 0.4, 0.4), { t: S.HAZARD });   // its additive cartridge, pulled out
  // the regulars' room, behind the fridge: a capsule table on a rug like a spill of matcha foam
  const TX = 3.5, TZ = -2.6;
  ext(blob(1.35, 0.85, 9, 3), 0.012, '#C9D7A0', FLAT(TX, 0.12, TZ), { seg: 4, t: S.CANVAS });
  ext(stadium(2.2, 0.62), 0.05, C.wood, FLAT(TX, 0.75, TZ), { seg: 10, t: S.WOOD }, 0.01);
  for (const x of [TX - 0.65, TX + 0.65]) { v.cyl(x, 0.12, 0.75, TZ, 0.04, { c: C.dark }, 8); ext(stadium(0.48, 0.12), 0.03, C.dark, FLAT(x, 0.13, TZ), { seg: 6 }); }
  for (const [x, z] of [[2.75, TZ - 0.68], [3.95, TZ - 0.68], [2.95, TZ + 0.68], [4.2, TZ + 0.68]]) stool(x, z, 0.5, x > 3.5 ? '#E3DED3' : '#C6764A');
  drink(TX - 0.55, 0.8, TZ + 0.05, 0.065, '#5A3B28', '#F4EAD6');
  drink(TX + 0.5, 0.8, TZ - 0.1, 0.065, '#F4EFE2', '#8FAE4E');
  drink(TX + 0.05, 0.8, TZ + 0.12, 0.065, '#F7E3E6', C.berry);
  // pendants from the back beam
  for (const x of [2.4, 3.3, 4.2]) {
    v.cyl(x, 2.55, FH - 0.2, -2.5, 0.008, { c: C.dark }, 4);
    v.add(new THREE.SphereGeometry(0.19, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), { c: x === 3.3 ? C.matcha : '#EDE5D4' }, M(x, 2.4, -2.5));
    v.add(new THREE.SphereGeometry(0.07, 8, 5), { c: C.bulb, g: 2.2 }, M(x, 2.37, -2.5));
  }
  // the back window's shelf: plants; a tall plant in the corner
  pot(2.8, IZ0 + 0.15, 0.09, 0.18, C.terracotta, 2, 2, 1.06);
  pot(3.4, IZ0 + 0.15, 0.07, 0.15, '#E3DED3', 2, 3, 1.06);
  pot(4.1, IZ0 + 0.15, 0.09, 0.18, C.terracotta, 3, 4, 1.06);
  pot(4.7, -1.75, 0.22, 0.5, C.terracotta, 5, 5);
  // hanging plants and a string of bulbs along the front beam
  for (const x of [1.9, 2.9]) { v.cyl(x, 2.75, FH - 0.2, -0.5, 0.006, { c: C.dark }, 3); v.cyl(x, 2.6, 2.75, -0.5, 0.12, { c: '#E3DED3' }, 10); leafBall(x, 2.55, -0.5, 0.16, 3, x); }
  string(V(RX, FH - 0.25, -0.42), V(SX1 - 0.2, FH - 0.25, -0.42), 0.25);

  // ---- outside the shop: awning, A-frame, queue board, stools and crates, plants, bollards -------------------------
  const az0 = SZ1 + 0.2, az1 = 2.3, ay0 = 2.92, ay1 = 2.48, tilt = Math.atan2(ay0 - ay1, az1 - az0), L = Math.hypot(az1 - az0, ay0 - ay1);
  const nS = 8;
  for (let i = 0; i < nS; i++) {
    const w = (OPEN1 - OPEN0 + 0.2) / nS, x = OPEN0 - 0.1 + w * (i + 0.5);
    geo(new THREE.BoxGeometry(w, 0.05, L), i % 2 ? C.foam : C.matcha, M(x, (ay0 + ay1) / 2, (az0 + az1) / 2, 0, tilt), { t: S.CANVAS });
  }
  for (let i = 0; i < nS; i++) {   // a scalloped valance, one scallop per stripe
    const w = (OPEN1 - OPEN0 + 0.2) / nS, x0 = OPEN0 - 0.1 + w * i, sc = new THREE.Shape(), r = w / 2;
    sc.moveTo(x0, ay1 + 0.01); sc.lineTo(x0 + w, ay1 + 0.01); sc.lineTo(x0 + w, ay1 - 0.07);
    sc.absarc(x0 + r, ay1 - 0.07, r, 0, Math.PI, true); sc.lineTo(x0, ay1 + 0.01);
    ext(sc, 0.03, i % 2 ? C.foam : C.matcha, M(0, 0, az1 - 0.015), { seg: 8, t: S.CANVAS });
  }
  for (const x of [OPEN0 - 0.05, OPEN1 + 0.05]) rod(V(x, 2.7, SZ1 + 0.05), V(x, ay1 - 0.05, az1 - 0.05), 0.02, C.steel);
  {  // the shop leaks onto the walk: a terrazzo patch, irregular, with chips of what it serves
    ext(blob(2.05, 0.82, 11, 5, 0.12), 0.014, '#E8DFD0', FLAT(0.95, 0, 2.35), { seg: 4, t: S.TERRAZZO });
  }
  // the chalk A-frame
  for (const s of [1, -1]) {
    const m = M(3.55, 0.55, 2.15 + s * 0.13, 0.2 + (s > 0 ? 0 : Math.PI), -0.2 * s * s);
    geo(new THREE.BoxGeometry(0.62, 1.05, 0.04), C.wood, m, { t: S.WOOD, b: 1 });
    v.paint(0.56, 0.95, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.022)), { uv: A.chalk });
  }
  // the queue post with its board of cup stickers
  v.cyl(-0.65, 0, 1.6, 2.95, 0.035, { c: C.dark }, 6);
  box(-0.95, -0.35, 0.95, 1.95, 2.98, 3.02, '#ECE7DE');
  paint('queue', 0.58, 0.97, M(-0.65, 1.45, 3.025));
  // crates, an ice bag pile and boxes at the window bar, a delivery of cups
  for (const [x, y, ry] of [[4.1, 0, 0.05], [4.1, 0.32, -0.1], [4.7, 0, 0.18]]) geo(RB(0.5, 0.32, 0.4, 0.04), y ? '#C8423A' : '#7E9450', M(x, y + 0.16, 1.62, ry));
  for (let i = 0; i < 3; i++) { const g = new THREE.SphereGeometry(0.2, 9, 6); g.scale(1, 0.62, 0.85); geo(g, '#E3EEF2', M(4.95 + (i % 2) * 0.1, 0.13 + i * 0.12, 2.15 + i * 0.12, i)); }
  geo(RB(0.5, 0.42, 0.42, 0.03), '#C9A06A', M(-1.25, 0.21, 1.6, 0.25));
  geo(RB(0.38, 0.3, 0.34, 0.03), '#D8B47E', M(-1.2, 0.57, 1.58, -0.1));
  // plants by the piers (one leaning)
  pot(-1.5, 1.55, 0.2, 0.42, C.terracotta, 4, 7);
  pot(2.82, 1.5, 0.16, 0.36, '#E3DED3', 3, 8);
  // smart bollards along the kerb, each with a cold ring of light; the Order's light pylon (no poles, no wires)
  for (const x of [-1.6, 0.6, 2.1, 5.0]) { v.cyl(x, 0, 0.8, zW1 - 0.35, 0.09, { c: '#3A3D42' }, 10); v.cyl(x, 0.6, 0.66, zW1 - 0.35, 0.095, { c: '#8FE3F0', g: 1.4 }, 10); }
  const lx = -6.0, lz = zW1 - 0.4;
  sbox(lx - 0.1, lx + 0.1, 0, 4.2, lz - 0.1, lz + 0.1, C.white, S.CONC);
  for (const [dx, dz] of [[0.1, 0], [0, 0.1]]) sbox(lx + dx * 1.0 - (dx ? 0 : 0.03), lx + dx * 1.01 + (dx ? 0 : 0.03), 0.5, 4.0, lz + dz - (dz ? 0 : 0.03), lz + dz * 1.01 + (dz ? 0 : 0.03), '#CFEFF7', 0, { g: 1.6 });
  sbox(lx - 0.16, lx + 0.16, 4.2, 4.32, lz - 0.16, lz + 0.16, C.slate);
  // string lights along the valance
  string(V(OPEN0 - 0.1, ay1 - 0.04, az1 + 0.05), V(OPEN1 + 0.1, ay1 - 0.04, az1 + 0.05), 0.16, 0.36);   // along the valance

  // ---- the alley past the cut (kept low: it must not hide the room) ------------------------------------------------
  box(SX1 + 0.35, SX1 + 1.05, 0, 0.6, -3.6, -2.7, '#E4E4DE', S.CONC, { r: 0.05, rs: 2 });   // AC unit
  { const g = new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14); g.rotateZ(Math.PI / 2); v.add(g, { c: '#3a3d42' }, M(SX1 + 1.06, 0.3, -3.15)); }
  for (const [z, c] of [[-1.6, '#5A7FA8'], [-1.05, '#C9A94E']]) box(SX1 + 0.45, SX1 + 0.9, 0, 0.62, z - 0.22, z + 0.22, c, 0, { r: 0.06, rs: 2 });
  geo(RB(0.5, 0.36, 0.4, 0.04), '#7E9450', M(SX1 + 0.7, 0.18, 0.35, 0.3));
  { // a cat asleep on the crate: the one thing in the street that was never grey
    const cat = '#E8A15A', z = 0.35, x = SX1 + 0.7;
    const b = new THREE.SphereGeometry(0.17, 10, 6); b.scale(1.35, 0.65, 1); geo(b, cat, M(x, 0.46, z));
    geo(new THREE.SphereGeometry(0.1, 8, 6), cat, M(x + 0.2, 0.5, z + 0.06));
    for (const s of [-1, 1]) geo(new THREE.ConeGeometry(0.04, 0.08, 4), cat, M(x + 0.22, 0.6, z + 0.06 + s * 0.05));
    geo(new THREE.TorusGeometry(0.1, 0.028, 4, 10, Math.PI), cat, M(x - 0.2, 0.42, z + 0.1, 0, -Math.PI / 2));
  }
  v.cyl(SX1 + 0.3, 0, FH + 0.3, -3.95, 0.05, { c: C.steelL, t: S.STEEL }, 6);   // a drain pipe up the corner

  // ---- on the roof: the giant cup sign at the front, the empty greenhouse frame behind it, an AC unit -------------
  const rt = FH + 0.2, cx = -0.6, cz = 0.15;
  for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) box(cx + dx - 0.04, cx + dx + 0.04, rt, rt + 0.5, cz + dz - 0.04, cz + dz + 0.04, C.steel, S.STEEL);
  box(cx - 0.45, cx + 0.45, rt + 0.45, rt + 0.52, cz - 0.45, cz + 0.45, C.steel, S.STEEL);
  { const y = rt + 0.52, H = 2.9, r0 = 0.6, r1 = 0.95, g = 0.35;
    const lay = (t0, t1, c, gg = g) => v.add(new THREE.CylinderGeometry(r0 + (r1 - r0) * t1, r0 + (r1 - r0) * t0, H * (t1 - t0), 18), { c, g: gg }, M(cx, y + H * (t0 + t1) / 2, cz));
    lay(0, 0.42, '#F4EFE2'); lay(0.42, 0.5, '#C9D7A0'); lay(0.5, 0.9, '#8FAE4E'); lay(0.9, 1, '#E8EDD0');
    for (let i = 0; i < 4; i++) geo(RB(0.26, 0.24, 0.26, 0.04), '#EAF4F2', M(cx + Math.cos(i * 1.6) * 0.48, y + H * 0.93, cz + Math.sin(i * 1.6) * 0.38, i), { g: 0.2 });
    const lid = new THREE.SphereGeometry(r1 * 1.03, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2); lid.scale(1, 0.35, 1);
    v.add(lid, { c: '#EEF4F4' }, M(cx, y + H, cz));
    v.cyl(cx - 0.02, y + H, y + H + 0.08, cz, r1 * 1.06, { c: '#EEF4F4' }, 18);
    rod(V(cx + 0.15, y + H * 0.7, cz), V(cx + 0.38, y + H + 0.75, cz + 0.05), 0.07, '#5E7330', 8);
  }
  // the greenhouse frame (strawberries, after the first expedition) with empty planters
  const gx0 = -1.4, gx1 = 0.75, gz0 = -3.9, gz1 = -2.1, gh = 1.3;
  {  // a hoop house: bent tubes, no corners
    const gcx = (gx0 + gx1) / 2, gR = (gx1 - gx0) / 2, leg = 0.45, wh = '#E9ECEE';
    for (let k = 0; k < 4; k++) {
      const z = gz0 + (gz1 - gz0) * k / 3;
      geo(new THREE.TorusGeometry(gR, 0.03, 4, 18, Math.PI), wh, M(gcx, rt + leg, z), { t: S.STEEL });
      for (const x of [gx0, gx1]) v.cyl(x, rt, rt + leg, z, 0.03, { c: wh, t: S.STEEL }, 5);
    }
    for (const a of [Math.PI / 2, Math.PI * 0.22, Math.PI * 0.78]) rod(V(gcx + Math.cos(a) * gR, rt + leg + Math.sin(a) * gR, gz0), V(gcx + Math.cos(a) * gR, rt + leg + Math.sin(a) * gR, gz1), 0.022, wh);
    for (const z of [gz0 + 0.45, gz1 - 0.45]) { ext(stadium(gx1 - gx0 - 0.3, 0.44), 0.3, C.wood, FLAT(gcx, rt, z), { seg: 8, t: S.WOOD, a: 0.1 }); ext(stadium(gx1 - gx0 - 0.4, 0.36), 0.01, C.soil, FLAT(gcx, rt + 0.3, z), { seg: 8 }); }
    const tz = gz1 - 0.45 + 0.22;   // the tag on the front planter: strawberries, some day
    ext(rr(-0.17, -0.16, 0.17, 0.16, 0.06), 0.03, '#C9A06A', M(gcx + 0.35, rt + 0.24, tz, 0.0), { seg: 4 });
    paint('berry', 0.3, 0.3, M(gcx + 0.35, rt + 0.24, tz + 0.035));
  }
  box(0.2, 0.95, rt, rt + 0.55, -1.3, -0.7, '#E4E4DE', S.CONC, { r: 0.12, rs: 2 });

  const g = v.build();
  return { geo: g, tris: v.tris };
}

// the shutter: its own small mesh so it can roll up into the drum
function buildShutter() {
  const v = new VB();
  v.bx(OPEN0, OPEN1, -2.6, 0, SZ1 + 0.02, SZ1 + 0.06, { c: '#AEB2B4', t: S.SHUTTER });
  v.bx(OPEN0, OPEN1, -2.6, -2.52, SZ1 + 0.01, SZ1 + 0.09, { c: '#5A5D62', t: S.STEEL });
  return v.build();
}

// the maglev train: three white cars on the Order's line (nose at x = 0, the cars trailing toward +x)
const MZC = -5.3;
function buildTrain() {
  const v = new VB();
  for (let k = 0; k < 3; k++) {
    const x0 = k * 2.55;
    v.add(roundBox(2.45, 0.78, 0.82, 0.24, 2).g, { c: '#EEF0F0' }, M(x0 + 1.225, 0.39, 0));
    v.bx(x0 + 0.32, x0 + 2.13, 0.36, 0.62, -0.425, 0.425, { c: '#fff', t: S.WIN, a: 0.42, b: 0, r: 0.03 });
    v.bx(x0 + 0.12, x0 + 2.33, 0.07, 0.11, -0.418, 0.418, { c: '#8FE3F0', g: 1.6, r: 0 });
  }
  v.bx(-0.02, 0.32, 0.3, 0.66, -0.3, 0.3, { c: C.slate, r: 0.08 });   // the nose's visor
  return v.build();
}
// the Order's patrol drone: a white disc, four guarded rotors, one cold eye
function buildDrone() {
  const v = new VB();
  v.add(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 14), { c: '#EEF0F0' });
  v.add(new THREE.SphereGeometry(0.16, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), { c: '#EEF0F0' }, M(0, 0.05, 0));
  for (const a of [0.785, 2.356, 3.927, 5.498]) {
    const x = Math.cos(a) * 0.38, z = Math.sin(a) * 0.38;
    v.add(new THREE.BoxGeometry(0.4, 0.04, 0.05), { c: C.slate }, M(x / 2, 0, z / 2, -a));
    v.add(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 12), { c: '#3E4A56' }, M(x, 0.05, z));
    v.add(new THREE.TorusGeometry(0.15, 0.018, 4, 14), { c: C.slate }, M(x, 0.05, z, 0, Math.PI / 2));
  }
  v.add(new THREE.SphereGeometry(0.075, 10, 6), { c: '#8FE3F0', g: 2.4 }, M(0, -0.05, -0.2));
  return v.build();
}

// the Order's holograms: posters, the ration times, the queue number, the station; and the shop's disguise skin
const HA = {};
function holoAtlas() {
  const W = 1024, H = 1024, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const cell = (name, px, py, pw, ph, draw) => {
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); draw(px, py, pw, ph); x.restore();
    HA[name] = [px / W, 1 - (py + ph) / H, (px + pw) / W, 1 - py / H];
  };
  const T = (s, cx, cy, size, col, w = 800, font = CJK, align = 'center') => {
    x.font = `${w} ${size}px ${font}`; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, cx, cy);
  };
  const CY = '#9BEBFF', panel = (px, py, w, h) => {
    x.fillStyle = 'rgba(90,200,255,0.16)'; x.beginPath(); x.roundRect(px + 3, py + 3, w - 6, h - 6, 10); x.fill();
    x.strokeStyle = CY; x.lineWidth = 3; x.stroke();
  };
  const ring = (cx, cy, r, col) => { x.strokeStyle = col; x.lineWidth = r * 0.2; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); x.fillStyle = col; x.fillRect(cx - r * 0.5, cy - r * 0.12, r, r * 0.24); };
  // the disguise: a licensed vending-machine repair shop, the way a passer-by (and a drone) sees it
  cell('skin', 0, 0, 1024, 608, (px, py) => {
    const X = (m) => px + (m + 1.75) * 150.6, Y = (m) => py + 608 - m * 150.6;
    x.fillStyle = 'rgba(150,168,182,0.9)'; x.fillRect(px, py, 1024, 608);
    x.strokeStyle = 'rgba(225,238,246,0.55)'; x.lineWidth = 2;
    for (let m = -1.75 + 0.85; m < 5.05; m += 0.85) { x.beginPath(); x.moveTo(X(m), Y(4.05)); x.lineTo(X(m), Y(0)); x.stroke(); }
    for (const m of [1.25, 2.6]) { x.beginPath(); x.moveTo(X(-1.75), Y(m)); x.lineTo(X(5.05), Y(m)); x.stroke(); }
    x.fillStyle = 'rgba(118,132,144,0.97)'; x.fillRect(X(-1.2), Y(2.62), X(2.6) - X(-1.2), Y(0) - Y(2.62));   // a plain shutter
    x.fillStyle = 'rgba(80,92,104,0.9)'; for (let m = 0.1; m < 2.6; m += 0.12) x.fillRect(X(-1.2), Y(m), X(2.6) - X(-1.2), 3);
    x.fillStyle = 'rgba(170,235,250,0.97)'; x.fillRect(X(-0.1), Y(1.85), X(1.5) - X(-0.1), Y(1.05) - Y(1.85));   // the service hatch
    T('維修受理', (X(-0.1) + X(1.5)) / 2, (Y(1.85) + Y(1.05)) / 2 - 14, 30, '#3E4A56', 900);
    T('SERVICE · 標準飲品', (X(-0.1) + X(1.5)) / 2, (Y(1.85) + Y(1.05)) / 2 + 22, 17, '#3E4A56', 800);
    x.fillStyle = 'rgba(62,74,86,0.97)'; x.fillRect(X(-1.75), Y(3.42), 1024, Y(2.82) - Y(3.42));   // the band
    ring(X(-1.35), (Y(3.42) + Y(2.82)) / 2, 24, '#C9D3DC');
    T('SECTOR 07 · 販賣機維修站', X(-1.0), (Y(3.42) + Y(2.82)) / 2, 40, '#E9ECEE', 900, CJK, 'left');
    T('VENDING SERVICE', X(4.9), (Y(3.42) + Y(2.82)) / 2, 26, '#9FB2C2', 900, FONT, 'right');
    x.fillStyle = 'rgba(205,218,228,0.95)'; x.fillRect(X(3.0), Y(2.5), X(4.95) - X(3.0), Y(1.05) - Y(2.5));   // frosted glass
    x.fillStyle = 'rgba(62,74,86,0.95)'; x.fillRect(X(3.3), Y(0.85), X(4.7) - X(3.3), Y(0.25) - Y(0.85));
    T('核可 LICENSED #0712', (X(3.3) + X(4.7)) / 2, (Y(0.85) + Y(0.25)) / 2, 22, '#E9ECEE', 900);
    x.strokeStyle = 'rgba(150,235,255,1)'; x.lineWidth = 5; x.strokeRect(px + 3, py + 3, 1018, 602);
  });
  // the giant cup, to a drone: a water tank
  cell('tank', 0, 608, 512, 160, (px, py) => {
    x.fillStyle = 'rgba(160,176,188,0.92)'; x.fillRect(px, py, 512, 160);
    x.fillStyle = 'rgba(110,124,136,0.95)'; for (const y of [18, 70, 122]) x.fillRect(px, py + y, 512, 8);
    for (let i = 0; i < 2; i++) T('S07 · 給水 WATER', px + 128 + i * 256, py + 46, 22, '#3E4A56', 900);
  });
  cell('calm', 512, 608, 192, 256, (px, py) => {
    panel(px, py, 192, 256); ring(px + 96, py + 70, 34, CY);
    T('保持平靜', px + 96, py + 142, 34, CY, 900); T('STAY CALM', px + 96, py + 178, 22, CY, 900, FONT);
    T('平靜是我們的服務', px + 96, py + 214, 17, 'rgba(155,235,255,0.8)', 800);
  });
  cell('ration', 704, 608, 320, 96, (px, py) => {
    panel(px, py, 320, 96); T('配給 RATION', px + 160, py + 30, 22, CY, 900);
    T('07:00 · 12:00 · 19:00', px + 160, py + 64, 24, CY, 900, FONT);
  });
  cell('queue', 704, 704, 320, 96, (px, py) => {
    panel(px, py, 320, 96); T('0712', px + 96, py + 49, 44, CY, 900, FONT); T('請領取', px + 236, py + 34, 22, CY, 900); T('NEXT', px + 236, py + 64, 18, CY, 900, FONT);
  });
  cell('station', 512, 864, 384, 96, (px, py) => {
    panel(px, py, 384, 96); T('S07 磁浮站', px + 120, py + 48, 28, CY, 900); T('MAGLEV ▸ 2 min', px + 290, py + 48, 20, CY, 900, FONT);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const HOLO_VERT = 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
function holoMat(tex, add = true, seed = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { tMap: { value: tex }, uTime: VB_U.uTime, uAmt: { value: 1 }, uSeed: { value: seed } },
    vertexShader: HOLO_VERT,
    fragmentShader: `uniform sampler2D tMap; uniform float uTime, uAmt, uSeed; varying vec2 vUv; varying vec3 vW;
      float h(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float row = floor(vW.y * 16.0);
        float slip = (step(0.94, h(row + floor(uTime * 9.0) + uSeed * 31.0)) - 0.5 * step(0.97, h(row * 1.7 + floor(uTime * 5.0)))) * 0.01;
        vec4 c = texture2D(tMap, vUv + vec2(slip, 0.0));
        float scan = 0.74 + 0.26 * sin(vW.y * 130.0 - uTime * 6.0);
        float fl = 0.86 + 0.14 * step(0.5, h(floor(uTime * 13.0) + uSeed * 7.0));
        float a = c.a * uAmt * fl * mix(0.82, 1.0, scan);
        if (a < 0.01) discard;
        gl_FragColor = vec4(c.rgb * mix(0.85, 1.25, scan) * ${add ? '1.5' : '1.0'}, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
// the drone's scan: a cold cone, banded, fading out from the eye
const scanMat = new THREE.ShaderMaterial({
  uniforms: { uTime: VB_U.uTime, uAmt: { value: 0 } }, vertexShader: HOLO_VERT,
  fragmentShader: `uniform float uTime, uAmt; varying vec2 vUv; varying vec3 vW;
    void main() { float k = vUv.y; float band = 0.6 + 0.4 * sin(k * 46.0 + uTime * 9.0);
      float a = uAmt * mix(0.03, 0.32, k) * band; if (a < 0.005) discard; gl_FragColor = vec4(vec3(0.45, 0.88, 1.0) * 1.6, a); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

// ---------------------------------------------------------------------------------------------- scene & pipeline
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const DPR = Math.min(devicePixelRatio, 2);
gl.setPixelRatio(DPR);
document.body.appendChild(gl.domElement);
const scene = new THREE.Scene();
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);

const atlas = shopAtlas();
const t0 = performance.now();
const shop = buildShop();
const buildMs = performance.now() - t0;
const mat = vbToonMaterial();
mat.uniforms.tDecal = { value: atlas };
const mesh = new THREE.Mesh(shop.geo, mat);
const shutter = new THREE.Mesh(buildShutter(), mat);
shutter.position.y = 2.6;
scene.add(mesh, shutter);

const pipe = new ToonPipeline(gl, scene, cam);
// the tilt-shift blur reads as mush once the whole diorama is a few hundred px wide (a phone, the loop): off there; ?dof=0/1
pipe.dof = q.has('dof') ? q.get('dof') !== '0' : !EMBED && Math.min(innerWidth, innerHeight) >= 600;
Object.assign(pipe.shadowCam, { left: -13, right: 13, top: 13, bottom: -13 });
AU.uBoxMin.value.set(-W, -0.3, -W); AU.uBoxMax.value.set(W, 14, W);
const CENTRE = new THREE.Vector3(0.5, 0, 0);
gl.localClippingEnabled = true;
TU.uClipX.value = W + 0.13;   // the diorama's edge: the train and the drone slide out of it

const train = new THREE.Mesh(buildTrain(), mat);
const drone = new THREE.Mesh(buildDrone(), mat);
scene.add(train, drone);
const holo = holoAtlas();
const holoAd = holoMat(holo, true, 0.3), holoSkin = holoMat(holo, false, 0.7);
const uvTo = (g, r) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1])); return g; };
const fx = (m) => { scene.add(m); pipe.fx.push(m); return m; };
const holoPlane = (name, w, h, x, y, z, ry = 0, m = holoAd) => { const o = fx(new THREE.Mesh(uvTo(new THREE.PlaneGeometry(w, h), HA[name]), m)); o.position.set(x, y, z); o.rotation.y = ry; return o; };
holoPlane('calm', 0.78, 1.04, -3.7, 2.75, 1.02);
holoPlane('ration', 1.7, 0.51, -5.0, 3.2, 1.35);
holoPlane('queue', 0.8, 0.24, -2.85, 2.32, 1.5);
holoPlane('station', 1.6, 0.4, OX1_ + 0.06, MY + 1.5, MZC, Math.PI / 2);
const skin = holoPlane('skin', 6.8, 4.05, (SX0 + SX1) / 2, 2.03, 2.45, 0, holoSkin);
const tank = fx(new THREE.Mesh(uvTo(new THREE.CylinderGeometry(1.05, 0.68, 3.05, 24, 1, true), HA.tank), holoSkin));
tank.position.set(-0.6, FH + 0.72 + 1.525, 0.15);
const scan = fx(new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.3, 20, 1, true).translate(0, -1.15, 0), scanMat));

// ---- the cast (pilot 2026-12-08): a Meshy-built regular, rebuilt to the cast look (tools/cast/build_meshy_char.py).
// The body is flat palette colour under the same toon light as the shop; the face is a drawn 2x2 expression sheet
// on its own thin mesh (colour pass only: no outline round it), its cell picked by a UV offset.
// ?cast=0 hides them; ?face=0..3 holds one expression (0 calm, 1 happy, 2 blink, 3 surprised).
const CAST_H = 1.4;   // the model is 1.2 m: a 1.68 m chibi (big head, short legs) against the 1.05 m counter
const FACE_CELL = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]];   // glTF UVs run top-down
const cast = [];
const castShow = { counter: !EMBED, sit: !EMBED };
if (q.get('cast') !== '0') new GLTFLoader().load('assets/models/characters/TallGirlC.glb', (g) => {
  const put = (clip, x, y, z, ry, opt = {}) => {
    const o = SkeletonUtils.clone(g.scene); o.scale.setScalar(CAST_H); o.position.set(x, y, z); o.rotation.y = ry;
    let face = null;
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const map = m.material.map;
      if (m.material.name === 'Face') { m.material = charToonMaterial(map, { transparent: true }); face = m; m.renderOrder = 2; }
      else m.material = charToonMaterial(map);
    });
    scene.add(o);
    if (face) pipe.fx.push(face);   // colour pass only; it stays a child of its own skeleton
    const mixer = new THREE.AnimationMixer(o);
    const act = mixer.clipAction(g.animations.find((a) => a.name === clip)); act.play();
    act.time = opt.phase || 0;
    const c = { o, mixer, face, blinkAt: 2 + Math.random() * 3, mood: opt.mood || 0 };
    cast.push(c); return c;
  };
  put('Talk', -0.15, 0, -0.05, 0.55, { mood: 1 }).role = 'counter';               // behind the counter by the till, turned to the street
  put('Sit', 2.75, 0.07, -2.6 - 0.68, 0.2, { mood: 1, phase: 0.6 }).role = 'sit';   // in the regulars' room, facing the table
});
function castFrame(dt, sec) {
  const hold = q.get('face');
  for (const c of cast) {
    c.o.visible = castShow[c.role];
    if (!c.o.visible) continue;
    c.mixer.update(dt);
    if (!c.face) continue;
    let k = c.mood;
    if (sec > c.blinkAt) { k = 2; if (sec > c.blinkAt + 0.14) c.blinkAt = sec + 2.5 + Math.random() * 3.5; }
    if (hold !== null) k = +hold;
    c.face.material.uniforms.uUvT.value.set(1, 1, ...FACE_CELL[k]);
  }
}

// light pools: inside warm (bar, table), the awning, the vending machine (cold), the LED lamp (cold), the cup sign
const WARM = [1.75, 1.15, 0.6], POOLS = [
  [0.3, 2.3, -0.1, 3.6, WARM], [3.5, 2.3, -2.6, 3.4, WARM], [0.7, 2.3, 2.0, 3.0, [1.5, 1.05, 0.6]],
  [-2.85, 1.1, 2.1, 2.4, [0.75, 0.95, 1.25]], [-5.6, 4.0, 3.3, 4.6, [1.0, 1.15, 1.4]], [-0.6, 5.0, 0.6, 2.6, [1.1, 1.4, 0.8]],
];
const SHOP_POOLS = [0, 1, 2, 5];   // these come up as the shutter rolls
function pools(k) { setLightPools(POOLS.map((p, i) => (SHOP_POOLS.includes(i) ? [...p.slice(0, 4), p[4].map((c) => c * k)] : p))); }

// ---- times of day (the street trial's numbers: vtower/index.html)
const TIMES = {
  day:   { night: 0, t: { sun: [1.22, 1.12, 0.98], shade: [0.47, 0.54, 0.66], skyc: [0.62, 0.74, 0.84], top: '#9fc9de', bot: '#eef3ee' } },
  dusk:  { night: 0.5, t: { sun: [1.25, 0.82, 0.55], shade: [0.40, 0.40, 0.58], skyc: [0.75, 0.62, 0.66], top: '#8fa3c9', bot: '#f6c9a8' } },
  night: { night: 1, t: { sun: [0.32, 0.38, 0.62], shade: [0.16, 0.19, 0.30], skyc: [0.20, 0.25, 0.42], top: '#16203d', bot: '#3a4670' } },
};
const PIXT = {
  day:   { sun: [1.18, 1.10, 1.0], shade: [0.58, 0.54, 0.76], skyc: [0.66, 0.66, 0.82], top: '#E4E1EC', bot: '#F1EFF4' },
  dusk:  { sun: [1.25, 0.86, 0.62], shade: [0.46, 0.42, 0.66], skyc: [0.74, 0.62, 0.74], top: '#B9B0D6', bot: '#F4D3C4' },
  night: { sun: [0.30, 0.34, 0.58], shade: [0.17, 0.18, 0.32], skyc: [0.22, 0.24, 0.44], top: '#1B1D33', bot: '#2E3050' },
};
// the sun comes from the front-left (behind the camera's left shoulder) so the open room is lit, not in its own shade
const AIR = {
  day:   { dir: [-0.3, 0.8, 0.55], den: 0.006, hf: 0.10, sun: 1.0, amb: 0.3, lamp: 0, haze: [0.86, 0.92, 0.98], lift: [0.04, 0.05, 0.055], gain: [1.02, 1.0, 0.97], con: 0.08, vig: 0.12 },
  dusk:  { dir: [-0.8, 0.32, 0.5], den: 0.014, hf: 0.07, sun: 2.4, amb: 0.12, lamp: 0.6, haze: [0.95, 0.78, 0.82], lift: [0.05, 0.03, 0.065], gain: [1.08, 0.97, 0.86], con: 0.16, vig: 0.24 },
  night: { dir: [-0.4, 0.8, 0.45], den: 0.014, hf: 0.14, sun: 0.3, amb: 0.25, lamp: 1, haze: [0.55, 0.62, 0.95], lift: [0.012, 0.016, 0.04], gain: [1.06, 1.0, 0.92], con: 0.14, vig: 0.34 },
};
const hourT = (h) => (h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night');
let mode = q.get('r') || 'pixel', curT = q.get('t') || hourT(new Date().getHours());
// pixel size: 2 CSS px reads well when the diorama fills a desktop, but on a phone the whole shop is ~400 px wide and
// 2 px pixels turn its details to mush, so narrow screens default to 1 (?px= overrides)
const PX = +(q.get('px') || (Math.min(innerWidth, innerHeight) < 600 ? 1 : 2));
function setTime(k) {
  curT = k;
  const t = mode === 'pixel' ? { ...TIMES[k].t, ...PIXT[k] } : TIMES[k].t, a = AIR[k], cu = pipe.comp.uniforms;
  TU.uSunDir.value.set(...a.dir).normalize();
  AU.uDen.value = a.den; AU.uHFall.value = a.hf; AU.uSunK.value = a.sun; AU.uAmbK.value = a.amb; AU.uLampK.value = a.lamp;
  AU.uHaze.value.setRGB(...a.haze);
  cu.uLift.value.set(...a.lift); cu.uGain.value.set(...a.gain); cu.uCon.value = a.con; cu.uVig.value = a.vig;
  VB_U.uNight.value = TIMES[k].night;
  TU.uSunCol.value.setRGB(...t.sun); TU.uShadeCol.value.setRGB(...t.shade); TU.uSkyCol.value.setRGB(...t.skyc);
  cu.uSkyTop.value.set(t.top); cu.uSkyBot.value.set(t.bot);
  document.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === k));
}
function setMode(k) {
  mode = k; pipe.setPixel(k === 'pixel' ? PX : 0); setTime(curT);
  document.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', b.dataset.r === k));
}

// ---- the awake field: the shop's footprint, growing out over the street with the number of regulars
// the field's reach for n awake: through 0 → 0.4, 3 → 2.4, 10 → 6.5 (and on, slower); the shown value eases toward n
const awakeR = (n) => (n <= 3 ? 0.4 + (2.0 * n) / 3 : n <= 10 ? 2.4 + ((n - 3) * 4.1) / 7 : 6.5 + (n - 10) * 0.25);
let awakeN = +(q.get('a') ?? (EMBED ? 0 : 3)), awakeShown = awakeN, seep = 1, hide = 0;
function applyAwake() {   // hide: a patrol is passing, the shop pulls its colour back in
  const hx = (SX1 - SX0) / 2, hz = (SZ1 - SZ0) / 2, k = seep * (1 - 0.75 * hide);
  TU.uAwake.value.set((SX0 + SX1) / 2, (SZ0 + SZ1) / 2 + 0.3, hx * k, (hz + 0.3) * k);
  const R = awakeR(awakeShown);
  TU.uAwake2.value.set(R * seep * (1 - hide) - (1 - seep) * 3 - hide * 1.2, 0.22, 0.8 + R * 0.25, 1);   // closed: no colour at all
  document.querySelectorAll('[data-a]').forEach((b) => b.classList.toggle('on', +b.dataset.a === awakeN));
}

// ---- camera: an orthographic view down the 2:1-ish axis; each view frames a box of the model
const VIEWS = {
  full:    { yaw: 0.95, pitch: 0.5236, t: [0.4, 2.0, 0.0], fit: [17, 13.5] },
  counter: { yaw: 0.7, pitch: 0.26, t: [0.2, 1.3, 0.6], fit: [5.0, 3.6] },
  seats:   { yaw: 1.05, pitch: 0.55, t: [3.4, 1.2, -1.2], fit: [6, 4.6] },
  vend:    { yaw: 0.6, pitch: 0.4, t: [-3.6, 1.3, 1.5], fit: [5.5, 4.6] },
  kitchen: { yaw: 1.3, pitch: 0.38, t: [-0.3, 1.55, -2.6], fit: [4.8, 3.6] },
  roof:    { yaw: 0.9, pitch: 0.6, t: [-0.3, 5.0, -1.2], fit: [6, 5.5] },
  regular: { yaw: 0.9, pitch: 0.3, t: [2.85, 0.95, -3.1], fit: [2.3, 1.7] },   // the cast pilot, close
  barista: { yaw: 0.75, pitch: 0.22, t: [-0.15, 1.35, 0.2], fit: [2.2, 1.6] },
  loop:    { yaw: 0.95, pitch: 0.5236, t: [0.9, 2.1, -0.4], fit: [14.2, 11] },   // proto/loop: the shop a little larger, the road's far end cropped
};
const o = { ...VIEWS.full, zoom: 1 }, goal = { ...o };
let yawOff = 0, drag = null;
function setView(k) { Object.assign(goal, VIEWS[k], { zoom: 1 }); yawOff = 0; if (typeof pan !== 'undefined') pan.set(0, 0, 0); document.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === k)); }

// ---- the shutter opening: closed and grey until a tap, then it rolls up, the lights come on, the colour seeps out
let opening = q.get('beat') === '0' ? null : 0, openT = q.get('beat') === '0' ? 1 : 0;
const tap = document.getElementById('tap');
if (opening === null) tap.classList.add('off');
function startOpen() { if (opening === 0 || opening === null) { opening = performance.now(); tap.classList.add('off'); } }
// ---- the patrol: a drone comes down the street; the shop puts on its licensed skin and pulls its colour in
const PATROL = 12, EVERY = 90;   // standalone: a patrol every 90 s (the loop page sends its own, rarer)
let patrolAt = null, nextPatrol = EMBED ? Infinity : 14;
const freezeP = q.get('patrol') ? +q.get('patrol') : null, freezeTrain = q.get('train') ? +q.get('train') : null;
document.getElementById('patrol').onclick = () => { patrolAt = performance.now() / 1000; };
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const IDLE = [-4.3, 3.9, 2.7], SPOT = [1.4, 3.3, 3.5], EXIT = [7.8, 3.6, 3.1], ENTER = [-7.8, 3.9, 2.7];
function patrolState(t) {   // t: seconds into the patrol (null: idle)
  if (t === null) return { p: IDLE, d: 0, cone: 0, yaw: 0 };
  const e = (a, b) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
  let p = IDLE;
  if (t < 2.6) p = lerp3(IDLE, SPOT, e(0, 2.6));
  else if (t < 7.0) p = [SPOT[0] + Math.sin((t - 2.6) * 1.4) * 0.5, SPOT[1], SPOT[2]];
  else if (t < 9.4) p = lerp3(SPOT, EXIT, e(7.0, 9.4));
  else p = lerp3(ENTER, IDLE, e(9.4, PATROL));
  const d = e(0.6, 2.2) * (1 - e(7.2, 8.8));
  return { p, d, cone: e(2.4, 3.0) * (1 - e(6.6, 7.1)), yaw: e(2.2, 2.8) * (1 - e(6.8, 7.4)) };
}
document.getElementById('shut').onclick = () => { openT = 0; opening = 0; tap.classList.remove('off'); };
// ---- looking closer: pinch (or the wheel) zooms toward the fingers / cursor; one finger turns the shop at the whole-
// shop zoom and pans once zoomed in; two fingers twist to turn at any zoom (desktop: right- or shift-drag turns);
// a double tap zooms in on that spot, or back out to the whole shop facing the default way.
// The turn is kept to where the cutaway still reads: from straight onto the street front (yaw 0) round to past the
// open side (yaw ~2.1); further on, the back wall hides the room.
const ZMIN = 0.85, ZMAX = 4.5, YAW_LO = -0.95, YAW_HI = 1.15;   // yawOff range around the view's own yaw (0.95)
const pan = V(0, 0, 0);   // world offset of what the screen centre looks at
const ptrs = new Map();
let pinch = null, lastTap = 0;
const camR = () => V(1, 0, 0).applyQuaternion(cam.quaternion), camU = () => V(0, 1, 0).applyQuaternion(cam.quaternion);
const baseHH = () => Math.max(o.fit[1] / 2, o.fit[0] / (2 * (innerWidth / innerHeight)));   // half height at zoom 1
const wpp = (z) => (2 * baseHH() / z) / innerHeight;   // world metres per CSS px
const turn = (d) => { yawOff = Math.max(YAW_LO, Math.min(YAW_HI, yawOff + d)); };
function clampPan() {   // keep the centre over the diorama
  pan.x = Math.max(-7.5, Math.min(7.5, pan.x)); pan.z = Math.max(-6, Math.min(6, pan.z)); pan.y = Math.max(-2, Math.min(4, pan.y));
}
function panPx(dx, dy) { const w = wpp(o.zoom); pan.addScaledVector(camR(), -dx * w).addScaledVector(camU(), dy * w); clampPan(); }
function zoomAt(z, sx, sy) {   // set the zoom, keeping the world point under (sx, sy) where it is
  z = Math.max(ZMIN, Math.min(ZMAX, z));
  const dx = sx - innerWidth / 2, dy = sy - innerHeight / 2, k = wpp(o.zoom) - wpp(z);
  pan.addScaledVector(camR(), dx * k).addScaledVector(camU(), -dy * k);
  o.zoom = goal.zoom = z; clampPan();
}
const twoF = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointerdown', (e) => {
  if (e.target.closest?.('#bar')) return;
  if (opening === 0 && !EMBED) { startOpen(); return; }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { pinch = { ...twoF(), z: o.zoom }; drag = null; }
  else if (ptrs.size === 1) {
    drag = { x: e.clientX, y: e.clientY, moved: 0, spin: e.button === 2 || e.shiftKey };
    const now = performance.now();
    if (now - lastTap < 300) {   // double tap: in on that spot, or back out to the whole shop
      if (o.zoom < 1.6) zoomAt(2.6, e.clientX, e.clientY); else { goal.zoom = 1; yawOff = 0; }
      lastTap = 0;
    } else lastTap = now;
  }
});
const lift = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) drag = null; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (pinch && ptrs.size >= 2) {
    const f = twoF();
    zoomAt(pinch.z * f.d / pinch.d, f.mx, f.my);
    panPx(f.mx - pinch.mx, f.my - pinch.my);   // two fingers also carry it
    let da = f.a - pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); turn(-da);   // and twist it round
    Object.assign(pinch, { mx: f.mx, my: f.my, a: f.a });
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 8) lastTap = 0;
  if (drag.spin || o.zoom <= 1.12) turn(dx * 0.006);   // the shop follows the finger: drag right, its near side goes right
  else panPx(dx, dy);
});
addEventListener('wheel', (e) => { zoomAt(o.zoom * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: true });
document.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => setMode(b.dataset.r)));
document.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => setTime(b.dataset.t)));
document.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => setView(b.dataset.v)));
document.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { awakeN = +b.dataset.a; applyAwake(); }));

function resize() { gl.setSize(innerWidth, innerHeight); pipe.setSize(innerWidth, innerHeight, DPR); }
addEventListener('resize', resize); resize();
setMode(mode); setView(q.get('v') || (EMBED ? 'loop' : 'full')); Object.assign(o, goal);

const hud = document.getElementById('hud');
const ease = (t) => t * t * (3 - 2 * t);
let last = performance.now(), paused = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (paused) { requestAnimationFrame(frame); return; }
  awakeShown += (awakeN - awakeShown) * (1 - Math.exp(-dt * 1.6));
  VB_U.uTime.value = now / 1000;
  // the opening: 0-1.4 s the shutter rolls up; 0.5-2.0 s the lights; 0.8-2.5 s the colour seeps out
  if (opening) openT = Math.min(1, (now - opening) / 2500);
  const s = (a, b) => ease(Math.min(1, Math.max(0, (openT * 2.5 - a) / (b - a))));
  shutter.scale.y = Math.max(0.03, 1 - s(0, 1.4)); shutter.visible = shutter.scale.y > 0.031;
  // the patrol (after the opening), the drone, the skin: the licensed-shop hologram shows only while the drone is here
  const sec = now / 1000;
  if (patrolAt === null && openT >= 1 && freezeP === null && sec > nextPatrol) patrolAt = sec;
  let pt = freezeP ?? (patrolAt === null ? null : sec - patrolAt);
  if (pt !== null && pt > PATROL && freezeP === null) { patrolAt = null; nextPatrol = sec + EVERY; pt = null; }
  const P = patrolState(pt);
  drone.position.set(P.p[0], P.p[1] + Math.sin(sec * 2.1) * 0.06, P.p[2]);
  drone.rotation.set(Math.sin(sec * 1.3) * 0.05, (1 - P.yaw) * -Math.PI / 2, 0);
  scan.visible = P.cone > 0.01; scanMat.uniforms.uAmt.value = P.cone;
  scan.position.copy(drone.position).y -= 0.06;
  scan.quaternion.setFromUnitVectors(V(0, -1, 0), V(Math.sin(sec * 1.4) * 0.25, -0.55, -1).normalize());
  hide = P.d;
  holoSkin.uniforms.uAmt.value = P.d;
  skin.visible = tank.visible = holoSkin.uniforms.uAmt.value > 0.01;
  pools(s(0.5, 2.0) * (1 - 0.45 * hide)); seep = s(0.8, 2.5); applyAwake();
  // the maglev: a train every 24 s, slowing into the station inside the Order block
  const tu = freezeTrain !== null ? null : (sec % 24) / 7;
  if (freezeTrain !== null) { train.visible = true; train.position.set(freezeTrain, MY + 0.06, MZC); }
  else { train.visible = tu < 1; train.position.set(6.8 - 17.5 * (1 - Math.pow(1 - Math.min(1, tu), 2.2)), MY + 0.06, MZC); }
  // camera: ease toward the goal view
  const k = 1 - Math.exp(-dt * 6);
  for (const key of ['yaw', 'pitch', 'zoom']) o[key] += (goal[key] - o[key]) * k;
  for (let i = 0; i < 3; i++) o.t[i] += (goal.t[i] - o.t[i]) * k;
  for (let i = 0; i < 2; i++) o.fit[i] += (goal.fit[i] - o.fit[i]) * k;
  const aw = innerWidth / innerHeight, hh = Math.max(o.fit[1] / 2, o.fit[0] / (2 * aw)) / o.zoom;
  Object.assign(cam, { left: -hh * aw, right: hh * aw, top: hh, bottom: -hh }); cam.updateProjectionMatrix();
  const yaw = o.yaw + yawOff, dir = V(Math.sin(yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(yaw) * Math.cos(o.pitch));
  if (goal.zoom <= 1 && !ptrs.size) pan.multiplyScalar(1 - k);   // zoomed back out: drift home
  const ctr = V(...o.t).add(pan);   // turning spins round what the screen centre looks at
  cam.position.copy(ctr).addScaledVector(dir, 200); cam.lookAt(ctr);
  pipe.focus.copy(ctr);
  castFrame(dt, sec);
  pipe.render(CENTRE);
  hud.innerHTML = `飲料店 · 店面盆景 v3<br><b>${shop.tris | 0}</b> 三角形 · <b>4</b> mesh · 建模 <b>${buildMs.toFixed(0)}</b> ms`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (EMBED) {
  addEventListener('message', (e) => {
    const m = e.data || {};
    if (m.cmd === 'open') startOpen();
    else if (m.cmd === 'awake') awakeN = m.n;
    else if (m.cmd === 'cast') Object.assign(castShow, m.show);
    else if (m.cmd === 'view') setView(m.v);
    else if (m.cmd === 'patrol') patrolAt = performance.now() / 1000;
    else if (m.cmd === 'pause') { paused = !!m.on; last = performance.now(); }
  });
  parent.postMessage({ type: 'ready', who: 'shop' }, '*');
}
window.__shop = { pipe, scene, setView, setTime, setMode, POOLS, setYaw: (v) => { yawOff = v; }, goal, pan, open: () => { openT = 1; opening = null; tap.classList.add('off'); } };
