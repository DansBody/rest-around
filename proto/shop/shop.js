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
import { mergeVertices } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';

const q = new URLSearchParams(location.search);
// ?embed=1: inside proto/loop. No button bar or HUD, no patrol of its own, the cast hidden until the loop shows them;
// the parent drives it with postMessage {cmd: open | awake n | cast {sit, counter} | view v | patrol | pause on |
// guests list}, and hears {type: 'guest', no} when a guest in line is tapped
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
const CARD_POLY = [[0.016, 0.06], [0.968, 0.02], [0.992, 0.9], [0.6, 0.97], [0.023, 0.94]];   // a torn piece of board (0..1, y down)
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
  // 2026-12-09 the shabby start: what an empty warehouse has before the player buys anything
  // the shabby start's hand-made signs. A torn piece of corrugated board: kraft fibres, the flutes showing faintly
  // through the liner and raw along the torn bottom edge, a crease, a faded print from what it used to be, masking
  // tape with its translucent ends
  let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const card = (px, py, w, h, seed) => {
    rs = seed;
    const P = CARD_POLY.map(([u, t]) => [px + u * w, py + t * h]), edge = [];
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let k = 0; k < n; k++) edge.push([a[0] + ((b[0] - a[0]) * k) / n + (rnd() - 0.5) * 2.4, a[1] + ((b[1] - a[1]) * k) / n + (rnd() - 0.5) * 2.4]); });
    x.save(); x.beginPath(); edge.forEach(([ex, ey], i) => (i ? x.lineTo(ex, ey) : x.moveTo(ex, ey))); x.closePath();
    x.fillStyle = '#B98F5A'; x.fill(); x.clip();
    for (let k = px + 2; k < px + w; k += 5) { x.fillStyle = 'rgba(120,84,44,0.09)'; x.fillRect(k, py, 2, h); }   // the flutes under the liner
    for (let i = 0; i < w * h * 0.02; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(110,75,40,0.2)' : 'rgba(230,196,146,0.25)'; x.fillRect(px + rnd() * w, py + rnd() * h, 1 + rnd() * 3, 1); }
    x.fillStyle = 'rgba(80,55,28,0.22)'; x.fillRect(px + w * 0.47, py, 2, h); x.fillStyle = 'rgba(236,206,160,0.3)'; x.fillRect(px + w * 0.47 + 2, py, 1, h);   // the crease
    x.strokeStyle = 'rgba(70,90,120,0.18)'; x.lineWidth = 2; x.strokeRect(px + w - 52, py + 10, 34, 24);   // the old print: an arrow pair, faded
    x.fillStyle = 'rgba(70,90,120,0.18)'; for (const ax of [px + w - 43, px + w - 28]) { x.beginPath(); x.moveTo(ax, py + 14); x.lineTo(ax + 5, py + 21); x.lineTo(ax - 5, py + 21); x.fill(); x.fillRect(ax - 1.5, py + 21, 3, 9); }
    const bl = P[4], br = P[3], bb = P[2];   // the torn bottom: the liner peeled back, the flutes bare
    for (const [a, b] of [[bl, br], [br, bb]]) {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
      x.strokeStyle = 'rgba(120,85,45,0.75)'; x.lineWidth = 1.2;
      for (let k = 0; k < n; k++) { const t = k / n, cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t - 4; if (rnd() < 0.7) { x.beginPath(); x.arc(cx, cy, 2, Math.PI, 0); x.stroke(); } }
    }
    x.restore();
    for (const [tx, ty, r] of [[px + 4, py + 6, -0.6], [px + w - 14, py + 6, 0.5], [px + w - 6, py + h - 14, -0.4]]) {   // masking tape
      x.save(); x.translate(tx, ty); x.rotate(r);
      x.fillStyle = 'rgba(236,226,190,0.9)'; x.beginPath(); x.moveTo(-15, -5); for (let k = -15; k <= 15; k += 3) x.lineTo(k, -5 - rnd() * 1.5); x.lineTo(15, 5); for (let k = 15; k >= -15; k -= 3) x.lineTo(k, 5 + rnd() * 1.5); x.fill();
      x.fillStyle = 'rgba(200,186,140,0.5)'; x.fillRect(-15, -1, 30, 1); x.restore();
    }
  };
  const marker = (s, cx, cy, size, col = '#1E1A17', rot = 0) => {   // a felt marker: the ink bleeds a little, the strokes go over twice
    x.save(); x.translate(cx, cy); x.rotate(rot); x.shadowColor = col; x.shadowBlur = 1.2;
    x.globalAlpha = 0.55; T(s, 0.8, 0.6, size, col, 900); x.globalAlpha = 1; T(s, 0, 0, size, col, 900); x.restore();
  };
  cell('cardsign', 0, 640, 256, 96, (px, py) => {
    card(px, py, 256, 96, 7);
    marker('飲料', px + 82, py + 50, 40, '#1E1A17', -0.04); marker('→', px + 186, py + 48, 44, '#C8423A', 0.05);
    marker('手作', px + 150, py + 76, 14, '#5E7330', -0.06);
  });
  cell('cardmenu', 256, 640, 192, 128, (px, py) => {
    card(px, py, 192, 128, 11);
    marker('抹茶拿鐵', px + 76, py + 36, 23, '#1E1A17', -0.03); marker('4500', px + 154, py + 38, 18, '#5E7330');
    marker('草莓牛奶', px + 76, py + 72, 23, '#1E1A17', 0.02); marker('5500', px + 154, py + 64, 14, '#8C847A');
    x.strokeStyle = '#C8423A'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 136, py + 66); x.lineTo(px + 172, py + 62); x.stroke();   // the price, corrected
    marker('5000', px + 156, py + 82, 18, '#C8423A', -0.05);
    marker('今天有開 :)', px + 90, py + 108, 15, '#5A4A3A', -0.02);
    x.strokeStyle = '#5E7330'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 26, py + 52); x.lineTo(px + 128, py + 54); x.stroke();
  });
  cell('graffiti', 448, 640, 384, 128, (px, py) => {   // the grey wall's layers: a torn old poster, somebody's tag over it with
    // its outline and drips, overspray, a stencil arrow, the landlord's notice taped up and crossed out
    rs = 23; x.lineCap = 'round'; x.lineJoin = 'round';
    x.save(); x.translate(px + 120, py + 62); x.rotate(-0.05);   // the old poster, mostly torn away, its paste stain round it
    x.fillStyle = 'rgba(80,80,76,0.18)'; x.fillRect(-70, -48, 140, 96);
    x.fillStyle = 'rgba(232,226,210,0.85)'; x.beginPath(); x.moveTo(-70, -48); x.lineTo(10, -48); x.lineTo(-6, -20); x.lineTo(18, 4); x.lineTo(-20, 22); x.lineTo(-10, 48); x.lineTo(-70, 48); x.closePath(); x.fill();
    x.fillStyle = 'rgba(196,90,74,0.55)'; x.fillRect(-64, -42, 54, 16); x.fillStyle = 'rgba(80,80,80,0.4)'; for (let i = 0; i < 5; i++) x.fillRect(-64, -18 + i * 9, 40 - (i % 2) * 14, 3);
    x.fillStyle = 'rgba(70,70,70,0.25)'; x.beginPath(); x.moveTo(10, -48); x.lineTo(28, -48); x.lineTo(16, -30); x.closePath(); x.fill(); x.restore();
    const tag = () => { x.beginPath(); x.moveTo(px + 30, py + 90); x.bezierCurveTo(px + 60, py + 10, px + 90, py + 110, px + 120, py + 40); x.bezierCurveTo(px + 140, py + 10, px + 170, py + 100, px + 200, py + 60); x.quadraticCurveTo(px + 214, py + 44, px + 226, py + 58); };
    x.strokeStyle = 'rgba(30,34,44,0.85)'; x.lineWidth = 20; tag(); x.stroke();   // its outline
    x.strokeStyle = 'rgba(78,104,140,0.95)'; x.lineWidth = 13; tag(); x.stroke();
    x.strokeStyle = 'rgba(160,190,220,0.6)'; x.lineWidth = 3; x.save(); x.translate(-2, -3); tag(); x.stroke(); x.restore();   // its shine
    x.fillStyle = 'rgba(78,104,140,0.95)'; for (const [dx, L] of [[48, 22], [92, 14], [126, 30], [170, 18], [204, 12]]) { x.fillRect(px + dx - 1.5, py + 70, 3, L); x.beginPath(); x.arc(px + dx, py + 70 + L, 2.6, 0, Math.PI * 2); x.fill(); }
    for (let i = 0; i < 160; i++) { const a = rnd() * Math.PI * 2, r = 20 + rnd() * 26; x.fillStyle = 'rgba(78,104,140,0.35)'; x.fillRect(px + 130 + Math.cos(a) * r * 3.2, py + 60 + Math.sin(a) * r, 1.2, 1.2); }   // overspray
    x.strokeStyle = 'rgba(200,80,70,0.75)'; x.lineWidth = 7; x.beginPath(); x.moveTo(px + 40, py + 108); x.quadraticCurveTo(px + 130, py + 100, px + 218, py + 104); x.stroke();
    x.fillStyle = 'rgba(40,40,40,0.55)'; x.beginPath(); x.moveTo(px + 10, py + 22); x.lineTo(px + 30, py + 22); x.lineTo(px + 30, py + 14); x.lineTo(px + 44, py + 28); x.lineTo(px + 30, py + 42); x.lineTo(px + 30, py + 34); x.lineTo(px + 10, py + 34); x.closePath(); x.fill();   // a stencil arrow
    x.save(); x.translate(px + 304, py + 64); x.rotate(0.04);   // the notice: paper, ruled, a torn corner, tape, sprayed out
    x.fillStyle = 'rgba(70,70,70,0.25)'; x.fillRect(-50, -38, 104, 82);
    x.fillStyle = '#ECE8DE'; x.beginPath(); x.moveTo(-52, -42); x.lineTo(52, -42); x.lineTo(52, 30); x.lineTo(36, 42); x.lineTo(-52, 42); x.closePath(); x.fill();
    x.fillStyle = '#CFC9BB'; x.beginPath(); x.moveTo(52, 30); x.lineTo(36, 42); x.lineTo(40, 30); x.closePath(); x.fill();
    T('出租', 0, -16, 28, 'rgba(60,60,60,0.92)', 900); T('FOR LEASE', 0, 12, 13, 'rgba(60,60,60,0.92)', 900, FONT);
    x.fillStyle = 'rgba(60,60,60,0.5)'; for (let i = 0; i < 3; i++) x.fillRect(-36, 22 + i * 5, i === 2 ? 40 : 72, 1.6);
    x.fillStyle = 'rgba(236,226,190,0.85)'; for (const [tx, ty, r] of [[-50, -40, -0.7], [50, -40, 0.7]]) { x.save(); x.translate(tx, ty); x.rotate(r); x.fillRect(-11, -4, 22, 8); x.restore(); }
    x.restore();
    x.strokeStyle = 'rgba(30,30,30,0.85)'; x.lineWidth = 6; x.beginPath(); x.moveTo(px + 246, py + 18); x.lineTo(px + 360, py + 110); x.moveTo(px + 360, py + 18); x.lineTo(px + 246, py + 110); x.stroke();
    x.fillStyle = 'rgba(30,30,30,0.85)'; for (const [dx, L] of [[px + 250, 12], [px + 356, 9]]) { x.fillRect(dx - 1.5, py + 110, 3, L); x.beginPath(); x.arc(dx, py + 110 + L, 2.4, 0, Math.PI * 2); x.fill(); }
  });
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

