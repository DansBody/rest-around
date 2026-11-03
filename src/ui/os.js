// Refillit OS: the Mac OS 8 window kit the in-game UI is drawn with (style in os.css). Pixel icons are tiny
// bitmaps ('#' ink, 'o' fill, '.' clear) turned into crisp SVG; CSS colours them through --pi-ink / --pi-fill.
const NS = 'http://www.w3.org/2000/svg';

const BITMAPS = {
  build: ['............', '...######...', '..#oooooo#..', '..#oooooo#..', '...######...', '.....##.....', '.....##.....', '.....##.....', '.....##.....', '.....##.....', '....####....', '............'],
  staff: ['............', '...##...##..', '..#oo#.#oo#.', '..#oo#.#oo#.', '...##...##..', '............', '..####.####.', '.#oooo#oooo#', '.#oooo#oooo#', '.#oooo#oooo#', '.##########.', '............'],
  menu: ['...#..#..#..', '....#..#....', '...#..#..#..', '............', '.#########..', '.#ooooooo###', '.#ooooooo#.#', '.#ooooooo###', '..#ooooo#...', '...#####....', '.#########..', '............'],
  train: ['....####....', '...#oooo#...', '..#oo##oo#..', '..#o#..#o#..', '..#oo##oo#..', '...#oooo#...', '....####....', '...#o##o#...', '..#o#..#o#..', '..##....##..', '............', '............'],
  market: ['............', '.##########.', '#o#o#o#o#o##', '#oooooooooo#', '.##########.', '.#........#.', '.#.###..#.#.', '.#.#o#..#.#.', '.#.#o#....#.', '.##########.', '............', '............'],
  settings: ['.....##.....', '..##.##.##..', '..#oo##oo#..', '.##o####o##.', '##o##..##o##', '...#....#...', '...#....#...', '##o##..##o##', '.##o####o##.', '..#oo##oo#..', '..##.##.##..', '.....##.....'],
  today: ['....####....', '.####oo####.', '.#oooooooo#.', '.#oooooo#o#.', '.#ooooo#oo#.', '.##ooo#ooo#.', '.#o#o#oooo#.', '.#oo#ooooo#.', '.#oooooooo#.', '.#o######o#.', '.##########.', '............'],
  friends: ['............', '..###..###..', '.#ooo##ooo#.', '#oooooooooo#', '#oooooooooo#', '#oooooooooo#', '.#oooooooo#.', '..#oooooo#..', '...#oooo#...', '....#oo#....', '.....##.....', '............'],
  skills: ['....#.......', '....#.......', '...#o#......', '.##ooo##....', '...#o#......', '....#....#..', '....#...#o#.', '.......#ooo#', '........#o#.', '.........#..', '............', '............'],
  alert: ['.....##.....', '....#oo#....', '....#oo#....', '...#oooo#...', '...#o##o#...', '..#oo##oo#..', '..#oo##oo#..', '.#ooo##ooo#.', '.#oooooooo#.', '#oooo##oooo#', '############', '............'],
  coin: ['..####..', '.#oooo#.', '#oo##oo#', '#o#oo#o#', '#oo##oo#', '.#oooo#.', '..####..', '........'],
  star: ['....#....', '....#....', '...#o#...', '..#ooo#..', '##ooooo##', '..#ooo#..', '...#o#...', '....#....', '....#....'],
  clock: ['..####..', '.#oooo#.', '#ooo#oo#', '#ooo#oo#', '#ooo##o#', '#oooooo#', '.#oooo#.', '..####..'],
  cup: ['..#.#.#...', '...#.#....', '.#######..', '.#ooooo###', '.#ooooo#.#', '.#ooooo###', '..#ooo#...', '#########.'],
  share: ['.....#......', '....#o#.....', '...#ooo#....', '..#.#o#.#...', '....#o#.....', '.##.#o#.##..', '.#..#o#..#..', '.#...#...#..', '.#.......#..', '.#.......#..', '.#########..', '............'],
  map: ['............', '.##########.', '.#oo#oo#oo#.', '.#oo#oo#oo#.', '.##########.', '.#oo#..#oo#.', '.#oo#..#oo#.', '.##########.', '.#oo#oo#oo#.', '.#oo#oo#oo#.', '.##########.', '............'],
  fast: ['........', '#..#....', '##.##...', '#o##o#..', '#oo#oo#.', '#o##o#..', '##.##...', '#..#....'],
  // the overlay's bubbles and floating numbers (PIX_ICONS below)
  heart: ['............', '..##....##..', '.#oo#..#oo#.', '#oooo##oooo#', '#oooooooooo#', '#oooooooooo#', '.#oooooooo#.', '..#oooooo#..', '...#oooo#...', '....#oo#....', '.....##.....', '............'],
  angry: ['............', '.###....###.', '.#oo#..#oo#.', '.##o#..#o##.', '...##..##...', '............', '............', '...##..##...', '.##o#..#o##.', '.#oo#..#oo#.', '.###....###.', '............'],
  drop: ['.....##.....', '.....##.....', '....#oo#....', '....#oo#....', '...#oooo#...', '..#oooooo#..', '..#oooooo#..', '..#oooooo#..', '..#oooooo#..', '...#oooo#...', '....####....', '............'],
  zzz: ['.......oooo.', '.........o..', '........o...', '.......oooo.', '............', '.#####......', '....#.......', '...#........', '..#.........', '.#####......', '............', '............'],
  note: ['....#######.', '....#ooooo#.', '....#######.', '....#.....#.', '....#.....#.', '....#.....#.', '..###...###.', '.#oo#..#oo#.', '.#oo#..#oo#.', '..##....##..', '............', '............'],
  menucard: ['..########..', '..#oooooo#..', '..########..', '..#......#..', '..#.####.#..', '..#......#..', '..#.####.#..', '..#......#..', '..#.###..#..', '..#......#..', '..########..', '............'],
  hourglass: ['.##########.', '..#oooooo#..', '..#oooooo#..', '...#oooo#...', '....#oo#....', '.....##.....', '.....##.....', '....#..#....', '...#....#...', '..#..oo..#..', '..#oooooo#..', '.##########.'],
  diamond: ['.....##.....', '....#oo#....', '...#oooo#...', '..#oooooo#..', '.#oooooooo#.', '#oooooooooo#', '.#oooooooo#.', '..#oooooo#..', '...#oooo#...', '....#oo#....', '.....##.....', '............'],
  bolt: ['.....####...', '....#ooo#...', '....#oo#....', '...#oo#.....', '...#ooo###..', '..#oooooo#..', '..###oo#....', '....#o#.....', '....#o#.....', '...#o#......', '...##.......', '............'],
  gift: ['............', '..##....##..', '.#oo#..#oo#.', '..#oo##oo#..', '############', '#oooo##oooo#', '############', '.#ooo##ooo#.', '.#ooo##ooo#.', '.#ooo##ooo#.', '.##########.', '............'],
};