// What the player can buy (proto/loop sends the list; the standalone page shows it all unless ?decor=none or a,b,c).
// Without them the shop is a disused warehouse: a bare slab, grey block walls with damp, a door on two drums for a
// counter, bare bulbs, a pallet table, junk, a cardboard sign. Each id swaps one part of it for the finished shop.
const DECOR = ['clean', 'wall', 'floor', 'facade', 'sign', 'awning', 'porch', 'counter', 'shelf', 'lights', 'plants', 'table', 'window', 'cup'];
function buildShop(own = new Set(DECOR)) {
  const has = (k) => own.has(k);
  let v = new VB();
  // 2026-12-09 the moving parts: each is built into its own small VB (the helpers below all write to `v`, so part()
  // swaps it) and shown as its own mesh round a pivot, so the page can swing, spin or flicker it. opt.glow names how
  // its light moves (flicker, twinkle, chase); everything else stays in the one merged mesh.
  const anim = {};
  const part = (key, pivot, fn, opt = {}) => { const keep = v; v = new VB(); fn(); anim[key] = { vb: v, pivot, ...opt }; v = keep; };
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

  // ---- the shabby kit (2026-12-09). The start is poor, not crude: each stand-in is built the way the real thing is
  // made (sawn boards and their nails, drums with chimes and rolling hoops, crates with slats), only old and worn.
  // Anything random comes from a fixed hash, so a rebuild after a purchase leaves every carton where it was.
  const hsh = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const at = (m, x, y, z, ry = 0, rx = 0, rz = 0) => m.clone().multiply(M(x, y, z, ry, rx, rz));
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const V2 = (p) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = (pos) => {   // raw triangles -> a geometry the merge accepts (flat normals, empty uvs)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
  };
  const smooth = (g) => {   // weld a deformed lathe / sphere so its normals run smooth over the seam
    g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g;
  };
  // a sawn board: length along x, width y, thickness z (the grain runs along x); a small chamfer catches the light
  const board = (m, L, w, t, c, o = {}) => geo(RB(L, w, t, Math.min(0.005, t * 0.3), 1), c, m, { t: S.WOOD, ...o });
  const nail = (m, x, y, z) => geo(new THREE.BoxGeometry(0.013, 0.013, 0.005), '#3B3734', at(m, x, y, z));   // a head on the +z face
  const bx2 = (m, x0, x1, y0, y1, z0, z1, c, o = {}) => geo(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), c, at(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), o);
  // a flat strip along a polyline, ws[i] wide at pts[i], in the xy plane of m facing +z (cracks, rust runs)
  const ribbon = (pts, ws, c, m, o = {}) => {
    const sd = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * ws[i] / 2, dx / l * ws[i] / 2]; });
    const P = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], [sx, sy] = sd[i], [tx, ty] = sd[i + 1];
      P.push(ax - sx, ay - sy, 0, bx - tx, by - ty, 0, bx + tx, by + ty, 0, ax - sx, ay - sy, 0, bx + tx, by + ty, 0, ax + sx, ay + sy, 0);
    }
    geo(tris(P), c, m, o);
  };
  // a crack: a zigzag that wanders off its heading, open where it starts and closing to a hair, a branch or two
  const crack = (m, x, y, a0, L, w, sd, c = '#55524C', depth = 0) => {
    const n = Math.max(4, Math.round(L / 0.045)), pts = [[x, y]], ws = [w];
    let a = a0;
    for (let i = 1; i <= n; i++) {
      a = a0 * 0.35 + (a + (hsh(sd * 17 + i) - 0.5) * 1.3) * 0.65;
      const s = (L / n) * (0.7 + 0.6 * hsh(sd * 5 + i * 3));
      pts.push([pts[i - 1][0] + Math.cos(a) * s, pts[i - 1][1] + Math.sin(a) * s]); ws.push(w * Math.pow(1 - i / n, 0.9) + 0.0012);
      if (depth < 1 && (i === Math.round(n * 0.3) || i === Math.round(n * 0.62)) && hsh(sd * 3 + i) > 0.2)
        crack(m, pts[i][0], pts[i][1], a + (hsh(sd + i) > 0.5 ? 0.75 : -0.75), L * 0.38, ws[i] * 0.75, sd * 7 + i, c, depth + 1);
    }
    ribbon(pts, ws, c, m);
  };
  // render knocked off a wall: bricks in running bond inside a jagged hole, mortar between, and the broken render
  // round it: a sheer lighter edge (the fresh break) sloping back into the wall. m: +z out of the wall.
  const BRICK = ['#9C6550', '#8C5845', '#A87561', '#94604E'];
  const clipRect = (P, x0, y0, x1, y1) => {
    const cut = (P, inside, at) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = inside(a); if (ia) o.push(a); if (ia !== inside(b)) o.push(at(a, b)); } return o; };
    const lx = (v) => (a, b) => [v, a[1] + ((v - a[0]) / (b[0] - a[0])) * (b[1] - a[1])], ly = (v) => (a, b) => [a[0] + ((v - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), v];
    for (const [f, k] of [[(p) => p[0] >= x0, lx(x0)], [(p) => p[0] <= x1, lx(x1)], [(p) => p[1] >= y0, ly(y0)], [(p) => p[1] <= y1, ly(y1)]]) { if (P.length) P = cut(P, f, k); }
    return P;
  };
  const scar = (m, rx, ry, sd, wallC) => {
    const n = 16, hole = [], lip = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, j = 0.72 + 0.42 * hsh(sd * 13 + i), k = j + 0.14 + 0.26 * hsh(sd * 29 + i);
      hole.push([Math.cos(a) * rx * j, Math.sin(a) * ry * j]); lip.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
    }
    ext(new THREE.Shape(V2(hole)), 0.003, '#8E867C', m, { seg: 1 });   // the mortar bed
    const bw = 0.2, bh = 0.066, gp = 0.012, R = Math.ceil((ry * 1.2) / bh), Cc = Math.ceil((rx * 1.2) / bw) + 1;
    for (let r = -R; r <= R; r++) for (let c = -Cc; c <= Cc; c++) {
      const x0 = c * bw + (r & 1) * bw * 0.5 + gp / 2, y0 = r * bh + gp / 2;
      const p = clipRect(hole, x0, y0, x0 + bw - gp, y0 + bh - gp);
      if (p.length >= 3) ext(new THREE.Shape(V2(p)), 0.009, BRICK[Math.floor(hsh(sd + r * 7.1 + c * 3.3) * 4)], m, { seg: 1, t: S.CONC });
    }
    const pos = [], ring = (A, za, B, zb, out) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(...A[i], za, ...A[j], za, ...B[j], zb, ...A[i], za, ...B[j], zb, ...B[i], zb); } };
    ring(lip, 0.0, hole, 0.02, pos); geo(tris(pos), wallC, m);
    const brk = []; ring(hole, 0.02, hole, 0.004, brk); geo(tris(brk), '#CDC9C0', m);   // the break shows the render's pale core
  };
  // a 200-litre steel drum: rolled chimes top and bottom, two rolling hoops, the lid sunk in the top chime with its two
  // hex bungs, a dent; paint flaking to rust, and what it held run down the side (the side the camera sees)
  const drum = (x, z, y0, h, r, c, sd, rustC = '#8E5A3A') => {
    const P = [[0.001, 0.004], [r * 0.97, 0], [r * 1.025, 0.014], [r * 1.025, 0.032], [r, 0.042]];
    for (const hy of [h * 0.34, h * 0.66]) P.push([r, hy - 0.03], [r * 1.032, hy - 0.01], [r * 1.032, hy + 0.01], [r, hy + 0.03]);
    P.push([r, h - 0.042], [r * 1.025, h - 0.032], [r * 1.025, h - 0.012], [r * 0.985, h], [r * 0.95, h - 0.014], [0.001, h - 0.018]);
    let g = new THREE.LatheGeometry(V2(P), 18);
    const da = 0.4 + hsh(sd) * 1.2, dy = h * (0.45 + 0.12 * hsh(sd + 1)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {   // a dent, pushed in where something hit it
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
      if (Math.hypot(X, Z) < r * 0.9) continue;
      let d = Math.atan2(X, Z) - da; d = Math.atan2(Math.sin(d), Math.cos(d));
      const f = Math.max(0, 1 - (d * d) / 0.16 - (Y - dy) ** 2 / 0.012);
      if (f > 0) { const k = 1 - 0.075 * f * f; p.setX(i, X * k); p.setZ(i, Z * k); }
    }
    g = smooth(g);
    geo(g, c, M(x, y0, z), { t: S.STEEL });
    const lid = y0 + h - 0.018;
    for (const [a, rb, rr] of [[da + 2.4, r * 0.62, 0.034], [da + 2.4 + Math.PI, r * 0.64, 0.022]]) geo(new THREE.CylinderGeometry(rr, rr, 0.014, 6), shade(c, 0.78), M(x + Math.sin(a) * rb, lid + 0.007, z + Math.cos(a) * rb), { t: S.STEEL });
    for (let i = 0; i < 6; i++) {   // the paint has flaked to rust in patches
      const th = -0.4 + 2.6 * hsh(sd * 3 + i), ph = 0.04 + 0.1 * hsh(sd * 7 + i), py = y0 + 0.07 + (h - 0.16) * hsh(sd * 11 + i);
      geo(new THREE.CylinderGeometry(r + 0.003, r + 0.003, ph, 3, 1, true, th, 0.18 + 0.3 * hsh(sd + i * 5)), rustC, M(x, py, z));
    }
    for (let i = 0; i < 3; i++) {   // runs from the lid down the side, a drop at the end of each
      const th = 0.3 + 1.3 * hsh(sd * 13 + i), L = 0.08 + 0.22 * hsh(sd * 19 + i), rr = r * 1.026 + 0.002;
      geo(new THREE.CylinderGeometry(rr, rr, L, 1, 1, true, th, 0.045), '#3E3631', M(x, y0 + h - 0.012 - L / 2, z));
      geo(new THREE.SphereGeometry(0.011, 5, 3), '#3E3631', M(x + Math.sin(th + 0.022) * rr, y0 + h - 0.014 - L, z + Math.cos(th + 0.022) * rr));
    }
  };
  // a corrugated carton: soft edges, the flaps' seam taped shut and the tape run down the ends; or opened, the four
  // flaps splayed and the dark inside showing
  const carton = (x, y, z, ry, w, h, d, c, open, sd) => {
    const m = M(x, y + h / 2, z, ry), tape = '#D9CFA8';
    geo(RB(w, h, d, 0.012, 1), c, m);
    if (!open) {
      bx2(m, -w / 2, w / 2, h / 2 - 0.001, h / 2 + 0.002, -0.003, 0.003, shade(c, 0.62));   // where the flaps meet
      bx2(m, -w / 2 - 0.003, w / 2 + 0.003, h / 2, h / 2 + 0.004, -0.026, 0.026, tape);
      for (const s of [-1, 1]) bx2(m, s * (w / 2), s * (w / 2 + 0.004), h / 2 - 0.08 - 0.04 * hsh(sd + s), h / 2 + 0.004, -0.026, 0.026, tape);
    } else {
      bx2(m, -w / 2 + 0.012, w / 2 - 0.012, h / 2 - 0.004, h / 2 + 0.002, -d / 2 + 0.012, d / 2 - 0.012, '#4E3E2C');   // the inside, in shadow
      for (const s of [-1, 1]) {   // long flaps hinge on the long top edges, short ones on the ends
        const a1 = 0.35 + 0.8 * hsh(sd * 3 + s), a2 = 0.5 + 0.9 * hsh(sd * 5 + s);
        geo(new THREE.BoxGeometry(w * 0.97, 0.005, d / 2), shade(c, 1.05), at(m, 0, h / 2, (s * d) / 2, 0, -s * a1).multiply(M(0, 0, (s * d) / 4)));
        geo(new THREE.BoxGeometry(d / 2, 0.005, d * 0.94), shade(c, 0.95), at(m, (s * w) / 2, h / 2, 0, 0, 0, s * a2).multiply(M((s * d) / 4, 0, 0)));
      }
    }
  };
  // the board behind a cardboard decal: the same torn outline, a little inside it, with the board's thickness
  const cardBack = (m, w, h) => ext(new THREE.Shape(V2(CARD_POLY.map(([u, t]) => [(u - 0.5) * w * 0.985, (0.5 - t) * h * 0.985]))), 0.011, '#9A7446', at(m, 0, 0, -0.0125), { seg: 1 });
  // a bin bag: heavy at the bottom, gathered into a neck, the folds running up to it, the two ears of the knot
  const bag = (x, z, r, c, sd, ry = 0) => {
    let g = new THREE.SphereGeometry(r, 12, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
      const t = Y / r, a = Math.atan2(Z, X);
      const sag = 1 + 0.16 * Math.max(0, 1 - (t + 0.35) ** 2 * 2.2);   // the weight settles low
      const fold = 1 - 0.09 * Math.max(0, Math.sin(a * 5 + sd * 2)) * Math.max(0, t + 0.1);   // pleats toward the neck
      const neck = t > 0.45 ? 1 - ((t - 0.45) / 0.55) * 0.78 : 1;
      const lump = 1 + 0.06 * Math.sin(X * 19 + sd) * Math.cos(Z * 17 - sd);
      const k = sag * fold * neck * lump;
      X *= k; Z *= k * 0.9; Y = Math.max(Y, -r * 0.62) + (t > 0.45 ? (t - 0.45) * r * 0.5 : 0);
      p.setXYZ(i, X, Y, Z);
    }
    g = smooth(g);
    const m = M(x, 0.12 + r * 0.62, z, ry);
    geo(g, c, m);
    const top = r * 1.27;
    geo(new THREE.CylinderGeometry(r * 0.07, r * 0.16, r * 0.22, 6), c, at(m, 0, top - r * 0.08, 0));   // the gathered neck
    geo(new THREE.IcosahedronGeometry(r * 0.12, 0), c, at(m, 0, top + r * 0.05, 0));   // the knot
    for (const s of [-1, 1]) { const e = new THREE.ConeGeometry(r * 0.09, r * 0.4, 4); e.scale(1, 1, 0.35); geo(e, c, at(m, s * r * 0.15, top + r * 0.12, 0, 0, 0, -s * 1.0)); }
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
  const oatW = has('wall') ? { c: '#E8E0D2', t: S.PLASTER } : { c: '#A3A29C', t: S.PANEL };   // bare: grey block, damp
  if (has('floor')) box(SX0, SX1, 0, 0.12, SZ0, SZ1, C.plank, S.WOOD, { a: 0.2, b: 0 });   // the plank floor (raised one step)
  else {   // a bare slab: saw-cut joints, water stains with a tide line, oil, cracks that run from the joints
    box(SX0, SX1, 0, 0.12, SZ0, SZ1, '#9E9B93', S.CONC);
    const fl = (x, z, ry = 0) => FLAT(x, 0.1212, z, ry);
    for (const z of [-2.75, -1.3]) box(SX0 + 0.02, SX1 - 0.02, 0.12, 0.1215, z - 0.006, z + 0.006, '#6E6B65', 0, { r: 0 });   // saw cuts
    for (const x of [0.15, 2.0, 3.7]) box(x - 0.006, x + 0.006, 0.12, 0.1215, SZ0 + 0.2, SZ1 - 0.02, '#6E6B65', 0, { r: 0 });
    [[3.9, -0.4, 0.7, 0.4, 1], [0.6, -2.9, 0.9, 0.55, 2], [2.2, -1.8, 0.4, 0.3, 3], [-0.9, -0.6, 0.5, 0.3, 4]].forEach(([x, z, rx, rz, sd]) => {
      // the same concrete, a shade darker where it soaked in; the tide line a thin ring a touch darker still (as flat
      // colour they read as holes in the slab)
      ext(blob(rx * 1.08, rz * 1.1, 10, sd, 0.25), 0.002, '#8F8C84', FLAT(x, 0.1203, z), { seg: 4, t: S.CONC });   // the tide line where it dried
      ext(blob(rx, rz, 10, sd, 0.25), 0.003, '#99968E', FLAT(x, 0.1206, z), { seg: 4, t: S.CONC });
    });
    ext(blob(0.32, 0.22, 9, 6, 0.3), 0.003, '#7A776F', FLAT(1.25, 0.1207, -2.1), { seg: 4, t: S.CONC });   // an oil stain, darker where it pooled
    ext(blob(0.15, 0.1, 8, 7, 0.3), 0.003, '#6A665F', FLAT(1.3, 0.1213, -2.08), { seg: 4, t: S.CONC });
    crack(fl(0.15, -1.3), 0, 0, -0.5, 1.5, 0.014, 11, '#56534D');
    crack(fl(2.0, -2.75), 0, 0, 0.35, 1.1, 0.012, 12, '#56534D');
    crack(fl(3.7, -1.3), 0, 0, 2.6, 0.9, 0.011, 13, '#56534D');
    crack(fl(SX1 - 0.05, 0.4), 0, 0, Math.PI + 0.2, 0.7, 0.013, 14, '#56534D');
    for (const [x, z, s] of [[-1.55, 0.95, 0.16], [4.85, -4.0, 0.2]]) ext(blob(s, s * 0.7, 6, x, 0.35), 0.004, '#B3B0A8', FLAT(x, 0.1205, z), { seg: 1 });   // spalled corners
  }
  box(SX1 - 0.02, SX1 + 0.02, -0.25, 0.12, SZ0, SZ1, C.plinth);               // the cut's section line
  box(SX1 + 0.02, SX1 + 0.03, -0.05, 0.0, SZ0, SZ1, C.matcha);
  // back wall with its window (right half)
  // back wall with a round window (right half), like looking out through the bottom of a glass
  const WCX = 3.6, WCY = 1.9, WR = 0.78;
  { const bw = rr(SX0, 0.12, SX1, FH, 0); bw.holes.push(new THREE.Path().absarc(WCX, WCY, WR, 0, Math.PI * 2, true));
    ext(bw, IZ0 - SZ0, oatW.c, M(0, 0, SZ0), { t: oatW.t, a: 0.4, b: 0.2, seg: 28 });
    geo(new THREE.CircleGeometry(WR, 28), '#fff', M(WCX, WCY, SZ0 + 0.08), { t: S.WIN, a: 1, b: 1 });
    if (has('window')) {
      geo(new THREE.TorusGeometry(WR, 0.05, 6, 32), C.wood, M(WCX, WCY, IZ0 + 0.01));
      box(WCX - 0.02, WCX + 0.02, WCY - WR, WCY + WR, SZ0 + 0.08, SZ0 + 0.12, C.wood);
      box(WCX - WR, WCX + WR, WCY - 0.02, WCY + 0.02, SZ0 + 0.08, SZ0 + 0.12, C.wood);
    } else {   // boarded up: odd boards of odd lengths nailed across the hole, gaps between, a brace over them
      if (!has('wall')) {   // the render broke away round the old frame: a jagged rim, the brick showing at the edge
        const n = 28, K = [], P = (k, a) => [WCX + Math.cos(a) * WR * k, WCY + Math.sin(a) * WR * k];
        for (let i = 0; i < n; i++) K.push(1.05 + 0.1 * hsh(i * 3.7 + 1) + (i % 5 === 0 ? 0.1 : 0));
        const A = K.map((k, i) => P(k, (i / n) * Math.PI * 2)), B = K.map((k, i) => P(1.003, (i / n) * Math.PI * 2)), L = K.map((k, i) => P(k + 0.07, (i / n) * Math.PI * 2));
        const ring = (X, zx, Y, zy) => { const o = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.push(...X[i], zx, ...X[j], zx, ...Y[j], zy, ...X[i], zx, ...Y[j], zy, ...Y[i], zy); } return tris(o); };
        geo(ring(A, 0.003, B, 0.003), '#8E867C', M(0, 0, IZ0));                  // the mortar where the render's gone
        geo(ring(A, 0.016, A, 0.003), '#CDC9C0', M(0, 0, IZ0));       // the fresh break
        geo(ring(L, 0.0, A, 0.016), oatW.c, M(0, 0, IZ0));                       // the render, thinning back into the wall
        for (let i = 0; i < n; i++) if (K[i] > 1.11) { const a = (i / n) * Math.PI * 2; geo(new THREE.BoxGeometry(0.1, (K[i] - 1.03) * WR * 0.85, 0.009), BRICK[i % 4], M(...P((1.0 + K[i]) / 2, a), IZ0 + 0.004, 0, 0, a + Math.PI / 2)); }
      }
      const bz = IZ0 + 0.03, BD = [[0.52, 0.1, 1.95, 0.17, -0.06, '#8A7558'], [0.21, -0.05, 2.1, 0.2, 0.08, '#9C8566'], [-0.11, 0.03, 1.8, 0.15, -0.02, '#A08A68'], [-0.45, -0.09, 1.7, 0.19, 0.1, '#7E6A50']];
      BD.forEach(([dy, rz, L, w, dx, c], i) => {
        const m = M(WCX + dx, WCY + dy, bz + (i % 2) * 0.004, 0, 0, rz);
        board(m, L, w, 0.03, c);
        for (const e of [-1, 1]) for (const k of [-1, 1]) nail(m, e * (L / 2 - 0.08 - 0.03 * hsh(i * 4 + e)), k * w * 0.28, 0.017);
      });
      const bm = M(WCX - 0.05, WCY + 0.02, bz + 0.035, 0, 0, 1.05);   // the brace across the boards
      board(bm, 1.75, 0.12, 0.028, '#937C5C');
      for (const e of [-0.62, -0.22, 0.2, 0.6]) nail(bm, e, 0, 0.016);
    } }
  if (has('window')) ext(stadium(2.25, 0.3), 0.06, C.wood, FLAT(WCX, 1.0, IZ0 + 0.14), { seg: 8, t: S.WOOD });   // the sill as a plant shelf
  if (!has('wall')) {   // damp creeping up from the floor, plaster scars, a patch of bare brick
    const wet = (x, y, rx, ry, sd, onLeft) => ext(blob(rx, ry, 10, sd, 0.3), 0.004, '#8C8B84', onLeft ? M(IN0 + 0.004, y, x, Math.PI / 2) : M(x, y, IZ0 + 0.004), { seg: 4 });
    const tide = (x, y, rx, ry, sd, onLeft) => ext(blob(rx * 1.07, ry * 1.12, 10, sd, 0.3), 0.003, '#96958E', onLeft ? M(IN0 + 0.003, y, x, Math.PI / 2) : M(x, y, IZ0 + 0.003), { seg: 4 });
    for (const [x, y, rx, ry, sd, l] of [[-0.2, 0.45, 1.3, 0.38, 2], [2.6, 0.4, 0.8, 0.3, 5], [4.4, 2.9, 0.5, 0.35, 7], [-2.6, 0.5, 0.9, 0.42, 3, true], [-0.3, 2.6, 0.4, 0.3, 9, true]]) { tide(x, y, rx, ry, sd, l); wet(x, y, rx, ry, sd, l); }
    scar(M(1.05, 3.0, IZ0), 0.36, 0.24, 3, oatW.c);
    scar(M(4.55, 0.72, IZ0), 0.3, 0.2, 5, oatW.c);
    scar(M(IN0, 0.9, -3.55, Math.PI / 2), 0.28, 0.22, 8, oatW.c);
    crack(M(WCX - WR * 0.72, WCY - WR * 0.7, IZ0 + 0.002), 0, 0, -2.3, 0.9, 0.011, 21, '#5E5D58');   // from the window, as cracks go
    crack(M(WCX + WR * 0.75, WCY + WR * 0.66, IZ0 + 0.002), 0, 0, 0.75, 0.75, 0.01, 22, '#5E5D58');
    crack(M(-0.6, FH - 0.02, IZ0 + 0.002), 0, 0, -1.35, 1.1, 0.01, 23, '#5E5D58');
    crack(M(IN0 + 0.002, FH - 0.02, -0.6, Math.PI / 2), 0, 0, -1.9, 1.2, 0.01, 24, '#5E5D58');
  }
  box(SX1 - 0.02, SX1 + 0.01, 0.12, FH, SZ0, IZ0, C.plinth);   // section cap of the back wall
  // left wall: the Order block's wall, plastered warm inside
  box(SX0, IN0, 0.12, FH, IZ0, IZ1, oatW.c, oatW.t, { a: 0.4, b: 0.2 });
  // the street wall: piers, the header over the shutter, and past x = 3 a low wall cut down (the second cut)
  const dark = has('facade') ? '#5A4636' : '#7E8183';   // the street wall: a warm dark timber, not black (bare: grey render)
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
    if (!has('facade')) paint('graffiti', 1.9, 0.63, M(4.02, 0.5, SZ1 + 0.008));
  }
  box(3.0, SX1, 0.95, 1.0, IZ1 - 0.25, SZ1 + 0.06, C.wood, S.WOOD, { r: 0.025 });   // its top is a ledge: the window bar
  box(SX1 - 0.02, SX1 + 0.01, 0, 0.95, IZ1, SZ1, C.plinth);
  { const g = new THREE.CylinderGeometry(0.12, 0.12, OPEN1 - OPEN0 + 0.12, 14); g.rotateZ(Math.PI / 2);   // the shutter's drum: a roll
    geo(g, '#2A2D31', M((OPEN0 + OPEN1) / 2, 2.74, SZ1 + 0.15)); }
  for (const x of [OPEN0 - 0.07, OPEN1 + 0.07]) v.cyl(x, 2.6, 2.88, SZ1 + 0.15, 0.06, { c: '#2A2D31' }, 10);
  // milk running off the wall top, and off the window bar
  if (has('facade')) {
    ext(drips(SX0 - 0.02, 2.7, FH + 0.01, 0.13, [[-1.52, 0.5, 0.11], [-1.3, 0.24, 0.08], [-0.55, 0.06, 0.07], [0.9, 0.05, 0.08], [2.05, 0.07, 0.07], [2.45, 0.36, 0.1]]), 0.025, C.foam, M(0, 0, SZ1 + 0.005), { seg: 6 });
    ext(drips(3.25, SX1, 0.95, 0.05, [[3.55, 0.3, 0.1], [4.2, 0.14, 0.07], [4.7, 0.42, 0.11]]), 0.02, C.foam, M(0, 0, SZ1 + 0.005), { seg: 6 });
    paint('swash', 1.62, 0.3, M(4.02, 0.42, SZ1 + 0.008));   // a whisk stroke on the low wall
  } else {   // rust running down from the coping and from the bolts an older sign hung on; render knocked off a pier
    const run = (x, y, L, w, sd) => {   // a tapering run that wanders a little as it goes down, darker in its core
      const n = 8, pts = [], ws = [], core = [];
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x + Math.sin(t * 5 + sd) * 0.012, y - t * L]); ws.push(w * (1 - t * 0.75) * (0.85 + 0.3 * hsh(sd + i))); core.push(ws[i] * 0.4); }
      ribbon(pts, ws, '#A9805C', M(0, 0, SZ1 + 0.004)); ribbon(pts.slice(0, 5), core.slice(0, 5), '#946446', M(0, 0, SZ1 + 0.005));
    };
    for (const [x, L, w] of [[-1.45, 0.9, 0.05], [-0.35, 0.5, 0.04], [1.6, 0.7, 0.045], [2.4, 1.1, 0.05]]) run(x, FH - 0.01, L, w, x * 7);
    for (const [x, L] of [[3.5, 0.5], [4.6, 0.3]]) run(x, 0.94, L, 0.04, x * 5);   // the low wall's top
    for (const [x, y] of [[-0.75, 3.33], [-0.75, 2.92], [1.95, 3.33], [1.95, 2.92]]) {   // where the old sign was bolted: the stubs, the plugs, the rust
      geo(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 6), '#5C4A3E', M(x, y, SZ1 + 0.006, 0, Math.PI / 2), { t: S.STEEL });
      geo(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 5), '#6E5A4A', M(x, y, SZ1 + 0.03, 0, Math.PI / 2), { t: S.STEEL });
      run(x, y - 0.015, 0.22 + 0.2 * hsh(x + y), 0.03, x + y);
    }
    scar(M((SX0 + OPEN0) / 2, 1.95, SZ1 + 0.001), 0.17, 0.24, 31, dark);
    crack(M(0, 0, SZ1 + 0.003), 2.42, 2.35, 0.95, 0.8, 0.012, 32, '#55575A');   // from the arch's shoulders
    crack(M(0, 0, SZ1 + 0.003), -1.02, 2.35, 2.25, 0.6, 0.011, 33, '#55575A');
  }
  // the fascia: a stadium, like the side of a cup sleeve
  if (has('sign')) {
    ext(stadium(3.3, 0.46), 0.06, '#1E1814', M(0.68, 3.12, SZ1 + 0.01), { seg: 10 }, 0.012);
    paint('fascia', 2.9, 0.37, M(0.68, 3.12, SZ1 + 0.085), 0.55);
  } else part('cardsign', V(0.092, 3.285, SZ1 + 0.016), () => { const m = M(0.1, 3.08, SZ1 + 0.016, 0, 0, 0.04); cardBack(m, 1.1, 0.41); paint('cardsign', 1.1, 0.41, m); });   // a cardboard sign, taped along its top only: the wind lifts it
  if (has('facade')) {
    paint('mark', 0.42, 0.42, M((SX0 + OPEN0) / 2, 1.45, SZ1 + 0.005));   // the mark on the left pier
    paint('stickers', 0.36, 0.36, M((SX0 + OPEN0) / 2, 0.75, SZ1 + 0.006, 0, 0, 0.1));
  }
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
  if (has('counter')) {
    ext(stadium(1.45 - OPEN0 - 0.05, CD), CT - 0.12, C.wood, FLAT(CCX, 0.12, CCZ), { seg: 10, t: S.WOOD, b: 1 });   // a capsule counter
    for (let x = OPEN0 + 0.05 + CD / 2 + 0.06; x < 1.45 - CD / 2; x += 0.14) v.cyl(x, 0.2, CT - 0.08, CZ1, 0.035, { c: C.woodDk }, 6);   // reeded front
    ext(stadium(1.5 - OPEN0 - 0.02, CD + 0.15), 0.05, C.foam, FLAT(CCX, CT, CCZ + 0.025), { seg: 10 }, 0.01);
  } else {   // an old panelled door across two oil drums: stiles and rails, two fielded panels, the hinges still on
    // its edge, the knob and its rose on top; old cream paint hangs on in flakes
    drum(-0.75, CCZ, 0.12, CT - 0.14, 0.27, '#4C6A78', 1);
    drum(1.05, CCZ, 0.12, CT - 0.14, 0.27, '#8A5A3E', 2, '#6E4128');
    if (!has('floor')) for (const [x, sd] of [[-0.75, 3], [1.05, 4]]) ext(blob(0.36, 0.32, 9, sd, 0.2), 0.002, '#908D85', FLAT(x + 0.06, 0.1209, CCZ + 0.05), { seg: 4, t: S.CONC });   // the ring it left
    const x0 = OPEN0 + 0.1, x1 = 1.5, z0 = CZ0 - 0.02, z1 = CZ1 + 0.04, y0 = CT - 0.02, y1 = CT + 0.06, pc = '#A8916E', pd = '#9A8462';
    const sw = 0.11, rw = 0.13, xm = 0.2, W = { t: S.WOOD }, Wz = { t: S.WOOD, b: 1 };
    box(x0 + 0.01, x1 - 0.01, y0, y0 + 0.04, z0 + 0.01, z1 - 0.01, pd, S.WOOD, { r: 0 });   // the panels' level
    for (const [a, b] of [[z0, z0 + sw], [z1 - sw, z1]]) box(x0, x1, y0, y1, a, b, pc, S.WOOD, { r: 0.008 });   // stiles
    for (const [a, b] of [[x0 + 0.004, x0 + rw], [xm - rw / 2, xm + rw / 2], [x1 - rw, x1 - 0.004]]) box(a, b, y0, y1 - 0.002, z0 + sw - 0.004, z1 - sw + 0.004, pc, 0, { r: 0.006, ...Wz });   // rails
    for (const [a, b] of [[x0 + rw, xm - rw / 2], [xm + rw / 2, x1 - rw]]) {   // the fielded panels: a raised middle, bevelled down to the frame
      box(a + 0.045, b - 0.045, y0 + 0.04, y1 - 0.022, z0 + sw + 0.045, z1 - sw - 0.045, pd, 0, { r: 0.012, rs: 1, ...W });
    }
    for (let i = 0; i < 7; i++) {   // the last of the cream paint
      const fx = x0 + 0.1 + (x1 - x0 - 0.2) * hsh(i * 3 + 40), fz = hsh(i + 41) > 0.5 ? z1 - sw / 2 : z0 + sw / 2;
      ext(blob(0.03 + 0.04 * hsh(i + 42), 0.02 + 0.02 * hsh(i + 43), 6, i + 44, 0.45), 0.002, '#D3C8AC', FLAT(fx, y1, fz, hsh(i) * 3), { seg: 1 });
    }
    for (const hx of [x0 + 0.28, xm - 0.25, x1 - 0.3]) {   // hinges on the street edge: two leaves, the knuckle, the screws
      box(hx - 0.045, hx + 0.045, y0 + 0.012, y1 - 0.012, z1, z1 + 0.004, '#77706A', S.STEEL, { r: 0 });
      geo(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), '#77706A', M(hx, (y0 + y1) / 2, z1 + 0.007, 0, 0, Math.PI / 2), { t: S.STEEL });
      for (const sx of [-0.025, 0.025]) geo(new THREE.CylinderGeometry(0.005, 0.005, 0.003, 6), '#4F4A45', M(hx + sx, (y0 + y1) / 2 - 0.016, z1 + 0.005, 0, Math.PI / 2));
    }
    const kz = z0 + 0.06;   // the knob, on the latch side: a rose, a neck, the knob; the keyhole plate under it
    v.cyl(xm, y1, y1 + 0.008, kz, 0.028, { c: '#B39444', t: S.STEEL }, 10);
    v.cyl(xm, y1 + 0.008, y1 + 0.03, kz, 0.009, { c: '#B39444', t: S.STEEL }, 6);
    { const k = new THREE.SphereGeometry(0.026, 10, 6); k.scale(1, 0.8, 1); geo(k, '#C9A646', M(xm, y1 + 0.045, kz), { t: S.STEEL }); }
    box(xm + 0.07, xm + 0.13, y1, y1 + 0.003, kz - 0.016, kz + 0.016, '#B39444', 0, { r: 0 });
    box(xm + 0.09, xm + 0.11, y1 + 0.003, y1 + 0.004, kz - 0.004, kz + 0.004, '#2A2622', 0, { r: 0 });
    box(xm - 0.04, xm + 0.04, (y0 + y1) / 2 - 0.012, (y0 + y1) / 2 + 0.012, z0 - 0.004, z0, '#B39444', 0, { r: 0 });   // the latch plate on its edge
  }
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
  if (has('wall')) box(BCX0 - 0.08, BCX1 + 0.08, BT2 + 0.05, 2.32, IZ0, IZ0 + 0.012, '#DCE7DF', S.TILE, { a: 0.15, b: 0.075, r: 0 });   // a tiled splashback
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
  if (has('shelf')) {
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
  } else {   // a bolted slotted-angle rack beside the machine: L uprights punched with holes, sheet shelves with angle
    // lips, corner gussets and their bolts, X braces at the back and the ends; cartons, tape, a paint tin on it.
    // The menu is a piece of cardboard taped to the wall.
    const sc = '#A3A8AB', sd = '#7E8488', rx0 = 0.12, rx1 = 1.84, rz0 = BZ + 0.012, rz1 = BZ + 0.34, ry0 = bt, ry1 = 2.66, SH = [1.62, 2.08, 2.54];
    for (const [ux, sx] of [[rx0, 1], [rx1, -1]]) for (const [uz, sz] of [[rz0, 1], [rz1, -1]]) {
      box(ux, ux + sx * 0.04, ry0, ry1, uz, uz + sz * 0.004, sc, S.PEG, { r: 0, a: 0.03 });   // the two flanges of an angle
      box(ux, ux + sx * 0.004, ry0, ry1, uz, uz + sz * 0.04, sc, S.PEG, { r: 0, a: 0.03 });
      box(ux - sx * 0.01, ux + sx * 0.06, ry0, ry0 + 0.006, uz - sz * 0.01, uz + sz * 0.06, sd, 0, { r: 0 });   // its foot plate
    }
    for (const y of SH) {
      box(rx0 + 0.004, rx1 - 0.004, y - 0.004, y, rz0 + 0.004, rz1 - 0.004, sc, S.STEEL, { r: 0 });   // the sheet
      for (const z of [rz0, rz1]) box(rx0, rx1, y - 0.035, y, z, z + (z === rz0 ? 0.004 : -0.004), sc, S.STEEL, { r: 0 });   // its lips
      for (const x of [rx0, rx1]) box(x, x + (x === rx0 ? 0.004 : -0.004), y - 0.035, y, rz0, rz1, sc, S.STEEL, { r: 0 });
      for (const [ux, sx] of [[rx0, 1], [rx1, -1]]) {   // a gusset at the front corners, two bolts through it
        const gs = new THREE.Shape(V2([[0, 0], [0.07, 0], [0, 0.07]]));
        ext(gs, 0.003, sd, M(ux + sx * 0.002, y - 0.035, rz1 + 0.001, sx > 0 ? 0 : Math.PI, Math.PI), { seg: 1 });
        for (const [bx_, by] of [[0.014, -0.018], [0.034, -0.018], [0.014, -0.05]]) geo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 6), '#5E6468', M(ux + sx * bx_, y + by, rz1 + 0.006, 0, Math.PI / 2), { t: S.STEEL });
      }
    }
    for (const [a, b] of [[[rx0 + 0.02, SH[0]], [rx1 - 0.02, SH[2] - 0.04]], [[rx0 + 0.02, SH[2] - 0.04], [rx1 - 0.02, SH[0]]]])   // X brace across the back
      rod(V(a[0], a[1], rz0 + 0.008), V(b[0], b[1], rz0 + 0.008), 0.006, sd, 4);
    for (const x of [rx0 + 0.006, rx1 - 0.006]) for (const [ya, yb] of [[ry0 + 0.03, SH[0] - 0.04], [SH[0] - 0.04, ry0 + 0.03]])   // and across each end
      rod(V(x, ya, rz0 + 0.02), V(x, yb, rz1 - 0.02), 0.005, sd, 4);
    carton(0.5, SH[0], BZ + 0.18, 0.06, 0.42, 0.28, 0.27, '#B98F5A', true, 51);
    carton(1.45, SH[1], BZ + 0.17, -0.1, 0.32, 0.22, 0.26, '#C79E68', false, 52);
    carton(1.5, SH[1] + 0.22, BZ + 0.17, 0.12, 0.24, 0.16, 0.2, '#B48A56', false, 53);
    { const g = new THREE.TorusGeometry(0.052, 0.022, 6, 14); geo(g, '#D9CFA8', M(1.05, SH[0] + 0.022, BZ + 0.16, 0, Math.PI / 2));   // tape, on its cardboard core
      const core = new THREE.CylinderGeometry(0.032, 0.032, 0.045, 12, 1, true); geo(core, '#A88458', M(1.05, SH[0] + 0.022, BZ + 0.16)); }
    { const y = SH[2], x = 0.55, z = BZ + 0.17;   // a paint tin: rolled rims, a wire handle, the colour run down its side
      v.cyl(x, y, y + 0.17, z, 0.08, { c: '#9FA6A8', t: S.STEEL }, 14);
      for (const yy of [y + 0.004, y + 0.166]) geo(new THREE.TorusGeometry(0.08, 0.005, 4, 16), '#8C9294', M(x, yy, z, 0, Math.PI / 2), { t: S.STEEL });
      geo(new THREE.TorusGeometry(0.083, 0.003, 3, 12, Math.PI), '#5E6468', M(x, y + 0.13, z, 0.3, 0, 0.35));
      for (const [th, L] of [[0.9, 0.09], [1.25, 0.05], [0.4, 0.12]]) geo(new THREE.CylinderGeometry(0.0815, 0.0815, L, 1, 1, true, th, 0.12), '#D8E3D0', M(x, y + 0.17 - L / 2, z));
      ext(blob(0.03, 0.022, 6, 3, 0.3), 0.003, '#D8E3D0', FLAT(x + 0.1, y, z + 0.05), { seg: 1 });
    }
    { const m = M(1.2, SH[2] + 0.02, BZ + 0.2, 0.3); for (let i = 0; i < 4; i++) bx2(m, -0.13, 0.13, i * 0.006, i * 0.006 + 0.005, -0.09, 0.09, i % 2 ? '#E9E4D8' : '#DCD6C7'); }   // a stack of paper
    const mm = M(-0.42, 2.42, IZ0 + 0.016, 0, 0, -0.03); cardBack(mm, 0.86, 0.57); paint('cardmenu', 0.86, 0.57, mm);
  }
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
  // the passage: its back is a plain fridge back on the kitchen side (no light of its own), and only the face the front
  // room sees through the open door carries the kitchen's light, a soft warm white, dimmer while the place is bare
  box(FX0 + 0.05, FX1 - 0.05, 0.22, 2.15, PZ - 0.085, PZ - 0.07, '#D5D8DA', 0, { r: 0 });
  geo(new THREE.PlaneGeometry(FX1 - FX0 - 0.1, 1.93), '#F2E6D0', M((FX0 + FX1) / 2, 1.185, PZ - 0.066), { g: has('lights') ? 0.7 : 0.4 });
  for (const y of [0.8, 1.4]) box(FX0 + 0.05, FX1 - 0.05, y, y + 0.025, PZ + FD - 0.2, PZ + FD - 0.02, '#F4F6F6');   // glass shelves left in the frame
  { const dm = M(FX1 - 0.02, 0.17, PZ + FD, 1.05), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);   // hinged on the right, swung out
    geo(new THREE.BoxGeometry(FX1 - FX0 - 0.04, 2.0, 0.045), '#E9ECEE', dm.clone().multiply(T(-(FX1 - FX0) / 2, 1.0, 0.0)));
    v.paint(FX1 - FX0 - 0.12, 1.86, dm.clone().multiply(T(-(FX1 - FX0) / 2, 1.0, 0.026)), { uv: A.fridge, g: 0.55 }); }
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
  const TX = 3.5, TZ = -2.6, SEATS = [[2.75, TZ - 0.68], [3.95, TZ - 0.68], [2.95, TZ + 0.68], [4.2, TZ + 0.68]];
  let tt = 0.8;   // the table's top
  if (has('table')) {
    ext(blob(1.35, 0.85, 9, 3), 0.012, '#C9D7A0', FLAT(TX, 0.12, TZ), { seg: 4, t: S.CANVAS });
    ext(stadium(2.2, 0.62), 0.05, C.wood, FLAT(TX, 0.75, TZ), { seg: 10, t: S.WOOD }, 0.01);
    for (const x of [TX - 0.65, TX + 0.65]) { v.cyl(x, 0.12, 0.75, TZ, 0.04, { c: C.dark }, 8); ext(stadium(0.48, 0.12), 0.03, C.dark, FLAT(x, 0.13, TZ), { seg: 6 }); }
    for (const [x, z] of SEATS) stool(x, z, 0.5, x > 3.5 ? '#E3DED3' : '#C6764A');
  } else {   // a block pallet on two slatted fruit crates; bottle crates turned upside down to sit on
    const PY = 0.56, PL = 1.7, t = 0.022;
    // a fruit crate: corner posts, three slats a side with gaps between, solid ends with a hand hole
    const wcrate = (x, z, ry, w, h, d, c, sd) => {
      const m = M(x, 0.12, z, ry), hw = w / 2, hd = d / 2, p = 0.036, st = 0.012, W = { t: S.WOOD };
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx2(m, sx * (hw - st), sx * (hw - st - p), 0, h, sz * (hd - st), sz * (hd - st - p), shade(c, 0.82), W);
      for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) { const y0 = 0.012 + k * (h / 3), m2 = at(m, 0, y0 + h / 6 - 0.012, sz * (hd - st / 2)); geo(new THREE.BoxGeometry(w - 0.004 * hsh(sd + k), h / 3 - 0.045, st), shade(c, 0.94 + 0.12 * hsh(sd * 3 + k + sz)), m2, { t: S.WOOD }); if (sz > 0) for (const e of [-1, 1]) nail(m2, e * (hw - st - p / 2), 0, st / 2 + 0.002); }
      for (const sx of [-1, 1]) {
        bx2(m, sx * hw, sx * (hw - st), 0, h, -hd + st, hd - st, shade(c, 0.9), { t: S.WOOD, b: 1 });
        bx2(m, sx * (hw + 0.0015), sx * (hw - 0.0005), h - 0.11, h - 0.065, -0.07, 0.07, '#3A2E24');   // the hand hole
      }
    };
    // a bottle crate, upside down: its mouth's rim on the floor, corner posts, two bands with the slots between, the
    // perforated base on top
    const pcrate = (x, z, ry, w, h, d, c) => {
      const m = M(x, 0.12, z, ry), hw = w / 2, hd = d / 2, q = 0.018, dk = shade(c, 0.8);
      for (const s of [-1, 1]) { bx2(m, -hw, hw, 0, 0.05, s * hd, s * (hd - q), c); bx2(m, s * hw, s * (hw - q), 0, 0.05, -hd + q, hd - q, c); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx2(m, sx * hw, sx * (hw - 0.05), 0.05, h - 0.03, sz * hd, sz * (hd - 0.05), c);
      for (const y of [h * 0.42, h * 0.66]) for (const s of [-1, 1]) { bx2(m, -hw + 0.05, hw - 0.05, y, y + 0.035, s * (hd - 0.003), s * (hd - q), c); bx2(m, s * (hw - 0.003), s * (hw - q), y, y + 0.035, -hd + 0.05, hd - 0.05, c); }
      geo(RB(w, 0.03, d, 0.008, 1), c, at(m, 0, h - 0.015, 0), { t: S.PEG, a: 0.045 });
      bx2(m, -hw + q, hw - q, 0.05, 0.052, -hd + q, hd - q, dk);   // the dark inside, seen through the slots
    };
    for (const [x, ry, c, sd] of [[TX - 0.55, 0.06, '#B59A70', 61], [TX + 0.55, -0.04, '#A88B62', 62]]) wcrate(x, TZ, ry, 0.5, PY - 0.12, 0.4, c, sd);
    const pm = M(TX, 0, TZ, 0.02), WD = '#A08660', BL = '#8F7552';
    for (const z of [-0.36, 0, 0.36]) board(at(pm, 0, PY + t / 2, z, 0, -Math.PI / 2), PL, 0.1, t, shade(WD, 0.92));   // bottom deck
    for (const x of [-0.75, 0, 0.75]) for (const z of [-0.36, 0, 0.36]) geo(new THREE.BoxGeometry(0.13, 0.078, 0.1), BL, at(pm, x, PY + t + 0.039, z), { t: S.WOOD });   // blocks
    for (const x of [-0.75, 0, 0.75]) board(at(pm, x, PY + t + 0.078 + t / 2, 0, Math.PI / 2, -Math.PI / 2), 0.9, 0.145, t, WD, { b: 1 });   // stringer boards
    const ty = PY + 2 * t + 0.078;
    [[-0.375, 0.145, 0, PL], [-0.19, 0.1, 0.18, PL - 0.36], [0, 0.145, 0, PL], [0.19, 0.1, -0.05, PL - 0.1], [0.375, 0.145, 0, PL]].forEach(([z, w, dx, L], i) => {
      const m = at(pm, dx, ty + t / 2, z, 0, -Math.PI / 2);
      board(m, L, w, t, shade('#BCA175', 0.92 + 0.14 * hsh(i + 70)));
      for (const x of [-0.75, 0, 0.75]) if (Math.abs(x - dx) < L / 2 - 0.03) for (const k of [-1, 1]) nail(m, x - dx + k * 0.035, k * w * 0.22, t / 2 + 0.002);
    });
    tt = ty + t;
    SEATS.forEach(([x, z], i) => pcrate(x, z, i * 0.4, 0.42, 0.38, 0.36, ['#C8423A', '#7E9450', '#5A7FA8', '#C9A94E'][i]));
  }
  drink(TX - 0.55, tt, TZ + 0.05, 0.065, '#5A3B28', '#F4EAD6');
  drink(TX + 0.5, tt, TZ - 0.1, 0.065, '#F4EFE2', '#8FAE4E');
  drink(TX + 0.05, tt, TZ + 0.12, 0.065, '#F7E3E6', C.berry);
  // pendants from the back beam
  if (has('lights')) for (const x of [2.4, 3.3, 4.2]) {
    v.cyl(x, 2.55, FH - 0.2, -2.5, 0.008, { c: C.dark }, 4);
    v.add(new THREE.SphereGeometry(0.19, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), { c: x === 3.3 ? C.matcha : '#EDE5D4' }, M(x, 2.4, -2.5));
    v.add(new THREE.SphereGeometry(0.07, 8, 5), { c: C.bulb, g: 2.2 }, M(x, 2.37, -2.5));
  } else for (const [x, z, y, top, sd] of [[3.3, -2.5, 2.2, FH - 0.14, 1], [0.3, -0.5, 2.6, FH, 2]]) part(`bulb${sd}`, V(x, top, z), () => {   // bare bulbs on their flex
    // a ceiling rose, a cloth flex hanging in a slight curve with a knot to shorten it, a bakelite lampholder with its
    // shade ring, a pear-shaped bulb with its glass neck. Its own part: it swings on the flex and its light stutters
    v.cyl(x, top - 0.022, top, z, 0.045, { c: '#E4DFD4' }, 12);
    v.cyl(x, top - 0.032, top - 0.022, z, 0.016, { c: '#D6D0C3' }, 8);
    const hy = y + 0.13, sw = 0.025 + 0.02 * hsh(sd), cv = new THREE.CatmullRomCurve3([V(x, top - 0.03, z), V(x + sw, (top + hy) / 2 + 0.2, z + sw * 0.5), V(x + sw * 0.4, (top + hy) / 2 - 0.2, z), V(x, hy, z)]);
    v.add(new THREE.TubeGeometry(cv, 12, 0.0075, 4, false), { c: '#3A3530' });
    const kp = cv.getPointAt(0.3); geo(new THREE.SphereGeometry(0.016, 6, 4), '#3A3530', M(kp.x, kp.y, kp.z));
    const L = new THREE.LatheGeometry(V2([[0.019, 0.0], [0.019, 0.012], [0.027, 0.014], [0.027, 0.028], [0.022, 0.03], [0.022, 0.062], [0.013, 0.07], [0.001, 0.07]]), 12);
    geo(L, '#2E2A27', M(x, hy - 0.07, z));   // the holder
    const B = new THREE.LatheGeometry(V2([[0.001, -0.09], [0.022, -0.086], [0.04, -0.072], [0.046, -0.048], [0.042, -0.02], [0.028, 0.012], [0.014, 0.04], [0.012, 0.06]]), 12);
    v.add(B, { c: C.bulb, g: 1.4 }, M(x, hy - 0.07, z));
  }, { glow: 1, sd });
  // the back window's shelf: plants; a tall plant in the corner
  if (has('plants') && has('window')) {
    pot(2.8, IZ0 + 0.15, 0.09, 0.18, C.terracotta, 2, 2, 1.06);
    pot(3.4, IZ0 + 0.15, 0.07, 0.15, '#E3DED3', 2, 3, 1.06);
    pot(4.1, IZ0 + 0.15, 0.09, 0.18, C.terracotta, 3, 4, 1.06);
  }
  if (has('plants')) {
    pot(4.7, -1.75, 0.22, 0.5, C.terracotta, 5, 5);
    for (const x of [1.9, 2.9]) part(`hang${x}`, V(x, FH - 0.2, -0.5), () => { v.cyl(x, 2.75, FH - 0.2, -0.5, 0.006, { c: C.dark }, 3); v.cyl(x, 2.6, 2.75, -0.5, 0.12, { c: '#E3DED3' }, 10); leafBall(x, 2.55, -0.5, 0.16, 3, x); }, { sd: x });
  }
  // a string of bulbs along the front beam
  if (has('lights')) string(V(RX, FH - 0.25, -0.42), V(SX1 - 0.2, FH - 0.25, -0.42), 0.25);

  // ---- outside the shop: awning, A-frame, queue board, stools and crates, plants, bollards -------------------------
  const az0 = SZ1 + 0.2, az1 = 2.3, ay0 = 2.92, ay1 = 2.48, tilt = Math.atan2(ay0 - ay1, az1 - az0), L = Math.hypot(az1 - az0, ay0 - ay1);
  const nS = 8;
  if (has('awning')) {
  for (let i = 0; i < nS; i++) {
    const w = (OPEN1 - OPEN0 + 0.2) / nS, x = OPEN0 - 0.1 + w * (i + 0.5);
    geo(new THREE.BoxGeometry(w, 0.05, L), i % 2 ? C.foam : C.matcha, M(x, (ay0 + ay1) / 2, (az0 + az1) / 2, 0, tilt), { t: S.CANVAS });
  }
  part('valance', V(0, ay1 + 0.01, az1), () => {
  for (let i = 0; i < nS; i++) {   // a scalloped valance, one scallop per stripe (its own part: it lifts in the wind)
    const w = (OPEN1 - OPEN0 + 0.2) / nS, x0 = OPEN0 - 0.1 + w * i, sc = new THREE.Shape(), r = w / 2;
    sc.moveTo(x0, ay1 + 0.01); sc.lineTo(x0 + w, ay1 + 0.01); sc.lineTo(x0 + w, ay1 - 0.07);
    sc.absarc(x0 + r, ay1 - 0.07, r, 0, Math.PI, true); sc.lineTo(x0, ay1 + 0.01);
    ext(sc, 0.03, i % 2 ? C.foam : C.matcha, M(0, 0, az1 - 0.015), { seg: 8, t: S.CANVAS });
  }
  string(V(OPEN0 - 0.1, ay1 - 0.04, az1 + 0.05), V(OPEN1 + 0.1, ay1 - 0.04, az1 + 0.05), 0.16, 0.36);   // along the valance
  });
  for (const x of [OPEN0 - 0.05, OPEN1 + 0.05]) rod(V(x, 2.7, SZ1 + 0.05), V(x, ay1 - 0.05, az1 - 0.05), 0.02, C.steel);
  } else for (const [x, sd] of [[OPEN0 + 0.2, 1], [0.7, 2], [OPEN1 - 0.2, 3]]) {   // the old awning's brackets, bare: a wall plate
    // with its bolts, the arm, a strut under it; rust run down from each; the middle arm bent where something hit it
    const bc = '#5E5A56', y = 2.9, L = 0.36;
    box(x - 0.04, x + 0.04, y - 0.2, y + 0.04, SZ1, SZ1 + 0.008, bc, S.STEEL, { r: 0 });
    for (const by of [y - 0.17, y + 0.01]) geo(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6), '#4A4643', M(x, by, SZ1 + 0.012, 0, Math.PI / 2), { t: S.STEEL });
    const bend = sd === 2 ? 0.28 : 0;
    box(x - 0.018, x + 0.018, y - 0.04, y, SZ1 + 0.008, SZ1 + 0.008 + L * 0.55, bc, S.STEEL, { r: 0 });   // the arm, an angle
    geo(new THREE.BoxGeometry(0.036, 0.04, L * 0.45), bc, M(x, y - 0.02 - Math.sin(bend) * L * 0.22, SZ1 + 0.008 + L * 0.55 + Math.cos(bend) * L * 0.225, 0, bend), { t: S.STEEL });
    rod(V(x, y - 0.18, SZ1 + 0.01), V(x, y - 0.03, SZ1 + L * 0.52), 0.008, bc, 4);
    const pts = [], ws = []; for (let i = 0; i <= 6; i++) { pts.push([x + Math.sin(i + sd) * 0.006, y - 0.2 - i * 0.07]); ws.push(0.03 * (1 - i / 7)); }
    ribbon(pts, ws, '#A9805C', M(0, 0, SZ1 + 0.004));
  }
  if (has('porch')) {
  {  // the shop leaks onto the walk: a terrazzo patch, irregular, with chips of what it serves
    ext(blob(2.05, 0.82, 11, 5, 0.12), 0.014, '#E8DFD0', FLAT(0.95, 0, 2.35), { seg: 4, t: S.TERRAZZO });
  }
  // the chalk A-frame
  for (const s of [1, -1]) {
    const m = M(3.55, 0.55, 2.15 + s * 0.13, 0.2 + (s > 0 ? 0 : Math.PI), -0.2 * s * s);
    geo(new THREE.BoxGeometry(0.62, 1.05, 0.04), C.wood, m, { t: S.WOOD, b: 1 });
    v.paint(0.56, 0.95, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.022)), { uv: A.chalk });
  }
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
  if (has('plants')) { pot(-1.5, 1.55, 0.2, 0.42, C.terracotta, 4, 7); pot(2.82, 1.5, 0.16, 0.36, '#E3DED3', 3, 8); }
  // smart bollards along the kerb, each with a cold ring of light; the Order's light pylon (no poles, no wires)
  for (const x of [-1.6, 0.6, 2.1, 5.0]) { v.cyl(x, 0, 0.8, zW1 - 0.35, 0.09, { c: '#3A3D42' }, 10); v.cyl(x, 0.6, 0.66, zW1 - 0.35, 0.095, { c: '#8FE3F0', g: 1.4 }, 10); }
  const lx = -6.0, lz = zW1 - 0.4;
  sbox(lx - 0.1, lx + 0.1, 0, 4.2, lz - 0.1, lz + 0.1, C.white, S.CONC);
  for (const [dx, dz] of [[0.1, 0], [0, 0.1]]) sbox(lx + dx * 1.0 - (dx ? 0 : 0.03), lx + dx * 1.01 + (dx ? 0 : 0.03), 0.5, 4.0, lz + dz - (dz ? 0 : 0.03), lz + dz * 1.01 + (dz ? 0 : 0.03), '#CFEFF7', 0, { g: 1.6 });
  sbox(lx - 0.16, lx + 0.16, 4.2, 4.32, lz - 0.16, lz + 0.16, C.slate);

  // ---- the alley past the cut (kept low: it must not hide the room) ------------------------------------------------
  box(SX1 + 0.35, SX1 + 1.05, 0, 0.6, -3.6, -2.7, '#E4E4DE', S.CONC, { r: 0.05, rs: 2 });   // AC unit
  {   // the fan: a dark recess, the blades on their hub (a part of their own: they turn), a wire grille over them, a
    // status LED in the old amber of a 1980s hi-fi
    const ax = SX1 + 1.05, ay = 0.3, az = -3.15;
    { const g = new THREE.CylinderGeometry(0.23, 0.23, 0.012, 16); g.rotateZ(Math.PI / 2); v.add(g, { c: '#2A2C30' }, M(ax + 0.004, ay, az)); }
    for (const r of [0.235, 0.16, 0.08]) geo(new THREE.TorusGeometry(r, r > 0.2 ? 0.012 : 0.005, 4, 20), '#B9BBB7', M(ax + 0.05, ay, az, Math.PI / 2), { t: S.STEEL });
    for (const a of [0, Math.PI / 2]) geo(new THREE.BoxGeometry(0.006, 0.47, 0.008), '#B9BBB7', M(ax + 0.05, ay, az, 0, a), { t: S.STEEL });
    geo(new THREE.SphereGeometry(0.012, 6, 4), '#FFB347', M(ax + 0.004, 0.53, -2.82), { g: 1.6 });
    part('fan', V(ax + 0.025, ay, az), () => {
      v.add(new THREE.CylinderGeometry(0.045, 0.05, 0.04, 10).rotateZ(Math.PI / 2), { c: '#5C5F63', t: S.STEEL }, M(ax + 0.025, ay, az));
      for (let i = 0; i < 4; i++) {
        const bl = new THREE.Shape(); bl.moveTo(0, -0.03); bl.quadraticCurveTo(0.12, -0.06, 0.2, -0.01); bl.quadraticCurveTo(0.19, 0.06, 0.04, 0.035); bl.lineTo(0, -0.03);
        ext(bl, 0.006, '#8D9196', M(ax + 0.022, ay, az, Math.PI / 2, 0, i * Math.PI / 2), { seg: 4, t: S.STEEL });
      }
    });
  }
  // two wheelie bins against the wall: a tapered tub, a lid that overhangs with a lip, the hinge and the handle along
  // the back, two wheels on an axle there, a foot at the front, ribs moulded into the front; the yellow one's lid
  // won't shut over a bag
  for (const [z, c, open] of [[-1.6, '#5A7FA8', false], [-1.05, '#C9A94E', true]]) {
    const bx = SX1 + 0.68, H = 0.6, wT = 0.44, wB = 0.36, dk = shade(c, 0.78), back = bx - 0.21;
    const tub = new THREE.CylinderGeometry(wT / Math.SQRT2, wB / Math.SQRT2, H - 0.06, 4, 1).toNonIndexed(); tub.rotateY(Math.PI / 4); tub.computeVertexNormals();
    geo(tub, c, M(bx, 0.06 + (H - 0.06) / 2, z), { t: S.CONC });
    geo(new THREE.BoxGeometry(wT + 0.025, 0.02, wT + 0.03), dk, M(bx, H + 0.005, z));   // the rim
    for (const dz of [-0.09, 0, 0.09]) geo(new THREE.BoxGeometry(0.012, H * 0.62, 0.03), dk, M(bx + (wT + wB) / 4 + 0.004, 0.33, z + dz, 0, 0, -0.065));   // front ribs
    geo(new THREE.BoxGeometry(0.004, 0.07, 0.11), '#F1EFE8', M(bx + (wT + wB) / 4 + 0.012, 0.5, z, 0, 0, -0.065));   // the house number, painted on
    { const lm = M(back, H + 0.015, z, 0, 0, open ? 0.32 : 0);   // the lid, hinged at the back
      geo(new THREE.BoxGeometry(wT + 0.05, 0.025, wT + 0.05), c, at(lm, (wT + 0.05) / 2, 0.0125, 0), { t: S.CONC });
      geo(new THREE.BoxGeometry(0.02, 0.04, wT + 0.05), dk, at(lm, wT + 0.04, -0.008, 0)); }   // its front lip
    if (open) {   // the bag that stops it shutting: its top bulging over the rim, the knot's ears
      geo(new THREE.SphereGeometry(0.15, 12, 7).scale(1.25, 0.5, 1.1), '#2A2B2E', M(bx + 0.02, H + 0.02, z));
      for (const s of [-1, 1]) geo(new THREE.ConeGeometry(0.025, 0.07, 5), '#2A2B2E', M(bx + 0.06, H + 0.09, z + s * 0.025, 0, 0, -s * 0.5));
    }
    rod(V(back - 0.035, H - 0.04, z - wT / 2 + 0.03), V(back - 0.035, H - 0.04, z + wT / 2 - 0.03), 0.014, dk, 6);   // the handle
    for (const s of [-1, 1]) geo(new THREE.BoxGeometry(0.05, 0.05, 0.03), dk, M(back - 0.015, H - 0.04, z + s * (wT / 2 - 0.03)));
    rod(V(back - 0.02, 0.08, z - wT / 2 - 0.02), V(back - 0.02, 0.08, z + wT / 2 + 0.02), 0.012, '#4A4D52', 6);   // the axle
    for (const s of [-1, 1]) {
      geo(new THREE.CylinderGeometry(0.08, 0.08, 0.045, 14).rotateX(Math.PI / 2), '#26282B', M(back - 0.02, 0.08, z + s * (wT / 2 + 0.005)));
      geo(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8).rotateX(Math.PI / 2), '#6E7176', M(back - 0.02, 0.08, z + s * (wT / 2 + 0.005)));
    }
    geo(new THREE.BoxGeometry(0.06, 0.06, wB - 0.06), dk, M(bx + wB / 2 - 0.04, 0.03, z));   // the foot
  }
  {   // the cat's bed: a plastic crate, a rim round the top, its sides moulded with ribs and slots, a hand hole each end
    const kx = SX1 + 0.7, kz = 0.35, kc = '#7E9450', km = M(kx, 0.0, kz, 0.3), kd = shade(kc, 0.75);
    bx2(km, -0.24, 0.24, 0.0, 0.33, -0.19, 0.19, kc, { t: S.CONC });
    bx2(km, -0.255, 0.255, 0.31, 0.36, -0.205, 0.205, shade(kc, 1.06));   // the rim
    for (const sz of [-1, 1]) for (let i = 0; i < 5; i++) bx2(km, -0.19 + i * 0.095 - 0.022, -0.19 + i * 0.095 + 0.022, 0.07, 0.25, sz * 0.19, sz * 0.193, kd);   // slots
    for (const sx of [-1, 1]) bx2(km, sx * 0.24, sx * 0.243, 0.22, 0.27, -0.07, 0.07, '#4E5C33');   // hand holes
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx2(km, sx * 0.235, sx * 0.25, 0.0, 0.31, sz * 0.185, sz * 0.2, shade(kc, 0.9));   // corner ribs
  }
  { // a cat asleep on the crate: the one thing in the street that was never grey
    // Its own three parts: it breathes, lifts its head when the drone comes by (or now and then), flicks its tail. A
    // collar with a little lit tag, the one gadget the street ever gave it
    const cat = '#E8A15A', z = 0.35, x = SX1 + 0.7;
    part('catBody', V(x, 0.36, z), () => {
      const b = new THREE.SphereGeometry(0.17, 12, 7); b.scale(1.35, 0.65, 1); geo(b, cat, M(x, 0.46, z));
      for (let i = 0; i < 3; i++) geo(new THREE.TorusGeometry(0.09, 0.012, 3, 8, Math.PI * 0.8), '#C9823F', M(x - 0.1 + i * 0.07, 0.5, z, 0, 0, 0.2), {});   // tabby stripes over the back
      geo(new THREE.TorusGeometry(0.062, 0.011, 4, 12), '#2E3A44', M(x + 0.14, 0.49, z + 0.05, 0.2, 0, Math.PI / 2 - 0.3));   // the collar
      geo(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 8), C.matcha, M(x + 0.15, 0.43, z + 0.1, 0, Math.PI / 2 - 0.4), { g: 1.2 });   // its tag, lit
    }, { glow: 1 });
    part('catHead', V(x + 0.13, 0.48, z + 0.06), () => {
      geo(new THREE.SphereGeometry(0.1, 10, 7), cat, M(x + 0.2, 0.5, z + 0.06));
      for (const s of [-1, 1]) {
        geo(new THREE.ConeGeometry(0.04, 0.08, 4), cat, M(x + 0.22, 0.6, z + 0.06 + s * 0.05));
        geo(new THREE.BoxGeometry(0.006, 0.004, 0.035), '#3A2A22', M(x + 0.28, 0.52, z + 0.06 + s * 0.035, 0, 0, 0.2));   // closed eyes
      }
      geo(new THREE.SphereGeometry(0.014, 6, 4), '#D98C8C', M(x + 0.3, 0.49, z + 0.06));   // the nose
    });
    part('catTail', V(x - 0.18, 0.42, z + 0.04), () => geo(new THREE.TorusGeometry(0.1, 0.028, 4, 10, Math.PI), cat, M(x - 0.2, 0.42, z + 0.1, 0, -Math.PI / 2)));
  }
  v.cyl(SX1 + 0.3, 0, FH + 0.3, -3.95, 0.05, { c: C.steelL, t: S.STEEL }, 6);   // a drain pipe up the corner

  // ---- on the roof: the giant cup sign at the front, the empty greenhouse frame behind it, an AC unit -------------
  const rt = FH + 0.2, cx = -0.6, cz = 0.15;
  if (has('cup')) {
    for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) box(cx + dx - 0.04, cx + dx + 0.04, rt, rt + 0.5, cz + dz - 0.04, cz + dz + 0.04, C.steel, S.STEEL);
    box(cx - 0.45, cx + 0.45, rt + 0.45, rt + 0.52, cz - 0.45, cz + 0.45, C.steel, S.STEEL);
  } else {   // the empty stand, rusted: angle legs on bolted foot plates, a ring of rails and X braces, a deck of slats with
    // one gone, the flange the last sign was bolted to, rust bled onto the roof round each foot
    const rc = '#7A5A44', rd = '#5E4434', h0 = rt, h1 = rt + 0.52, e = 0.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = cx + sx * e, z = cz + sz * e;
      box(x, x - sx * 0.08, h0, h1 - 0.02, z, z - sz * 0.008, rc, S.STEEL, { r: 0 });   // the angle's two flanges
      box(x, x - sx * 0.008, h0, h1 - 0.02, z, z - sz * 0.08, rc, S.STEEL, { r: 0 });
      box(x + sx * 0.03, x - sx * 0.13, h0, h0 + 0.012, z + sz * 0.03, z - sz * 0.13, rd, 0, { r: 0 });   // foot plate
      for (const [px, pz] of [[0.0, -0.1], [-0.1, 0.0]]) geo(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 6), '#4A3A30', M(x + sx * (px + 0.015), h0 + 0.018, z + sz * (pz + 0.015)), { t: S.STEEL });
      ext(blob(0.16, 0.11, 8, sx * 3 + sz, 0.35), 0.002, '#8A6A52', FLAT(x + sx * 0.04, h0 + 0.001, z + sz * 0.04, sx * sz), { seg: 1 });   // rust bled onto the roof
    }
    for (const y of [h0 + 0.2, h1 - 0.04]) for (const s of [-1, 1]) {   // rails, angles too
      box(cx - e, cx + e, y - 0.04, y, cz + s * e, cz + s * (e - 0.008), rc, S.STEEL, { r: 0 });
      box(cx - e, cx + e, y - 0.008, y, cz + s * e, cz + s * (e - 0.05), rc, S.STEEL, { r: 0 });
      box(cx + s * e, cx + s * (e - 0.008), y - 0.04, y, cz - e, cz + e, rc, S.STEEL, { r: 0 });
      box(cx + s * e, cx + s * (e - 0.05), y - 0.008, y, cz - e, cz + e, rc, S.STEEL, { r: 0 });
    }
    for (const s of [1, -1]) {   // X braces on the two faces the street sees
      rod(V(cx - s * (e - 0.05), h0 + 0.03, cz + e + 0.004), V(cx + s * (e - 0.05), h0 + 0.17, cz + e + 0.004), 0.007, rd, 4);
      rod(V(cx + e + 0.004, h0 + 0.03, cz - s * (e - 0.05)), V(cx + e + 0.004, h0 + 0.17, cz + s * (e - 0.05)), 0.007, rd, 4);
    }
    for (let i = 0; i < 7; i++) if (i !== 4) {   // deck slats
      const z = cz - e + 0.06 + i * 0.113, sag = i === 5 ? -0.025 : 0;
      box(cx - e + 0.01, cx + e - 0.01, h1 - 0.012 + sag, h1 + sag, z - 0.04, z + 0.04, i % 3 ? rc : '#86644C', S.STEEL, { r: 0 });
    }
    geo(new THREE.TorusGeometry(0.22, 0.022, 4, 18), rd, M(cx, h1 + 0.012, cz, 0, Math.PI / 2), { t: S.STEEL });   // the old flange
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; geo(new THREE.CylinderGeometry(0.009, 0.009, i === 2 ? 0.01 : 0.04, 6), '#4A3A30', M(cx + Math.cos(a) * 0.22, h1 + 0.03, cz + Math.sin(a) * 0.22), { t: S.STEEL }); }
    geo(new THREE.BoxGeometry(0.16, 0.012, 0.1), '#6B4F3C', M(cx + 0.55, rt + 0.006, cz + 0.2, 0.7));   // a bit of plate that fell off
  }
  if (has('cup')) part('cup', V(cx, rt + 0.52, cz), () => { const y = rt + 0.52, H = 2.9, r0 = 0.6, r1 = 0.95, g = 0.35;
    const lay = (t0, t1, c, gg = g) => v.add(new THREE.CylinderGeometry(r0 + (r1 - r0) * t1, r0 + (r1 - r0) * t0, H * (t1 - t0), 18), { c, g: gg }, M(cx, y + H * (t0 + t1) / 2, cz));
    lay(0, 0.42, '#F4EFE2'); lay(0.42, 0.5, '#C9D7A0'); lay(0.5, 0.9, '#8FAE4E'); lay(0.9, 1, '#E8EDD0');
    part('ice', V(cx, y + H * 0.93, cz), () => { for (let i = 0; i < 4; i++) geo(RB(0.26, 0.24, 0.26, 0.04), '#EAF4F2', M(cx + Math.cos(i * 1.6) * 0.48, y + H * 0.93, cz + Math.sin(i * 1.6) * 0.38, i), { g: 0.2 }); });
    const lid = new THREE.SphereGeometry(r1 * 1.03, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2); lid.scale(1, 0.35, 1);
    v.add(lid, { c: '#EEF4F4' }, M(cx, y + H, cz));
    v.cyl(cx - 0.02, y + H, y + H + 0.08, cz, r1 * 1.06, { c: '#EEF4F4' }, 18);
    rod(V(cx + 0.15, y + H * 0.7, cz), V(cx + 0.38, y + H + 0.75, cz + 0.05), 0.07, '#5E7330', 8);
  }, { glow: 1 });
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
  {   // the roof deck: bitumen membrane laid in strips with their lapped seams, a drain in the back corner with its
    // dome grate and the stain it keeps wet, a roof hatch on its curb, a ponding mark or two; bare, the wind's leaves
    // and moss where the water sits
    const rc = '#A9AAA6', seam = '#8F908C';
    for (let x = SX0 + 0.55; x < RX - 0.1; x += 0.92) box(x - 0.018, x + 0.018, rt, rt + 0.004, SZ0 + 0.05, SZ1 - 0.08, seam, 0, { r: 0 });
    for (const [x, z, rx, rz, sd] of [[-1.25, -3.75, 0.42, 0.3, 21], [0.55, -2.4, 0.35, 0.22, 22], [-1.3, -0.15, 0.3, 0.2, 23]]) {
      ext(blob(rx * 1.08, rz * 1.1, 9, sd, 0.3), 0.002, '#9C9D99', FLAT(x, rt + 0.001, z), { seg: 4, t: S.CONC });
      ext(blob(rx, rz, 9, sd, 0.3), 0.002, '#A3A4A0', FLAT(x, rt + 0.002, z), { seg: 4, t: S.CONC });
    }
    const dx = SX0 + 0.28, dz = SZ0 + 0.28;   // the drain
    v.cyl(dx, rt, rt + 0.012, dz, 0.13, { c: '#6E7176', t: S.STEEL }, 14);
    { const g = new THREE.SphereGeometry(0.09, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.8, 1); geo(g, '#4A4D52', M(dx, rt + 0.012, dz), { t: S.STEEL }); }
    for (let i = 0; i < 6; i++) geo(new THREE.TorusGeometry(0.092, 0.006, 3, 10, Math.PI / 2), '#6E7176', M(dx, rt + 0.012, dz, i * Math.PI / 3), { t: S.STEEL });
    { const hx = -1.0, hz = -1.2, hw = 0.32;   // the hatch: a curb, the lid with its hasp and padlock
      box(hx - hw, hx + hw, rt, rt + 0.12, hz - hw, hz + hw, '#B9BAB5', S.CONC, { r: 0.01 });
      box(hx - hw - 0.02, hx + hw + 0.02, rt + 0.12, rt + 0.15, hz - hw - 0.02, hz + hw + 0.02, '#7E8A92', S.STEEL, { r: 0.008 });
      for (const s of [-1, 1]) box(hx + s * 0.18 - 0.04, hx + s * 0.18 + 0.04, rt + 0.15, rt + 0.153, hz - hw - 0.02, hz - hw + 0.06, '#5C5F63', S.STEEL, { r: 0 });   // hinges
      box(hx - 0.03, hx + 0.03, rt + 0.06, rt + 0.15, hz + hw + 0.02, hz + hw + 0.03, '#5C5F63', S.STEEL, { r: 0 });   // the hasp
      box(hx - 0.022, hx + 0.022, rt + 0.03, rt + 0.075, hz + hw + 0.03, hz + hw + 0.05, '#C9A646', S.STEEL, { r: 0.006 });   // padlock
      geo(new THREE.TorusGeometry(0.014, 0.004, 4, 8, Math.PI), '#9A9C99', M(hx, rt + 0.075, hz + hw + 0.04), { t: S.STEEL });
      if (!has('clean')) for (let i = 0; i < 2; i++) ext(blob(0.07, 0.05, 6, 30 + i, 0.4), 0.004, '#8A6A52', FLAT(hx - 0.1 + i * 0.25, rt + 0.152, hz - 0.05 + i * 0.12), { seg: 1 });   // rust spots
    }
    if (!has('clean')) {
      ext(blob(0.2, 0.14, 7, 24, 0.45), 0.004, '#6F7A4A', FLAT(dx + 0.12, rt + 0.003, dz + 0.1), { seg: 2, t: S.CONC });   // moss round the drain
      for (let i = 0; i < 14; i++) {   // leaves blown into the corners
        const lx = SX0 + 0.15 + hsh(i + 200) * 0.9, lz = (i % 2 ? SZ0 + 0.12 + hsh(i + 201) * 0.8 : SZ1 - 0.25 - hsh(i + 202) * 0.5), lf = new THREE.Shape();
        lf.moveTo(0, -0.04); lf.quadraticCurveTo(0.03, 0, 0, 0.04); lf.quadraticCurveTo(-0.03, 0, 0, -0.04);
        ext(lf, 0.002, ['#9A7A48', '#8A6A3E', '#B08A52', '#7A6A44'][i % 4], FLAT(lx, rt + 0.004 + (i % 3) * 0.001, lz, hsh(i + 203) * 6), { seg: 2 });
      }
    }
  }
  {   // the roof AC unit: a sheet-steel cabinet on two channel rails with rubber pads, coil fins behind louvres on
    // three sides, a top fan under its grille (a part: it turns), the service panel with its screws, the maker's plate
    // and an amber LED, the refrigerant pair in black insulation bending down into the roof
    const x0 = 0.2, x1 = 0.95, z0 = -1.3, z1 = -0.7, y0 = rt + 0.07, y1 = rt + 0.55, cc = '#E3E3DE', fin = '#8E918F';
    for (const z of [z0 + 0.08, z1 - 0.08]) {
      box(x0 - 0.04, x1 + 0.04, rt, rt + 0.045, z - 0.03, z + 0.03, '#6E7176', S.STEEL, { r: 0 });
      for (const x of [x0 + 0.06, x1 - 0.06]) box(x - 0.04, x + 0.04, rt + 0.045, y0, z - 0.035, z + 0.035, '#2E3033', 0, { r: 0 });
    }
    box(x0, x1, y0, y1, z0, z1, cc, S.STEEL, { r: 0.012 });
    for (let i = 0; i < 9; i++) { const y = y0 + 0.05 + i * 0.045;   // louvres on the back and both ends
      box(x0 + 0.05, x1 - 0.05, y, y + 0.012, z0 - 0.012, z0, fin, 0, { r: 0 });
      for (const [a, b] of [[x0 - 0.012, x0], [x1, x1 + 0.012]]) box(a, b, y, y + 0.012, z0 + 0.05, z1 - 0.05, fin, 0, { r: 0 }); }
    box(x0 + 0.04, x0 + 0.36, y0 + 0.04, y1 - 0.06, z1, z1 + 0.004, '#D6D6D0', S.STEEL, { r: 0 });   // the service panel
    for (const [sx, sy] of [[0.06, 0.06], [0.34, 0.06], [0.06, 0.4], [0.34, 0.4]]) geo(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 6).rotateX(Math.PI / 2), '#8A8C89', M(x0 + sx, y0 + sy, z1 + 0.006));
    box(x0 + 0.45, x0 + 0.66, y1 - 0.13, y1 - 0.07, z1, z1 + 0.004, '#2E3A44', 0, { r: 0 });   // the maker's plate
    geo(new THREE.SphereGeometry(0.011, 6, 4), '#FFB347', M(x0 + 0.69, y1 - 0.1, z1 + 0.006), { g: 1.6 });
    const fx = (x0 + x1) / 2 + 0.08, fz = (z0 + z1) / 2;
    geo(new THREE.CylinderGeometry(0.24, 0.24, 0.01, 18), '#2A2C30', M(fx, y1 + 0.001, fz));
    for (const r of [0.245, 0.17, 0.09]) geo(new THREE.TorusGeometry(r, r > 0.2 ? 0.012 : 0.005, 4, 20), '#B9BBB7', M(fx, y1 + 0.04, fz, 0, Math.PI / 2), { t: S.STEEL });
    for (const a of [0, Math.PI / 2]) geo(new THREE.BoxGeometry(0.49, 0.008, 0.006), '#B9BBB7', M(fx, y1 + 0.04, fz, a), { t: S.STEEL });
    part('fanRoof', V(fx, y1 + 0.02, fz), () => {
      v.cyl(fx, y1 + 0.005, y1 + 0.035, fz, 0.05, { c: '#5C5F63', t: S.STEEL }, 10);
      for (let i = 0; i < 4; i++) {
        const bl = new THREE.Shape(); bl.moveTo(0, -0.03); bl.quadraticCurveTo(0.12, -0.06, 0.21, -0.01); bl.quadraticCurveTo(0.2, 0.06, 0.04, 0.035); bl.lineTo(0, -0.03);
        ext(bl, 0.006, '#8D9196', M(fx, y1 + 0.02, fz, i * Math.PI / 2, -Math.PI / 2), { seg: 4, t: S.STEEL });
      }
    });
    for (const [dz, r] of [[-0.06, 0.022], [0.04, 0.03]]) {   // the refrigerant pair, lagged
      const z = fz + dz, a = V(x1, y0 + 0.12, z), b = V(x1 + 0.14, y0 + 0.12, z), c2 = V(x1 + 0.2, y0 + 0.02, z), d = V(x1 + 0.2, rt + 0.01, z);
      v.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, c2, d]), 10, r, 6, false), { c: '#1F2124' });
    }
    box(x1 + 0.14, x1 + 0.26, rt, rt + 0.03, fz - 0.12, fz + 0.1, '#6E7176', S.STEEL, { r: 0.01 });   // where they go through the roof
  }

  if (!has('clean')) {   // what the last tenant left: cartons, rubbish bags, planks, rubble, a chair on its back, a tyre
    [[4.45, 0.12, -3.65, 0.0, 0.62, 0.44, true], [4.2, 0.56, -3.7, 0.3, 0.5, 0.36], [4.75, 0.12, -3.2, -0.2, 0.5, 0.4], [1.0, 0.12, -1.55, 0.5, 0.46, 0.34, true], [-0.9, 0.12, -1.4, -0.3, 0.5, 0.4]]
      .forEach(([x, y, z, ry, w, h, open], i) => carton(x, y, z, ry, w, h, w * 0.8, i % 2 ? '#C79E68' : '#B48A56', !!open, 80 + i));
    [[0.15, 2.05, 0.15, '#9C8566'], [0.12, 1.85, 0.12, '#8A7558'], [0.17, 2.2, 0.1, '#A8916E'], [0.13, 1.7, 0.14, '#7E6A50']].forEach(([w, L, rz, c], i) => {
      // boards leant on the wall, each resting on the one behind; nails left in one, bent over
      const t = 0.028, xt = IN0 + 0.016 + i * 0.03, xb = IN0 + 0.08 + i * 0.07, a = Math.asin((xb - xt) / L), z = -2.14 - i * 0.075;
      board(M((xt + xb) / 2, 0.12 + (L * Math.cos(a)) / 2 + 0.004, z, 0, 0, a).multiply(M(0, 0, 0, Math.PI / 2, 0, Math.PI / 2)), L, w, t, c, { b: 1 });
      if (i === 3) for (const f of [0.8, 0.45, 0.12]) geo(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4), '#5A5450', M(xb - f * (xb - xt) + 0.03, 0.12 + f * L * Math.cos(a), z + 0.02, 0, 0, Math.PI / 2 + 0.6));
    });
    for (const [x, z, sd, r] of [[-1.25, 2.05, 1, 0.22], [-0.95, 1.92, 2, 0.19], [-1.45, 2.3, 3, 0.2], [5.25, 1.0, 4, 0.23]]) bag(x, z, r, sd % 2 ? '#34393A' : '#2E3438', sd, sd * 1.3);
    {   // rubble from the hole over the beams: lumps of concrete, broken brick, flakes of render, the dust they came down in
      ext(blob(0.75, 0.5, 10, 9, 0.3), 0.003, '#AFAAA0', FLAT(2.35, 0.1212, -1.9, 0.4), { seg: 4 });
      for (let i = 0; i < 14; i++) {
        const r = 0.035 + (i % 4) * 0.02, a = i * 2.39, g = new THREE.IcosahedronGeometry(r, 0);
        g.scale(1 + 0.5 * hsh(i + 90), 0.6 + 0.4 * hsh(i + 91), 1 + 0.4 * hsh(i + 92));
        geo(g, i % 3 ? '#9B9891' : '#B8B3A8', M(2.3 + Math.cos(a) * (0.3 + i * 0.05), 0.12 + r * 0.45, -1.9 + Math.sin(a) * (0.25 + i * 0.03), a, hsh(i) * 0.5), { t: S.CONC });
      }
      for (let i = 0; i < 4; i++) geo(RB(0.1 + 0.08 * hsh(i + 93), 0.06, 0.09, 0.008, 1), BRICK[i], M(2.0 + i * 0.22, 0.15, -1.6 - 0.25 * hsh(i + 94), i * 1.3, 0, hsh(i + 95) * 0.3), { t: S.CONC });
      for (let i = 0; i < 5; i++) ext(blob(0.05, 0.035, 6, i + 96, 0.4), 0.012, '#A3A29C', FLAT(2.6 + Math.cos(i * 1.9) * 0.5, 0.122, -2.05 + Math.sin(i * 1.9) * 0.35, i), { seg: 1 });
    }
    {  // a wooden chair on its back: seat, tapered legs, stretchers, a back with its top rail and spindles (one snapped)
      const cm = M(1.95, 0.12 + 0.198, -3.72, -Math.PI / 2 + 0.15, -Math.PI / 2), cw = '#6B4E36', cl = '#5A4130';
      geo(RB(0.42, 0.035, 0.4, 0.01, 1), cw, at(cm, 0, 0.45, 0), { t: S.WOOD });
      for (const sx of [-1, 1]) {
        geo(new THREE.CylinderGeometry(0.016, 0.012, 0.44, 6), cl, at(cm, sx * 0.18, 0.22, 0.17));
        geo(new THREE.CylinderGeometry(0.018, 0.013, 0.9, 6), cl, at(cm, sx * 0.18, 0.45, -0.18));
        bx2(cm, sx * 0.17, sx * 0.19, 0.14, 0.16, -0.17, 0.17, cl);
      }
      bx2(cm, -0.17, 0.17, 0.1, 0.12, 0.165, 0.175, cl);
      geo(RB(0.4, 0.08, 0.024, 0.008, 1), cw, at(cm, 0, 0.85, -0.18), { t: S.WOOD });
      bx2(cm, -0.17, 0.17, 0.6, 0.63, -0.19, -0.17, cw);
      for (const [sx, h] of [[-0.06, 0.22], [0.06, 0.08]]) v.add(new THREE.CylinderGeometry(0.01, 0.01, h, 5), { c: cl }, at(cm, sx, 0.63 + h / 2, -0.18));
    }
    {   // a tyre: sidewalls bulging from the bead, a tread of blocks round the crown
      const P = [[0.19, -0.06], [0.22, -0.09], [0.28, -0.1], [0.34, -0.094], [0.37, -0.074], [0.382, -0.04], [0.382, 0.0], [0.382, 0.04], [0.37, 0.074], [0.34, 0.094], [0.28, 0.1], [0.22, 0.09], [0.19, 0.06], [0.178, 0.0], [0.19, -0.06]];
      let g = new THREE.LatheGeometry(V2(P), 36);
      const p = g.attributes.position, np = P.length;
      for (let i = 0; i < p.count; i++) {
        const seg = Math.floor(i / np), j = i % np, rr = Math.hypot(p.getX(i), p.getZ(i));
        if (rr < 0.375) continue;
        const k = 1 - 0.035 * ((seg + (P[j][1] > 0.02 ? 1 : 0)) % 2);   // blocks, staggered either side of the centre
        p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
      }
      g = smooth(g);
      geo(g, '#26292C', M(SX1 + 0.75, 0.1, -0.45));
    }
    {   // a dead cable out of a junction box on the beam: the box's lid hanging open, the flex, its frayed end
      const jx = 1.6, jy = FH - 0.14, jz = -2.5;
      box(jx - 0.07, jx + 0.07, jy - 0.06, jy, jz - 0.07, jz + 0.07, '#9A9C99', 0, { r: 0.01 });
      geo(new THREE.BoxGeometry(0.14, 0.006, 0.14), '#8A8C89', M(jx + 0.07, jy - 0.06, jz, 0, 0, -1.35).multiply(M(0.07, 0, 0)));
      const cv = new THREE.CatmullRomCurve3([V(jx, jy - 0.05, jz), V(jx + 0.12, 2.75, jz + 0.08), V(2.0, 2.1, -2.25), V(2.2, 1.62, -2.1)]);
      v.add(new THREE.TubeGeometry(cv, 18, 0.012, 4, false), { c: C.dark });
      const e = cv.getPointAt(1), tg = cv.getTangentAt(1);
      [['#C8423A', 0.5], ['#3B6FD9', -0.4], ['#C9A94E', 0.1]].forEach(([c, s]) => { const d = tg.clone().add(V(s * 0.6, 0, s * 0.4)).normalize(); rod(e, e.clone().addScaledVector(d, 0.05), 0.004, c, 4); rod(e.clone().addScaledVector(d, 0.05), e.clone().addScaledVector(d, 0.065), 0.0025, '#C98A4A', 3); });
    }
  }
  const g = v.build();
  let nTris = v.tris;
  for (const p of Object.values(anim)) { p.geo = p.vb.build(); p.geo.translate(-p.pivot.x, -p.pivot.y, -p.pivot.z); nTris += p.vb.tris; delete p.vb; }
  return { geo: g, tris: nTris, anim };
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
// what is bought: the loop sends it; standalone shows the finished shop unless ?decor=none or ?decor=sign,floor,...
const dq = q.get('decor');
let own = new Set(EMBED || dq === 'none' ? [] : dq ? dq.split(',') : DECOR);
const t0 = performance.now();
let shop = buildShop(own);
let buildMs = performance.now() - t0;
const mat = vbToonMaterial();
mat.uniforms.tDecal = { value: atlas };
const mesh = new THREE.Mesh(shop.geo, mat);
const shutter = new THREE.Mesh(buildShutter(), mat);
shutter.position.y = 2.6;
scene.add(mesh, shutter);
// the moving parts (buildShop's `anim`): one small mesh each round its pivot. A part with a glow of its own (a bulb, the
// cup sign, the cat's tag) gets a copy of the toon material that shares every uniform but adds uGlowK, so its light can
// stutter or breathe on its own
const glowMat = () => new THREE.ShaderMaterial({
  uniforms: { ...mat.uniforms, uGlowK: { value: 1 } }, vertexShader: mat.vertexShader, vertexColors: true, defines: { ...mat.defines },
  fragmentShader: mat.fragmentShader.replace('uniform float uNight;', 'uniform float uGlowK; uniform float uNight;').replace('float glow = vSurf.w;', 'float glow = vSurf.w * uGlowK;'),
});
const parts = {};
function syncParts() {
  for (const [k, o] of Object.entries(parts)) {
    const p = shop.anim[k];
    if (!p) { scene.remove(o); o.geometry.dispose(); if (o.material !== mat) o.material.dispose(); delete parts[k]; continue; }
    o.geometry.dispose(); o.geometry = p.geo; o.userData.p = p;
  }
  for (const [k, p] of Object.entries(shop.anim)) if (!parts[k]) {
    const o = new THREE.Mesh(p.geo, p.glow ? glowMat() : mat);
    o.position.copy(p.pivot); o.userData.p = p; parts[k] = o; scene.add(o);
  }
}
syncParts();
function rebuild(next) {   // the whole shop is one merged mesh: build it again with the new list
  own = new Set(next);
  const t = performance.now(), old = mesh.geometry;
  shop = buildShop(own); mesh.geometry = shop.geo; old.dispose(); syncParts();
  shopSpill.geometry.dispose(); shopSpill.geometry = shopSpills(own); setHalos(own); wets = wetList(own);
  buildMs = performance.now() - t;
}
// where each purchase lands: the camera goes there, the part appears in a puff of dust, then the camera goes home
const FOCUS = {
  clean: [1.8, 1.0, -1.8, 9, 7], wall: [1.5, 1.6, -2.8, 7, 5.5], floor: [1.8, 0.4, -1.4, 8, 6], facade: [1.0, 1.6, 1.3, 8, 6],
  sign: [0.5, 3.0, 1.3, 4.5, 3.4], awning: [0.7, 2.5, 2.0, 5.5, 4.2], porch: [1.6, 0.6, 2.3, 6, 4.5], counter: [0.25, 1.0, 0.7, 4.2, 3.2],
  shelf: [0.45, 2.0, -3.6, 4.2, 3.2], lights: [2.6, 2.4, -1.6, 6, 4.5], plants: [3.0, 1.4, -1.2, 7, 5.5], table: [3.5, 0.8, -2.6, 4.2, 3.2],
  window: [3.6, 1.9, -3.9, 3.6, 2.8], cup: [-0.6, 6.0, 0.15, 5.5, 5.0],
};
const puffs = [], puffMat = new THREE.MeshBasicMaterial({ color: '#F4EFE6', transparent: true, depthWrite: false });
function puff(x, y, z) {
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), puffMat.clone());
    const a = i * 2.39, r = 0.4 + (i % 4) * 0.25;
    m.position.set(x + Math.cos(a) * r * 0.5, y + (i % 3) * 0.3 - 0.3, z + Math.sin(a) * r * 0.5);
    m.userData = { v: V(Math.cos(a) * r, 0.6 + (i % 5) * 0.25, Math.sin(a) * r), t: 0 };
    fx(m); puffs.push(m);
  }
}
function puffFrame(dt) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const m = puffs[i], u = m.userData; u.t += dt;
    m.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - dt * 2.5);
    m.scale.setScalar(1 + u.t * 2.2); m.material.opacity = Math.max(0, 0.9 - u.t * 1.1);
    if (u.t > 0.85) { scene.remove(m); pipe.fx.splice(pipe.fx.indexOf(m), 1); m.geometry.dispose(); m.material.dispose(); puffs.splice(i, 1); }
  }
}
let decorJob = null;
function buy(next, focus) {
  const f = FOCUS[focus];
  if (!f) { rebuild(next); return; }
  clearTimeout(decorJob);
  if (typeof pan !== 'undefined') pan.set(0, 0, 0);
  yawOff = 0; Object.assign(goal, { t: [f[0], f[1], f[2]], fit: [f[3], f[4]], zoom: 1 });
  decorJob = setTimeout(() => {
    rebuild(next); puff(f[0], f[1], f[2]);
    decorJob = setTimeout(() => setView(EMBED ? 'loop' : 'full'), 2200);
  }, 900);
}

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

// ---- 2026-12-09 soft light on the ground ------------------------------------------------------------------------
// Each light lays a pool on what is under it: a flat quad with a radial falloff, added on top in the colour pass (a
// flat colour patch can't fade, it reads as a puddle). The shop's warm pools are one mesh, rebuilt with the shop and
// following its lights coming up; the city's cold ones another; each bare bulb its own (it stutters with its pool).
// Faint by day, full at night.
const spillTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 1], [0.2, 0.72], [0.45, 0.32], [0.7, 0.09], [1, 0]].forEach(([t, a]) => r.addColorStop(t, `rgba(255,255,255,${a})`));
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const spillMat = () => new THREE.MeshBasicMaterial({ map: spillTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function spillGeo(list) {   // [x, y, z, rx, rz, [r, g, b], ry]
  const P = [], U = [], Cc = [], I = [];
  list.forEach(([x, y, z, rx, rz, c, ry = 0], n) => {
    const cs = Math.cos(ry), sn = Math.sin(ry), col = new THREE.Color(...c);
    for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u * 2 - 1) * rx, lz = (w * 2 - 1) * rz;
      P.push(x + lx * cs + lz * sn, y, z - lx * sn + lz * cs); U.push(u, w); Cc.push(col.r, col.g, col.b);
    }
    I.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
  return g;
}
const WARM_L = [1.0, 0.62, 0.3], WARM_W = [0.95, 0.72, 0.45], COLD_L = [0.35, 0.6, 0.85], CYAN_L = [0.2, 0.62, 0.7];
function shopSpills(own) {   // the shop's warm light, by what has been bought
  const has = (k) => own.has(k), F = 0.124, L = [];
  const mid = (OPEN0 + OPEN1) / 2;
  L.push([mid, 0.004, SZ1 + 0.55, (OPEN1 - OPEN0) / 2 + 0.5, 0.75, WARM_L.map((c) => c * (has('lights') ? 0.55 : 0.32))]);   // out of the open front onto the walk
  if (has('awning')) L.push([0.7, 0.005, 2.25, 2.4, 0.85, WARM_W.map((c) => c * 0.5)]);   // the bulbs along the valance
  if (has('lights')) {
    for (const x of [2.4, 3.3, 4.2]) L.push([x, F, -2.5, 0.85, 0.85, WARM_L.map((c) => c * 0.55)]);   // pendants over the table
    L.push([3.1, F, -0.45, 2.1, 0.75, WARM_W.map((c) => c * 0.4)]);   // the string along the front beam
    L.push([0.25, F + 0.0005, 0.1, 1.3, 0.8, WARM_L.map((c) => c * 0.45)]);   // behind the counter
  }
  L.push([2.25, F + 0.001, -0.35, 0.45, 0.6, WARM_W.map((c) => c * (has('lights') ? 0.4 : 0.22))]);   // through the fridge doorway
  if (has('porch')) L.push([1.6, 0.006, 2.0, 0.9, 0.6, WARM_W.map((c) => c * 0.3)]);
  return spillGeo(L);
}
const shopSpill = fx(new THREE.Mesh(shopSpills(own), spillMat()));
const citySpill = fx(new THREE.Mesh(spillGeo([
  [-6.0, 0.004, 3.2, 1.7, 1.7, COLD_L.map((c) => c * 0.75)],   // the Order's light pylon
  [-2.85, 0.005, 2.1, 0.85, 0.55, COLD_L.map((c) => c * 0.5)],   // the vending machine's face
  ...[-1.6, 0.6, 2.1, 5.0].map((x) => [x, 0.006, 3.25, 0.42, 0.42, CYAN_L.map((c) => c * 0.55)]),   // each bollard's ring
]), spillMat()));
const bulbSpill = {};
for (const [k, x, z] of [[1, 3.3, -2.5], [2, 0.3, -0.5]]) bulbSpill[k] = fx(new THREE.Mesh(spillGeo([[x, 0.1245, z, 0.95, 0.95, WARM_L.map((c) => c * 0.6)]]), spillMat()));
let poolLevel = 0;   // the shop's lights coming up (pools() keeps it)
function spillFrame() {
  const n = VB_U.uNight.value, inside = 0.25 + 0.75 * n;
  shopSpill.material.opacity = inside * poolLevel;
  citySpill.material.opacity = n;
  for (const k of [1, 2]) { const o = bulbSpill[k]; o.visible = !!parts['bulb' + k]; o.material.opacity = inside * poolLevel * (k === 1 ? poolK[1] : poolK[0]); }
  _cr.setFromMatrixColumn(cam.matrixWorld, 0).normalize(); _cu.setFromMatrixColumn(cam.matrixWorld, 1).normalize(); cam.getWorldDirection(_cd);
  haloFrame(n); wetFrame(n);
}

// ---- 2026-12-09 halos and the wet street (ref: the dusk konbini, BV1g5Ji6MEnC) ----------------------------------
// Halos: a soft disc round every light, one quad each in a single mesh, turned to the camera every frame and pushed
// a little toward it so the wall a bulb hangs by doesn't cut its glow in half. Bulbs on moving parts ride their part.
const ZW1 = 3.6;
const haloMat = new THREE.MeshBasicMaterial({ map: spillTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
function haloList(own) {
  const has = (k) => own.has(k), L = [];
  const curve = (a, b, sag, step, f) => {   // the bulbs of string(), where it put them
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const c = new THREE.QuadraticBezierCurve3(a, mid, b), len = c.getLength();
    for (let s = step / 2; s < len; s += step) { const p = c.getPointAt(s / len); p.y -= 0.06; f(p); }
  };
  if (has('awning')) curve(V(OPEN0 - 0.1, 2.44, 2.35), V(OPEN1 + 0.1, 2.44, 2.35), 0.16, 0.36, (p) => L.push({ p, r: 0.2, c: WARM_W, g: 'shop', part: 'valance' }));
  if (has('lights')) {
    curve(V(RX, FH - 0.25, -0.42), V(SX1 - 0.2, FH - 0.25, -0.42), 0.25, 0.42, (p) => L.push({ p, r: 0.22, c: WARM_W, g: 'shop' }));
    for (const x of [2.4, 3.3, 4.2]) L.push({ p: V(x, 2.3, -2.5), r: 0.5, c: WARM_L, g: 'shop' });
  } else for (const [x, z, y, sd] of [[3.3, -2.5, 2.2, 1], [0.3, -0.5, 2.6, 2]]) L.push({ p: V(x, y + 0.015, z), r: 0.45, c: WARM_L, g: 'bulb' + sd, part: 'bulb' + sd });
  for (const x of [-1.6, 0.6, 2.1, 5.0]) L.push({ p: V(x, 0.63, ZW1 - 0.35), r: 0.18, c: CYAN_L, g: 'city' });   // the bollards' rings
  L.push({ p: V(-2.85, 1.05, 1.72), r: 0.6, s: 1.4, c: COLD_L, g: 'city' });   // the vending machine's face
  for (const y of [1.2, 2.3, 3.4]) L.push({ p: V(-6.0, y, 3.2), r: 0.4, c: COLD_L, g: 'city' });   // the Order's pylon
  return L;
}
let halos = [];
const halo = fx(new THREE.Mesh(new THREE.BufferGeometry(), haloMat));
halo.frustumCulled = false;
function setHalos(own) {
  halos = haloList(own);
  const n = halos.length, U = [], I = [];
  for (let i = 0; i < n; i++) { U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 12), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 12), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  halo.geometry.dispose(); halo.geometry = g;
}
setHalos(own);
const _hlp = new THREE.Vector3(), _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _cd = new THREE.Vector3();
const lightK = (g, n) => (g === 'city' ? n : n * poolLevel * (g === 'bulb1' ? poolK[1] : g === 'bulb2' ? poolK[0] : 1));
function haloAt(h) {   // where a light is now (a bulb on a part goes with it)
  _hlp.copy(h.p);
  const o = h.part && parts[h.part], a = h.part && shop.anim[h.part];
  if (o && a) { o.updateMatrixWorld(); o.localToWorld(_hlp.sub(a.pivot)); }
  return _hlp;
}
function haloFrame(n) {
  halo.visible = n > 0.01; if (!halo.visible) return;
  const pos = halo.geometry.attributes.position, col = halo.geometry.attributes.color;
  halos.forEach((h, i) => {
    const p = haloAt(h).addScaledVector(_cd, -h.r), k = lightK(h.g, n) * (h.part && h.g !== 'shop' ? 0.95 : 0.55), sx = h.r, sy = h.r * (h.s || 1);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => {
      pos.setXYZ(i * 4 + j, p.x + _cr.x * a * sx + _cu.x * b * sy, p.y + _cr.y * a * sx + _cu.y * b * sy, p.z + _cr.z * a * sx + _cu.z * b * sy);
      col.setXYZ(i * 4 + j, h.c[0] * k, h.c[1] * k, h.c[2] * k);
    });
  });
  pos.needsUpdate = col.needsUpdate = true;
}

// The wet street: one quad over the road (a faint film all over, standing water in its low spots) and one over the
// walk (only its puddles), wetness from a puddle noise. Each light's mirror image under the ground is found along the
// orthographic view line; where it lines up with a pixel, the pixel shows it, smeared down the screen the way wet
// asphalt stretches a light, wobbling with ripples. No reflection pass, a dozen lights summed per pixel.
const WET_N = 12;
const WU = {
  uLP: { value: Array.from({ length: WET_N }, () => new THREE.Vector4()) },   // xyz, smear across
  uLS: { value: Array.from({ length: WET_N }, () => new THREE.Vector4()) },   // rgb, smear down
  uD: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() },
  uSkyT: pipe.comp.uniforms.uSkyTop, uSkyB: pipe.comp.uniforms.uSkyBot, uTime: VB_U.uTime,
};
const wetMat = (base) => new THREE.ShaderMaterial({
  uniforms: { ...WU, uBase: { value: base } },
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  vertexShader: `varying vec3 vW; varying vec2 vUv;
    void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec4 uLP[${WET_N}], uLS[${WET_N}]; uniform vec3 uD, uR, uU, uSkyT, uSkyB; uniform float uTime, uBase;
    varying vec3 vW; varying vec2 vUv;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec2 q = vW.xz;
      float pn = n(q * 0.85 + 3.7) * 0.62 + n(q * 2.4 + 9.1) * 0.28 + n(q * 7.0) * 0.1;
      float pud = smoothstep(0.55, 0.59, pn);
      float edge = smoothstep(0.0, 0.025, vUv.x) * smoothstep(1.0, 0.975, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
      float wet = max(uBase, pud) * edge;
      float rip = sin(uTime * 1.7 + q.x * 11.0 + q.y * 7.0) + sin(uTime * 2.3 - q.x * 6.0 + q.y * 13.0);
      vec3 g = vec3(0.0);
      for (int i = 0; i < ${WET_N}; i++) {
        vec4 L = uLP[i], S = uLS[i];
        vec3 v = vec3(L.x, 2.0 * vW.y - L.y, L.z) - vW;   // to the light's mirror image
        vec3 pp = v - dot(v, uD) * uD;
        float dx = dot(pp, uR) + rip * 0.008 * (1.0 + 2.0 * pud), dy = dot(pp, uU);
        g += S.rgb * exp(-dx * dx / (L.w * L.w) - dy * dy / (S.w * S.w));
      }
      vec3 sky = mix(uSkyB, uSkyT, 0.6);
      float a = wet * mix(0.14, 0.42, pud);   // wet asphalt goes darker, standing water darker still, and shows the sky
      gl_FragColor = vec4(sky * a * 0.6 + g * wet * mix(0.35, 1.0, pud), a);
    }`,
});
const wetQuad = (x0, x1, z0, z1, y, base) => {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return fx(new THREE.Mesh(g, wetMat(base)));
};
wetQuad(-W + 0.05, W - 0.05, ZW1 + 0.02, W - 0.05, -0.183, 1);   // the road
wetQuad(-W + 0.05, W - 0.05, SZ1 + 0.05, ZW1 - 0.17, 0.017, 0);   // the walk
function wetList(own) {   // the lights the street mirrors: [x, y, z, across, down, colour, group]
  const L = [[(OPEN0 + OPEN1) / 2, 1.3, SZ1 - 0.2, 0.9, 0.55, WARM_L.map((c) => c * 0.9), 'shop']];   // the open front
  if (own.has('awning')) for (const x of [OPEN0 + 0.4, (OPEN0 + OPEN1) / 2, OPEN1 - 0.4]) L.push([x, 2.35, 2.35, 0.2, 0.5, WARM_W.map((c) => c * 0.8), 'shop']);
  L.push([-2.85, 1.05, 1.72, 0.32, 0.6, COLD_L.map((c) => c * 0.8), 'city']);
  for (const x of [-1.6, 0.6, 2.1, 5.0]) L.push([x, 0.63, ZW1 - 0.35, 0.05, 0.22, CYAN_L.map((c) => c * 1.4), 'city']);
  for (const y of [1.6, 3.2]) L.push([-6.0, y, 3.2, 0.06, 0.45, COLD_L, 'city']);
  return L.slice(0, WET_N);
}
let wets = wetList(own);
function wetFrame(n) {
  WU.uD.value.copy(_cd); WU.uR.value.copy(_cr); WU.uU.value.copy(_cu);
  for (let i = 0; i < WET_N; i++) {
    const w = wets[i], P = WU.uLP.value[i], S = WU.uLS.value[i];
    if (!w) { S.set(0, 0, 0, 1); continue; }
    const k = lightK(w[6], n);
    P.set(w[0], w[1], w[2], w[3]); S.set(w[5][0] * k, w[5][1] * k, w[5][2] * k, w[4]);
  }
}

// ---- 2026-12-09 life: what moves while nothing is being bought ----------------------------------------------------
// Shabby, it is unsteady: the bare bulbs swing and stutter, dust hangs in their light, the dead cable spits sparks (and
// the back bulb dips with them), the roof drips onto its own stain, the taped sign lifts, rubbish blows down the walk.
// Renovated, it is warm: steam off the lever machine and the whisk bowl, the valance lifting, the hanging pots swaying,
// the cup sign breathing at night with its ice turning. Always: the cat, the AC fan. Particles are colour pass only
// (pipe.fx); the dust, sparks, drops and scraps are one instanced mesh each.
const LIFE = q.get('life') !== '0';
const hash1 = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const wind = (t) => Math.max(0, Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.91 + 1.3) * 0.4);   // gusts, 0..1, with lulls
const _o = new THREE.Object3D(), _c = new THREE.Color();
function swarm(n, geo, colours, opt = {}) {
  const m = fx(new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: opt.double ? THREE.DoubleSide : THREE.FrontSide }), n));
  m.frustumCulled = false; m.count = n;
  for (let i = 0; i < n; i++) m.setColorAt(i, _c.set(colours[i % colours.length]));
  m.userData.ps = Array.from({ length: n }, (_, i) => ({ i, t: -1, p: V(), v: V(), life: 1, s: 1 }));
  return m;
}
const put = (m, i, p, s, rx = 0, ry = 0, rz = 0) => { _o.position.copy(p); _o.rotation.set(rx, ry, rz); _o.scale.setScalar(s); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); };
const hideAt = (m, i) => put(m, i, V(0, -99, 0), 0);
const ICO = new THREE.IcosahedronGeometry(1, 0);
// dust in the bulbs' light and in the slits of the boarded window: [x, z, y0, y1, r]
const DUST_AT = [[0.3, -0.5, 1.1, 2.6, 0.45], [3.3, -2.5, 1.0, 2.2, 0.45], [3.6, -3.7, 1.3, 2.5, 0.5]];
const dust = swarm(42, ICO, ['#F6E7C2', '#FFF4DA', '#E9D9B4']);
dust.userData.ps.forEach((d, i) => { const h = DUST_AT[i % 3], a = hash1(i) * 6.28, r = Math.sqrt(hash1(i + 50)) * h[4];
  Object.assign(d, { h, x: h[0] + Math.cos(a) * r, z: h[1] + Math.sin(a) * r, ph: hash1(i + 9), sp: 0.04 + 0.05 * hash1(i + 3), s: 0.007 + 0.007 * hash1(i + 7) }); });