/** A pixel icon `px` screen pixels per bitmap pixel. Each row's runs of one colour become one rect. */
export function pixIcon(name, px = 2, cls = '') {
  const rows = BITMAPS[name] || BITMAPS.cup;
  const w = rows[0].length, ht = rows.length;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${ht}`);
  svg.setAttribute('width', w * px); svg.setAttribute('height', ht * px);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', 'pix pix-' + name + (cls ? ' ' + cls : ''));
  svg.setAttribute('aria-hidden', 'true');
  rows.forEach((row, y) => {
    for (let x = 0; x < w;) {
      const c = row[x];
      let n = 1;
      while (x + n < w && row[x + n] === c) n++;
      if (c !== '.') {
        const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', n); r.setAttribute('height', 1);
        r.setAttribute('class', c === '#' ? 'pk' : 'po');
        svg.appendChild(r);
      }
      x += n;
    }
  });
  return svg;
}

const INK = '#1F2A4A', DENIM = '#3F5DAA', DENIM_2 = '#6A84C8', CORAL = '#E5664A';
/** Manifest icon ids drawn on canvases (the overlay's bubbles, floating numbers, tags) as pixel icons: [bitmap, fill]. */
export const PIX_ICONS = {
  emote_heart: ['heart', CORAL], emote_angry: ['angry', CORAL], emote_sad: ['drop', DENIM_2], emote_zzz: ['zzz', DENIM],
  emote_sparkle: ['skills', DENIM_2], emote_note: ['note', DENIM], emote_broken: ['alert', CORAL], emote_menu: ['menucard', DENIM],
  emote_wait: ['hourglass', DENIM_2], icon_patience: ['hourglass', DENIM_2], icon_coin: ['coin', CORAL], icon_points: ['diamond', DENIM],
  icon_energy: ['bolt', DENIM_2], icon_gift: ['gift', CORAL], icon_star: ['star', DENIM], icon_clock: ['clock', DENIM],
};

/** A pixel icon on a canvas, `px` canvas pixels per bitmap pixel, centred on a square; marked `pixel` so it is drawn
 *  without smoothing (assets.drawIcon). */
export function pixCanvas(name, px, fill = DENIM, ink = INK) {
  const rows = BITMAPS[name] || BITMAPS.cup;
  const w = rows[0].length, ht = rows.length, n = Math.max(w, ht);
  const c = document.createElement('canvas');
  c.width = c.height = n * px;
  const ctx = c.getContext('2d'), ox = Math.floor((n - w) / 2), oy = Math.floor((n - ht) / 2);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    ctx.fillStyle = ch === '#' ? ink : fill;
    ctx.fillRect((ox + x) * px, (oy + y) * px, px, px);
  }));
  c.pixel = true;
  return c;
}