// sparks off the frayed end of the dead cable: electric, a little too blue for an old flex
const SPARK_AT = V(2.2, 1.62, -2.1);
const sparks = swarm(16, new THREE.BoxGeometry(0.4, 0.4, 3), ['#E9FDFF', '#9BEBFF', '#FFF7C8']);
const flash = fx(new THREE.Mesh(ICO, new THREE.MeshBasicMaterial({ color: '#DFFBFF', transparent: true, depthWrite: false })));
flash.position.copy(SPARK_AT); flash.visible = false;
let lifeSlow = 1;   // the console can slow the particles down to look at them: __shop.slow(0.05)
let nextSpark = 4, sparkT = -9;
// drops: from the roof onto the floor's stain (shabby), with a ring where each lands; the AC unit's condensate
const drops = swarm(3, ICO, ['#CFE1E8']);
const RING = new THREE.RingGeometry(0.75, 1, 20).rotateX(-Math.PI / 2);
const ripples = [0, 1, 2].map(() => { const r = fx(new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: '#E2EEF2', transparent: true, depthWrite: false }))); r.visible = false; r.userData.t = 9; return r; });
const DROP_FROM = [[2.2, FH - 0.03, -1.8, 0.121, 2.7, 'leak'], [SX1 + 0.95, 0.04, -2.72, 0.001, 3.9, 'ac']];   // x, top, z, floor, every (s), when
// rubbish blowing down the walk: two scraps of paper and an Order flyer, its ink still faintly lit
const scraps = swarm(3, new THREE.PlaneGeometry(0.11, 0.08), ['#EAE4D3', '#D9CBA9', '#BFE6EE'], { double: true });
scraps.userData.ps.forEach((d, i) => Object.assign(d, { x: -6 + i * 4.3, z: 2.35 + i * 0.38, sp: 0.55 + 0.25 * hash1(i + 2), ph: hash1(i + 5) * 6 }));
// steam: soft puffs, each its own fading mesh
const STEAM_AT = [[-0.35, 1.9, -3.75, 'machine'], [0.65, 1.27, 0.55, 'bowl']];
const steam = Array.from({ length: 14 }, () => { const m = fx(new THREE.Mesh(ICO, new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, depthWrite: false, opacity: 0 }))); m.visible = false; m.userData.t = 9; return m; });
let steamNext = 0, steamI = 0;
let catLook = 0, catLookUntil = -1, catNextLook = 12;
function lifeFrame(dt, sec, P) {
  dt *= lifeSlow;
  const has = (k) => own.has(k), shabby = !has('clean'), g = wind(sec);
  for (const m of [dust, sparks, drops, scraps]) m.visible = LIFE;
  if (!LIFE) { flash.visible = false; ripples.forEach((r) => (r.visible = false)); steam.forEach((m) => (m.visible = false)); return; }
  // the moving parts
  for (const [k, o] of Object.entries(parts)) {
    const p = o.userData.p, sd = p.sd || 0;
    if (k.startsWith('bulb')) {
      o.rotation.set(0.04 * Math.sin(sec * 1.25 + sd * 2) * (0.5 + g), 0, 0.03 * Math.sin(sec * 0.93 + sd));
      // mostly a steady buzz; every few seconds a stutter; the back bulb dips hard when the cable sparks
      const ph = (sec + sd * 3.7) % (6.5 + sd * 1.9), stut = ph < 0.45 && hash1(Math.floor(sec * 18) + sd) > 0.45 ? 0.2 : 1;
      const dip = sd === 1 && sec - sparkT < 0.35 ? 0.1 + 0.4 * hash1(Math.floor(sec * 30)) : 1;
      const k2 = (0.94 + 0.06 * Math.sin(sec * 47 + sd)) * stut * dip;
      o.material.uniforms.uGlowK.value = k2; poolK[sd === 2 ? 0 : 1] = 0.45 + 0.55 * k2;
    } else if (k.startsWith('hang')) o.rotation.set(0.035 * Math.sin(sec * 1.1 + sd) * (0.4 + g), 0, 0.03 * Math.sin(sec * 0.8 + sd * 2));
    else if (k === 'valance') o.rotation.x = -(0.05 * g + 0.012 * Math.sin(sec * 7.3) * g);
    else if (k === 'cardsign') o.rotation.x = -(0.11 * g * g + 0.025 * Math.sin(sec * 9.1) * g);
    else if (k === 'fan') o.rotation.x += dt * (shabby ? 4 + 3.5 * Math.sin(sec * 0.6) : 9);   // shabby: it labours
    else if (k === 'fanRoof') o.rotation.y += dt * 7;
    else if (k === 'catBody') { o.scale.set(1, 1 + 0.035 * Math.sin(sec * 1.7), 1); o.material.uniforms.uGlowK.value = 0.35 + 0.65 * (Math.sin(sec * 2.2) > 0.4); }
    else if (k === 'catHead') o.rotation.set(0.25 * catLook * Math.sin(sec * 0.7), 0, 0.42 * catLook);
    else if (k === 'catTail') o.rotation.set(0, 0.22 * Math.sin(sec * 0.9) + 0.3 * Math.max(0, Math.sin(sec * 3.1)) * (Math.sin(sec * 0.31) > 0.6), 0);
    else if (k === 'cup') o.material.uniforms.uGlowK.value = 1 + VB_U.uNight.value * 0.55 * Math.sin(sec * 1.3);
    else if (k === 'ice') { o.rotation.y = sec * 0.22; o.position.y = p.pivot.y + 0.035 * Math.sin(sec * 0.9); }
  }
  if (!parts.bulb1) poolK[1] = 1; if (!parts.bulb2) poolK[0] = 1;
  // the cat looks up while the drone is overhead, and now and then for nothing
  if (sec > catNextLook) { catLookUntil = sec + 2.5; catNextLook = sec + 14 + 12 * hash1(Math.floor(sec)); }
  catLook += ((P.cone > 0.01 || P.d > 0.05 || sec < catLookUntil ? 1 : 0) - catLook) * (1 - Math.exp(-dt * 3));
  // dust: drifting slowly, glinting as it turns
  dust.userData.ps.forEach((d) => {
    if (!shabby) { hideAt(dust, d.i); return; }
    const h = d.h, u = (sec * d.sp + d.ph) % 1, y = h[3] - u * (h[3] - h[2]);
    put(dust, d.i, V(d.x + 0.08 * Math.sin(sec * 0.4 + d.ph * 9), y, d.z + 0.08 * Math.cos(sec * 0.33 + d.ph * 7)), d.s * (0.45 + 0.55 * Math.abs(Math.sin(sec * 2 + d.ph * 20))) * Math.min(1, u * 6, (1 - u) * 6));
  });
  dust.instanceMatrix.needsUpdate = true;
  // sparks: a burst every 6-15 s while the cable is there
  if (shabby && sec > nextSpark) { sparkT = sec; nextSpark = sec + 6 + 9 * hash1(Math.floor(sec * 7)); sparks.userData.ps.forEach((d) => {
    const a = hash1(d.i + sec) * 6.28, up = hash1(d.i * 3 + sec);
    Object.assign(d, { t: 0, life: 0.35 + 0.5 * hash1(d.i + 11 + sec), p: SPARK_AT.clone(), v: V(Math.cos(a) * (0.5 + up), -0.3 + up * 1.6, Math.sin(a) * (0.5 + up)) }); }); }
  { const ft = (sec - sparkT) * lifeSlow; flash.visible = LIFE && shabby && ft < 0.12; flash.scale.setScalar(0.07 * (1 - ft / 0.12)); }
  sparks.userData.ps.forEach((d) => {
    if (d.t < 0 || d.t > d.life || !shabby) { d.t = -1; hideAt(sparks, d.i); return; }
    d.t += dt; d.v.y -= 7 * dt; d.p.addScaledVector(d.v, dt);
    _o.position.copy(d.p); _o.lookAt(d.p.clone().add(d.v)); _o.scale.setScalar(0.024 * (1 - d.t / d.life)); _o.updateMatrix(); sparks.setMatrixAt(d.i, _o.matrix);
  });
  sparks.instanceMatrix.needsUpdate = true;
  // drops and their rings
  DROP_FROM.forEach(([x, top, z, floor, every, when], i) => {
    const on = when === 'ac' || !has('floor'), u = ((sec + i * 1.3) % every), fall = Math.sqrt(2 * (top - floor) / 9.8), hang = 0.6;
    if (!on) { hideAt(drops, i); return; }
    if (u < hang) put(drops, i, V(x, top - 0.012 * (u / hang), z), 0.012 * (0.4 + 0.6 * u / hang));   // the drop gathers
    else if (u < hang + fall) { const tf = u - hang; put(drops, i, V(x, top - 0.012 - 4.9 * tf * tf, z), 0.013); _o.scale.set(0.011, 0.02, 0.011); _o.updateMatrix(); drops.setMatrixAt(i, _o.matrix); }
    else { hideAt(drops, i); const r = ripples[i]; if (r.userData.t > 1 && u - hang - fall < dt * 1.5) { r.userData.t = 0; r.position.set(x, floor + 0.002, z); } }
  });
  drops.instanceMatrix.needsUpdate = true;
  ripples.forEach((r) => { r.userData.t += dt; const t = r.userData.t; r.visible = t < 0.9; if (r.visible) { r.scale.setScalar(0.02 + t * 0.16); r.material.opacity = 0.7 * (1 - t / 0.9); } });
  // scraps tumbling down the walk, faster in a gust
  scraps.userData.ps.forEach((d) => {
    const on = shabby || d.i === 2;   // renovated: only the flyer still blows about
    if (!on) { hideAt(scraps, d.i); return; }
    d.x += dt * d.sp * (0.25 + 1.6 * g); if (d.x > 6.1) d.x = -6.1;
    const hop = Math.abs(Math.sin(d.x * 2.3 + d.ph)) * 0.14 * g;
    put(scraps, d.i, V(d.x, 0.012 + hop, d.z + 0.15 * Math.sin(d.x * 0.7 + d.ph)), 1, hop > 0.02 ? d.x * 5 : -Math.PI / 2, d.x * 0.8 + d.ph, hop > 0.02 ? d.x * 3 : 0);
  });
  scraps.instanceMatrix.needsUpdate = true;
  // steam
  if (sec > steamNext) {
    steamNext = sec + 0.32;
    const src = STEAM_AT[steamI % 2], m = steam[steamI++ % steam.length];
    m.userData = { t: 0, x: src[0] + (hash1(sec) - 0.5) * 0.06, y: src[1], z: src[2] + (hash1(sec + 1) - 0.5) * 0.05, ph: hash1(sec + 2) * 6, k: src[3] === 'machine' ? 1 : 0.8 };
  }
  steam.forEach((m) => {
    const u = m.userData; u.t += dt; const life = 2.2; m.visible = u.t < life;
    if (!m.visible) return;
    const t = u.t / life;
    m.position.set(u.x + 0.06 * Math.sin(u.t * 2 + u.ph) * t + 0.12 * g * t, u.y + 0.32 * u.t * u.k, u.z + 0.04 * Math.cos(u.t * 1.7 + u.ph) * t);
    m.scale.setScalar((0.035 + 0.1 * t) * u.k);
    m.material.opacity = 0.62 * Math.min(1, t * 5) * (1 - t);
  });
}

// ---- the cast (pilot 2026-12-08): a Meshy-built regular, rebuilt to the cast look (tools/cast/build_meshy_char.py).
// The body is flat palette colour under the same toon light as the shop; the face is a drawn 2x2 expression sheet
// on its own thin mesh (colour pass only: no outline round it), its cell picked by a UV offset.
// ?cast=0 hides them; ?face=0..3 holds one expression (0 calm, 1 happy, 2 blink, 3 surprised).
const CAST_H = 1.4;   // the model is 1.2 m: a 1.68 m chibi (big head, short legs) against the 1.05 m counter
const FACE_CELL = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]];   // glTF UVs run top-down
const cast = [];
const castShow = { counter: !EMBED, sit: !EMBED };
// 2026-12-09: Xiaoxing v2 (design/characters/xiaoxing_v2: c01 art-toy style, Y2K track jacket; tools/cast/build_cast_v2.py)
// keeps Meshy's rendered texture and a baked face (no expression sheet yet); ?cast=pilot shows the flat-painted pilot.
const CAST_SRC = q.get('cast') === 'pilot' ? 'TallGirlC.glb' : 'Xiaoxing.glb';
if (q.get('cast') !== '0') new GLTFLoader().load(`assets/models/characters/${CAST_SRC}`, (g) => {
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

// ---- 2026-12-09 guests at the window: Order's grey citizens, five Meshy models in the city's greys (the beanie kid in
// design/characters/grey_citizen, then design/characters/citizens_v1: office worker, student, grandma, delivery man,
// Seoul street styling off Pinterest; tools/cast/build_citizen.py). Each guest's number picks one and a height. They come down the walk from the east, queue
// at the walk-up counter (the first faces the counter, the rest line up along the walk behind), and leave west past
// Order's vending machine. proto/loop sends the queue as {cmd: 'guests', list: [{no, type, next, wait, by}]} twice a
// second; tapping one posts {type: 'guest', no} back. The loop has no ticket stickers (2026-12-09): each tag carries
// the number, a wait bar, the regular making it (head + progress ring), and a ring on the one the cup makes next.
// Order's inspector is a robot with no model yet: a CRT-blue tag holding its place in line. Standalone: ?guests=n keeps n in line. The idle pose is the walk clip held at its passing
// frame (legs together, arms down) with a slow sway and breath written on top (memory: animation-in-code).
const GUEST_H = 1.4, GUEST_SPEED = 1.15, WALK_Z = 2.55, MAX_LINE = 6;
const LINE = (i) => (i === 0 ? V(0.15, 0, 1.68) : V(0.25 + 0.78 * i, 0, 1.92));
const guests = [], guestTpl = {};
// file, height (x GUEST_H on the 1.2 m Meshy rig)
// [file, height, pace, cadence]: a short-stepping clip walks slower on quicker steps (the office worker's long coat
// walks at half stride, tools/cast/build_citizen.py stride=0.5: 0.65 of the speed at 1.3 the cadence, so no skating)
const CITIZENS = [['Citizen', 1], ['CitizenOffice', 1.07, 0.65, 1.3], ['CitizenStudent', 0.9], ['CitizenGrandma', 0.84], ['CitizenDelivery', 1.14]];
const tagLayer = document.createElement('div');
tagLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;font:700 11px/1 system-ui,sans-serif';
document.body.appendChild(tagLayer);
function citizenKind(g, h, pace = 1, cad = 1) {   // one model: its walk made in place and the frame it stands in
  const clip = g.animations.find((a) => a.name === 'Walk') || g.animations[0];
  // in place: the clip carries the hips forward; the page moves the guest itself
  const hp = clip.tracks.find((t) => /Hips\.position$/.test(t.name));
  if (hp) for (let i = 0; i < hp.values.length; i += 3) { hp.values[i] = hp.values[0]; hp.values[i + 2] = hp.values[2]; }
  // the passing frame: where the two feet are closest along the walk
  const probe = SkeletonUtils.clone(g.scene), mx = new THREE.AnimationMixer(probe), a = mx.clipAction(clip).play();
  const lf = probe.getObjectByName('LeftFoot'), rf = probe.getObjectByName('RightFoot'), p1 = V(), p2 = V();
  let bestT = 0, bestD = 1e9;
  for (let t = 0; t < clip.duration; t += clip.duration / 48) {
    a.time = t; mx.update(0); probe.updateMatrixWorld(true);
    const d = Math.abs(lf.getWorldPosition(p1).z - rf.getWorldPosition(p2).z);
    if (d < bestD) { bestD = d; bestT = t; }
  }
  return { g, clip, passT: bestT, h, pace, cad };
}
if (q.get('guests') !== '0') {
  const loader = new GLTFLoader();
  const only = q.get('citizen');   // ?citizen=Office shows one kind
  const list = only ? CITIZENS.filter(([f]) => f === 'Citizen' + only || (only === 'Beanie' && f === 'Citizen')) : CITIZENS;
  Promise.allSettled(list.map(([f, h, pace, cad]) => loader.loadAsync(`assets/models/characters/${f}.glb`).then((g) => citizenKind(g, h, pace, cad)))).then((rs) => {
    guestTpl.kinds = rs.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (!guestTpl.kinds.length) return;
    guestTpl.g = true;
    if (!EMBED) syncGuests(Array.from({ length: +(q.get('guests') ?? 3) }, (_, i) => ({ no: i + 1, type: 'named' })));
    else if (guestTpl.pending) syncGuests(guestTpl.pending);
  });
}
function makeTag() {
  const tag = document.createElement('div');
  tag.style.cssText = 'position:absolute;transform:translate(-50%,-100%);padding:3px 6px 4px;border-radius:9px;white-space:nowrap;opacity:0;transition:opacity .3s,scale .25s;text-align:center';
  tagLayer.appendChild(tag); return tag;
}
function makeGuest(it) {
  if (it.type === 'std') {   // the inspector: its place in line and a tag, no body (yet)
    const o = new THREE.Group(); scene.add(o);
    const gu = { no: it.no, type: it.type, marker: true, h: GUEST_H * 0.82, o, tag: makeTag(), path: [], leaving: false, walking: false, sway: 0 };
    guests.push(gu); return gu;
  }
  const kind = guestTpl.kinds[(it.no * 3) % guestTpl.kinds.length];   // in turn (3 is prime to 4 and 5): a line of five is five people
  const { g, clip } = kind, o = SkeletonUtils.clone(g.scene);
  const h = GUEST_H * kind.h * (0.96 + 0.08 * hash1(it.no * 7.3));   // and no two quite the same height
  o.scale.setScalar(h);
  o.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.material = charToonMaterial(m.material.map, { glow: 0.1 }); } });
  const from = hash1(it.no) < 0.5 ? 7.4 : 6.9;
  o.position.set(from, 0, WALK_Z + 0.3 * hash1(it.no + 2)); o.rotation.y = -Math.PI / 2;
  scene.add(o);
  const mixer = new THREE.AnimationMixer(o), act = mixer.clipAction(clip).play();
  act.time = hash1(it.no + 5) * clip.duration;
  const tag = makeTag();
  const gu = { no: it.no, type: it.type, kind, h, o, mixer, act, tag, path: [], leaving: false, walking: true, sway: hash1(it.no + 9) * 6 };
  guests.push(gu); return gu;
}
function routeTo(gu, dest) {   // along the walk's middle, then in to the spot
  const p = gu.o.position;
  gu.path = Math.abs(p.z - WALK_Z) > 0.2 && Math.abs(p.x - dest.x) > 0.3 ? [V(p.x, 0, WALK_Z), V(dest.x, 0, WALK_Z), dest] : [V(dest.x, 0, WALK_Z), dest];
  if (Math.abs(p.x - dest.x) < 0.3) gu.path = [dest];
}
function syncGuests(list) {
  if (!guestTpl.g) { guestTpl.pending = list; return; }
  const want = list.slice(0, MAX_LINE);
  for (const gu of guests) if (!gu.leaving && !want.some((x) => x.no === gu.no)) {   // served: off west, past Order's machine
    gu.leaving = true; const p = gu.o.position; gu.path = gu.marker ? [] : [V(p.x, 0, WALK_Z + 0.2), V(-7.6, 0, WALK_Z + 0.2)];
  }
  want.forEach((it, i) => {
    let gu = guests.find((x) => x.no === it.no && !x.leaving);
    if (!gu) gu = makeGuest(it);
    gu.type = it.type; gu.slot = i; gu.st = it;
    const dest = LINE(i);
    if (!gu.dest || gu.dest.distanceTo(dest) > 0.01) {
      gu.dest = dest;
      if (gu.marker) gu.o.position.copy(dest); else routeTo(gu, dest);
    }
  });
}
const _hp = V(), _gq = new THREE.Quaternion(), _ge = new THREE.Euler();
function guestFrame(dt, sec) {
  const aw = innerWidth, ah = innerHeight;
  for (let i = guests.length - 1; i >= 0; i--) {
    const gu = guests[i], p = gu.o.position;
    let moving = false;
    while (!gu.marker && gu.path.length) {
      const tgt = gu.path[0], d = V(tgt.x - p.x, 0, tgt.z - p.z), L = d.length();
      if (L < 0.02) { gu.path.shift(); continue; }
      const step = Math.min(L, GUEST_SPEED * (gu.kind?.pace || 1) * dt);
      p.addScaledVector(d.normalize(), step);
      const yaw = Math.atan2(d.x, d.z);
      gu.o.rotation.y += Math.atan2(Math.sin(yaw - gu.o.rotation.y), Math.cos(yaw - gu.o.rotation.y)) * Math.min(1, dt * 10);
      moving = true; break;
    }
    if (gu.leaving && !gu.path.length) { scene.remove(gu.o); gu.tag.remove(); guests.splice(i, 1); continue; }
    if (gu.marker) { /* no body */ }
    else if (moving) { gu.idle = null; gu.act.paused = false; gu.act.timeScale = 1.1 * gu.kind.cad; gu.mixer.update(dt); }
    else {   // standing: the passing frame, a slow weight shift and breath; the first faces the counter, the rest the one ahead
      if (!gu.idle) {   // pose it once (a paused action is not re-applied every frame), then keep its spine and head
        gu.act.time = gu.kind.passT; gu.act.paused = true; gu.mixer.update(0);
        const sp = gu.o.getObjectByName('Spine'), hd = gu.o.getObjectByName('Head');
        gu.idle = { sp, hd, sq: sp?.quaternion.clone(), hq: hd?.quaternion.clone() };
      }
      const face = gu.slot === 0 ? Math.PI : -Math.PI / 2 + 0.35;
      gu.o.rotation.y += Math.atan2(Math.sin(face - gu.o.rotation.y), Math.cos(face - gu.o.rotation.y)) * Math.min(1, dt * 6);
      const { sp, hd, sq, hq } = gu.idle;
      if (sp) sp.quaternion.copy(sq).multiply(_gq.setFromEuler(_ge.set(0, 0, Math.sin(sec * 0.7 + gu.sway) * 0.025)));
      if (hd) hd.quaternion.copy(hq).multiply(_gq.setFromEuler(_ge.set(Math.sin(sec * 0.45 + gu.sway * 2) * 0.03, 0, 0)));
    }
    // the tag over the head: its place in line
    gu.o.getWorldPosition(_hp); _hp.y += gu.h * 1.08; _hp.project(cam);
    const show = !gu.leaving && !moving && Math.abs(_hp.x) < 1 && Math.abs(_hp.y) < 1;
    gu.tag.style.opacity = show ? 1 : 0;
    gu.tag.style.left = `${(_hp.x * 0.5 + 0.5) * aw}px`; gu.tag.style.top = `${(-_hp.y * 0.5 + 0.5) * ah}px`;
    drawTag(gu);
  }
}
// a guest's tag: number (a feeling order adds ?), the wait bar, the regular making it, a ring if the cup makes it next
const TAG = { feel: ['#A8BC72', '#17120F'], std: ['#1E252C', '#BFD3E6'], named: ['#17120F', '#ECE7DE'] };
function drawTag(gu) {
  const s = gu.st || {}, [bg, fg] = TAG[gu.type] || TAG.named;
  const no = `#${String(gu.no).padStart(2, '0')}`;
  const label = gu.type === 'feel' ? `${no} ?` : gu.type === 'std' ? `${no} 秩序` : no;
  const key = `${label}|${gu.type}|${s.next ? 1 : 0}|${s.by ? s.by.code : ''}`;
  const t = gu.tag;
  if (t._key !== key) {
    t._key = key;
    t.style.background = bg; t.style.color = fg;
    t.style.outline = s.next ? `2px solid ${gu.type === 'feel' ? '#17120F' : '#A8BC72'}` : 'none'; t.style.outlineOffset = '2px';
    t.style.scale = s.next ? '1.18' : '1';
    t.style.fontFamily = gu.type === 'std' ? 'ui-monospace,Consolas,monospace' : '';
    const who = s.by ? `<span data-r style="display:inline-block;vertical-align:middle;margin-left:4px;width:20px;height:20px;border-radius:50%;padding:2px;box-sizing:border-box;background:conic-gradient(#A8BC72 0%,#3A332D 0)"><img src="${s.by.img}" alt="" style="width:16px;height:16px;border-radius:50%;object-fit:cover;object-position:50% 18%;background:#ECE7DE;display:block"></span>` : '';
    t.innerHTML = `<span style="vertical-align:middle">${label}</span>${who}<i data-w style="display:block;height:3px;margin-top:3px;border-radius:2px;background:${gu.type === 'feel' ? 'rgba(23,18,15,.25)' : 'rgba(236,231,222,.22)'}"><u style="display:block;height:100%;width:0;border-radius:2px;background:${fg}"></u></i>`;
  }
  const w = Math.round((s.wait || 0) * 20) / 20, bar = t.querySelector('[data-w] u');
  if (bar && bar._w !== w) { bar._w = w; bar.style.width = `${w * 100}%`; bar.style.background = w >= 1 ? '#FF6B4A' : fg; }
  const r = s.by && t.querySelector('[data-r]'), p = s.by ? Math.round(s.by.prog * 40) / 40 : 0;
  if (r && r._p !== p) { r._p = p; r.style.background = `conic-gradient(#A8BC72 ${p * 100}%,#3A332D 0)`; }
}
function guestAt(x, y) {   // the guest nearest a tap on screen, within reach of their body
  let best = null, bd = 1e9;
  for (const gu of guests) {
    if (gu.leaving) continue;
    for (const h of [0.35, 0.75, 1.1]) {
      gu.o.getWorldPosition(_hp); _hp.y += gu.h * h; _hp.project(cam);
      const d = Math.hypot((_hp.x * 0.5 + 0.5) * innerWidth - x, (-_hp.y * 0.5 + 0.5) * innerHeight - y);
      if (d < bd) { bd = d; best = gu; }
    }
  }
  return bd < Math.max(28, innerHeight * 0.05) ? best : null;
}

// light pools: inside warm (bar, table), the awning, the vending machine (cold), the LED lamp (cold), the cup sign
const WARM = [1.75, 1.15, 0.6], POOLS = [
  [0.3, 2.3, -0.1, 3.6, WARM], [3.5, 2.3, -2.6, 3.4, WARM], [0.7, 2.3, 2.0, 3.0, [1.5, 1.05, 0.6]],
  [-2.85, 1.1, 2.1, 2.4, [0.75, 0.95, 1.25]], [-5.6, 4.0, 3.3, 4.6, [1.0, 1.15, 1.4]], [-0.6, 5.0, 0.6, 2.6, [1.1, 1.4, 0.8]],
];
const SHOP_POOLS = [0, 1, 2, 5];   // these come up as the shutter rolls
const poolK = [1, 1, 1, 1, 1, 1];   // the bare bulbs' stutter reaches their pools (0: the counter bulb, 1: the back room's)
function pools(k) { poolLevel = k; setLightPools(POOLS.map((p, i) => (SHOP_POOLS.includes(i) ? [...p.slice(0, 4), p[4].map((c) => c * k * poolK[i])] : p))); }

// ---- times of day (the street trial's numbers: vtower/index.html)
const TIMES = {
  day:   { night: 0, t: { sun: [1.22, 1.12, 0.98], shade: [0.47, 0.54, 0.66], skyc: [0.62, 0.74, 0.84], top: '#9fc9de', bot: '#eef3ee' } },
  // 2026-12-09 warm inside, cool outside (ref: the dusk konbini, BV1g5Ji6MEnC): dusk is the blue hour just after the
  // sun has gone, a low peach rim on what faces west and everything else lavender-blue, so the shop's light is the
  // one warm thing in the street; night leans indigo
  dusk:  { night: 0.62, t: { sun: [1.02, 0.7, 0.6], shade: [0.29, 0.32, 0.53], skyc: [0.44, 0.49, 0.74], top: '#46578f', bot: '#efb79f' } },
  night: { night: 1, t: { sun: [0.3, 0.35, 0.62], shade: [0.14, 0.17, 0.31], skyc: [0.19, 0.23, 0.44], top: '#141c3b', bot: '#38436e' } },
};
const PIXT = {
  day:   { sun: [1.18, 1.10, 1.0], shade: [0.58, 0.54, 0.76], skyc: [0.66, 0.66, 0.82], top: '#E4E1EC', bot: '#F1EFF4' },
  dusk:  { sun: [1.25, 0.86, 0.62], shade: [0.46, 0.42, 0.66], skyc: [0.74, 0.62, 0.74], top: '#B9B0D6', bot: '#F4D3C4' },
  night: { sun: [0.30, 0.34, 0.58], shade: [0.17, 0.18, 0.32], skyc: [0.22, 0.24, 0.44], top: '#1B1D33', bot: '#2E3050' },
};
// the sun comes from the front-left (behind the camera's left shoulder) so the open room is lit, not in its own shade
const AIR = {
  day:   { dir: [-0.3, 0.8, 0.55], den: 0.006, hf: 0.10, sun: 1.0, amb: 0.3, lamp: 0, haze: [0.86, 0.92, 0.98], lift: [0.04, 0.05, 0.055], gain: [1.02, 1.0, 0.97], con: 0.08, vig: 0.12 },
  dusk:  { dir: [-0.8, 0.32, 0.5], den: 0.014, hf: 0.07, sun: 1.6, amb: 0.2, lamp: 0.85, haze: [0.66, 0.68, 0.94], lift: [0.03, 0.03, 0.07], gain: [1.02, 0.98, 0.97], con: 0.16, vig: 0.26 },
  night: { dir: [-0.4, 0.8, 0.45], den: 0.014, hf: 0.14, sun: 0.3, amb: 0.25, lamp: 1, haze: [0.55, 0.62, 0.95], lift: [0.012, 0.016, 0.04], gain: [1.06, 1.0, 0.92], con: 0.14, vig: 0.34 },
};
const hourT = (h) => (h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night');
let mode = q.get('r') || 'toon',   // 2026-12-09: toon by default (the pixel look was dropped 12-07; ?r=pixel keeps it)
    curT = q.get('t') || hourT(new Date().getHours());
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
document.getElementById('d-none').onclick = () => rebuild([]);
document.getElementById('d-all').onclick = () => rebuild(DECOR);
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
const lift = (e) => {
  if (e.type === 'pointerup' && drag && drag.moved < 8 && ptrs.size === 1) {   // a tap on a guest in line: that order
    const gu = guestAt(e.clientX, e.clientY);
    if (gu) { lastTap = 0; if (EMBED) parent.postMessage({ type: 'guest', no: gu.no }, '*'); else gu.o.rotation.y += 0.6; }
  }
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) drag = null;
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (pinch && ptrs.size >= 2) {
    const f = twoF();
    zoomAt(pinch.z * f.d / pinch.d, f.mx, f.my);
    panPx(f.mx - pinch.mx, f.my - pinch.my);   // two fingers also carry it
    let da = f.a - pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); turn(da);   // and twist it round (the shop turns with the fingers)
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
  skin.visible = holoSkin.uniforms.uAmt.value > 0.01; tank.visible = skin.visible && own.has('cup');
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
  castFrame(dt, sec); guestFrame(dt, sec); puffFrame(dt); lifeFrame(dt, sec, P); spillFrame();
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
    else if (m.cmd === 'decor') buy(m.own || [], m.focus);
    else if (m.cmd === 'guests') syncGuests(m.list || []);
  });
  parent.postMessage({ type: 'ready', who: 'shop' }, '*');
}
window.__shop = { parts, get anim() { return shop.anim; }, spark: () => { nextSpark = 0; }, slow: (k) => { lifeSlow = k; }, pipe, scene, guests, syncGuests, setView, setTime, setMode, POOLS, setYaw: (v) => { yawOff = v; }, goal, pan, buy, DECOR, get own() { return [...own]; }, open: () => { openT = 1; opening = null; tap.classList.add('off'); } };
