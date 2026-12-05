// Pixel art for Ocean Drive.
// A pixel holds either a hex color or a slot name. Slots become CSS classes, so one drawing serves day and night,
// and the lifeguard towers can come in different colors.

export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rnd = rng(23);

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

// Night version of a day color: darker and pushed toward blue-violet.
export const dusk = (c) => {
  const [r, g, b] = hex(c);
  return toHex([r * 0.26 + 16, g * 0.22 + 14, b * 0.32 + 50]) + c.slice(7);
};

export class Px {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.p = new Array(w * h).fill(null);
  }
  set(x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c;
  }
  get(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.p[y * this.w + x] : null;
  }
  rect(x0, y0, x1, y1, c) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, typeof c === 'function' ? c(x, y, dx, dy) : c);
      }
  }
  line(pts, r, c) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n;
        const y = y0 + ((y1 - y0) * k) / n;
        if (r < 0.6) this.set(x, y, c);
        else this.ellipse(x, y, r, r, c);
      }
    }
  }
  draw(o, ox = 0, oy = 0) {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (o.get(x, y)) this.set(ox + x, oy + y, o.get(x, y));
    return this;
  }
  map(fn) {
    const o = new Px(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.get(x, y)) o.set(x, y, fn(this.get(x, y), x, y));
    return o;
  }
}

export const mirror = (px) => {
  const o = new Px(px.w, px.h);
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (px.get(x, y)) o.set(px.w - 1 - x, y, px.get(x, y));
  return o;
};

// Nearest-neighbor rotation about the center, into a canvas big enough for the result.
export function rotate(px, deg) {
  const a = (deg * Math.PI) / 180;
  const W = Math.ceil(Math.abs(px.w * Math.cos(a)) + Math.abs(px.h * Math.sin(a))) + 1;
  const H = Math.ceil(Math.abs(px.w * Math.sin(a)) + Math.abs(px.h * Math.cos(a))) + 1;
  const o = new Px(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - W / 2;
      const dy = y + 0.5 - H / 2;
      const sx = Math.floor(dx * Math.cos(a) + dy * Math.sin(a) + px.w / 2);
      const sy = Math.floor(-dx * Math.sin(a) + dy * Math.cos(a) + px.h / 2);
      const c = px.get(sx, sy);
      if (c) o.set(x, y, c);
    }
  return o;
}

export function ascii(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length));
  const o = new Px(w, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => ch !== '.' && ch !== ' ' && o.set(x, y, pal[ch])));
  return o;
}

const short = (c) => (c.length === 7 && c[1] === c[2] && c[3] === c[4] && c[5] === c[6] ? `#${c[1]}${c[3]}${c[5]}` : c);

// One stroked <path> per color or slot: each row run is a horizontal line through the pixel centers, moved to relatively.
export function paths(px) {
  const by = new Map();
  for (let y = 0; y < px.h; y++) {
    let x = 0;
    while (x < px.w) {
      const c = px.get(x, y);
      if (!c) {
        x++;
        continue;
      }
      let n = 1;
      while (px.get(x + n, y) === c) n++;
      const o = by.get(c);
      const move = o ? `m${x - o.x} ${y - o.y}` : `M${x} ${y}.5`;
      by.set(c, { d: (o ? o.d : '') + `${move}h${n}`, x: x + n, y });
      x += n;
    }
  }
  return [...by]
    .map(([c, { d }]) => `<path ${c[0] === '#' ? `stroke='${short(c)}'` : `class='${c}'`} d='${d.replace(/ -/g, '-')}'/>`)
    .join('');
}

export const def = (id, ...layers) => `<g id='${id}'>${layers.map(paths).join('')}</g>`;

// ---------- lettering ----------

const FONT = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  L: ['#..', '#..', '#..', '#..', '###'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  ' ': ['..', '..', '..', '..', '..'],
};
export const textWidth = (s) => [...s].reduce((w, ch) => w + FONT[ch][0].length + 1, -1);
function letter(px, ch, x, y, c) {
  FONT[ch].forEach((row, dy) => [...row].forEach((v, dx) => v === '#' && px.set(x + dx, y + dy, c)));
}
function text(px, s, x, y, c) {
  for (const ch of s) {
    letter(px, ch, x, y, c);
    x += FONT[ch][0].length + 1;
  }
}

// ---------- beach and street ----------

// A palm drawn from a seed, so no two look alike: a curved ringed trunk leaning by `lean` and a crown of drooping fronds.
export function palm(h, lean, seed) {
  const r = rng(seed);
  const W = 56;
  const H = h + 20;
  const px = new Px(W, H);
  const bx = 28 - lean;
  const cx = 28 + Math.round((r() - 0.5) * 4);
  const cy = 13;
  const bend = (r() - 0.5) * 4;
  for (let i = 0; i <= h; i++) {
    const t = i / h;
    const x = bx + (cx - bx) * (1 - (1 - t) ** 2) + Math.sin(t * Math.PI) * bend;
    const wdt = t < 0.3 ? 3 : 2;
    for (let k = 0; k < wdt; k++) px.set(x + k - 1, H - 1 - i, i % 3 === 0 ? 'pr' : k === wdt - 1 ? 'pe' : 'pt');
  }
  const n = 7 + Math.floor(r() * 3);
  for (let f = 0; f < n; f++) {
    const deg = -180 + (f + 0.5) * (180 / n) + (r() - 0.5) * 18 + (f % 2 ? 0 : 180 * (r() < 0.25 ? 1 : 0));
    const len = 12 + Math.floor(r() * 8);
    const droop = 0.3 + r() * 1.2;
    const a = (deg * Math.PI) / 180;
    for (let st = 0; st <= len; st++) {
      const t = st / len;
      const x = cx + Math.cos(a) * st;
      const y = cy + Math.sin(a) * st + droop * t * t * len * 0.55;
      px.set(x, y, 'ps');
      const hang = Math.round((1 - t) * 3 + 1);
      for (let k = 1; k <= hang; k++) px.set(x, y + k, k === 1 ? 'p1' : 'p2');
      if (st % 2 === 0) px.set(x, y - 1, 'ph');
    }
  }
  for (const [dx, dy] of [[-1, 1], [1, 1], [0, 2]]) px.set(cx + dx, cy + dy, 'pc');
  return px;
}

// A tuft of beach grass for the foot of the palms; tall tufts are dune grass with seed heads.
export function tuft(seed, tall = false) {
  const r = rng(seed);
  const H = tall ? 12 : 7;
  const px = new Px(14, H);
  for (let i = 0; i < (tall ? 11 : 9); i++) {
    const x = 1 + Math.floor(r() * 12);
    const h = tall ? 5 + Math.floor(r() * 7) : 2 + Math.floor(r() * 5);
    const lean = r() < 0.5 ? -1 : 1;
    for (let y = 0; y < h; y++) px.set(x + (y > h / 2 ? lean : 0), H - 1 - y, y === h - 1 ? (tall ? 'xy' : 'xh') : 'xg');
  }
  return px;
}

// Striped lifeguard hut on stilts with a ramp and a red-over-yellow flag. Stripes and roof are slots c1-c3, r1-r3.
export function lifeguard() {
  const px = new Px(38, 36);
  for (const x of [7, 12, 22, 27]) {
    px.rect(x, 22, x, 35, 'lg');
    px.rect(x + 1, 22, x + 1, 35, 'ls');
  }
  px.line([[8, 24], [22, 33]], 0.4, 'ls');
  px.line([[22, 24], [8, 33]], 0.4, 'ls');
  px.rect(3, 20, 32, 21, 'dk');
  px.rect(3, 19, 32, 19, 'dt');
  for (const x of [26, 29, 32]) px.rect(x, 15, x, 18, 'lg');
  px.rect(26, 15, 32, 15, 'lg');
  px.rect(5, 6, 24, 9, 'c1');
  px.rect(5, 10, 24, 13, 'c2');
  px.rect(5, 14, 24, 18, 'c3');
  px.rect(8, 9, 21, 12, 'wn');
  px.rect(8, 9, 10, 9, 'wh');
  px.rect(23, 6, 24, 18, '#00000022');
  px.rect(3, 5, 26, 5, 'r1');
  px.rect(4, 4, 25, 4, 'r2');
  px.rect(6, 3, 23, 3, 'r2');
  px.rect(9, 2, 20, 2, 'r3');
  px.rect(14, 0, 14, 1, 'lg');
  px.rect(15, 0, 18, 0, 'fa');
  px.rect(15, 1, 18, 1, 'fb');
  px.line([[32, 21], [37, 35]], 0.4, 'dk');
  px.line([[33, 21], [38, 35]], 0.4, 'ls');
  return px;
}

export function flamingo(alt = false) {
  const pal = { P: 'fp', p: 'fq', w: 'fw', k: 'fk', y: 'fy', l: 'fq' };
  const standing = [
    '.PP.....', 'PPyk....', '.P..k...', '.P......', '..P.....', '..P.....', '.P......', '.PP.....', '.PPPPPp.', 'PwwPPPPp',
    '..PPPPp.', '....l...', '....l...', '....ll..', '....l.l.', '....l...', '...ll...',
  ];
  const preening = [
    '........', '........', '........', '........', '........', '...PP...', '..PwP...', '..P.Pk..', '.P...k..', '.PPPPPp.',
    'PwwPPPPp', '..PPPPp.', '...l.l..', '...l.l..', '...l.l..', '...l.l..', '..ll.ll.',
  ];
  return ascii(alt ? preening : standing, pal);
}

export function sandTile() {
  const r = rng(31);
  const W = 96;
  const H = 34;
  const px = new Px(W, H);
  for (let x = 0; x < W; x++) {
    const wet = 6 + Math.round(Math.sin(x / 5.3) * 1.2 + Math.sin(x / 2.1) * 0.6);
    const deep = 24 + Math.round(Math.sin(x / 9.7 + 1) * 1.5);
    for (let y = 0; y < H; y++) px.set(x, y, y < wet ? 'sf' : y >= deep ? 'sg' : 'sa');
  }
  // Wind ripples: shallow arcs, a shadow line with a lit edge above, in small parallel groups.
  for (let k = 0; k < 9; k++) {
    const x0 = Math.floor(r() * W);
    const y0 = 10 + Math.floor(r() * 20);
    const len = 8 + Math.floor(r() * 10);
    for (let j = 0; j < 1 + Math.floor(r() * 3); j++)
      for (let i = 0; i < len; i++) {
        const x = (x0 + i + j * 3) % W;
        const y = y0 + j * 3 + (i > len * 0.25 && i < len * 0.75 ? 1 : 0);
        if (y >= H) continue;
        px.set(x, y, 'sr');
        if (i > 1 && i < len - 2) px.set(x, y - 1, 'sl');
      }
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * W);
    const y = 8 + Math.floor(r() * (H - 8));
    if (px.get(x, y) === 'sa' || px.get(x, y) === 'sg') px.set(x, y, i % 3 ? 'sb' : 'sc');
  }
  for (const [x, y] of [[17, 14], [58, 27], [83, 11]]) {
    px.rect(x, y, x + 1, y, 'sd');
    px.set(x, y - 1, 'se');
  }
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1]]) px.set(40 + dx, 19 + dy, 'so');
  return px;
}

// Foam where the sea meets the sand, over a band of wet sand.
export function foamTile() {
  const px = new Px(48, 3);
  for (let x = 0; x < 48; x++) {
    const foam = Math.sin(x / 3.1) + Math.sin(x / 7.3) > 0.2;
    px.set(x, 0, foam ? 'fo' : 'fx');
    px.set(x, 1, foam && x % 5 ? 'fo' : 'wt');
    px.set(x, 2, 'wt');
  }
  return px;
}

// Sidewalk, curb, then asphalt.
export function streetTile() {
  const r = rng(41);
  const px = new Px(48, 16);
  for (let x = 0; x < 48; x++) {
    px.set(x, 0, x % 12 === 0 ? 'sp' : 'sw');
    px.set(x, 1, x % 12 === 6 ? 'sp' : 'sw');
    px.set(x, 2, 'cb');
    px.set(x, 3, 'cs');
    for (let y = 4; y < 16; y++) {
      const n = r();
      px.set(x, y, n < 0.07 ? 'ak' : n < 0.12 ? 'al' : 'as');
    }
  }
  return px;
}

export function waveTile(seed, slot, h) {
  const r = rng(seed);
  const px = new Px(64, h);
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(r() * 58);
    const y = Math.floor(r() * h);
    px.rect(x, y, x + 2 + Math.floor(r() * 4), y, slot);
  }
  return px;
}

// ---------- things on the sand ----------
// Small, low and sandy-toned at night, so they sit in the beach without pulling the eye.
// Slots: xr red, xw white, xb blue, xy yellow, xp pink, xt teal, xo orange, xk dark,
// xs castle sand, xd castle shadow, xe castle highlight, xg and xh beach grass.

const SHADOW = '#00000022';

export function beachBall() {
  const px = new Px(8, 9);
  const cols = ['xr', 'xw', 'xb', 'xw', 'xy', 'xw'];
  px.ellipse(4, 4, 3.6, 3.6, (x, y, dx, dy) => cols[Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 6) % 6]);
  px.set(2, 2, 'xw');
  px.rect(1, 8, 6, 8, SHADOW);
  return px;
}

// A towel lying flat, seen at an angle, with stripes.
export function towel(a, b) {
  const px = new Px(24, 5);
  for (let y = 0; y < 5; y++) for (let x = 4 - y; x < 22 - y; x++) px.set(x, y, Math.floor((x + y) / 3) % 2 ? a : b);
  return px;
}

export function sandcastle() {
  const px = new Px(18, 14);
  px.rect(13, 0, 13, 4, 'xk');
  px.rect(14, 0, 16, 1, 'xr');
  px.rect(10, 5, 16, 10, 'xs');
  for (const x of [10, 12, 14, 16]) px.set(x, 4, 'xs');
  px.rect(1, 7, 6, 10, 'xs');
  for (const x of [1, 3, 5]) px.set(x, 6, 'xs');
  px.rect(0, 10, 17, 13, 'xs');
  px.rect(16, 5, 16, 10, 'xd');
  px.rect(6, 7, 6, 10, 'xd');
  px.rect(17, 10, 17, 13, 'xd');
  px.rect(8, 11, 9, 13, 'xd');
  px.rect(10, 5, 15, 5, 'xe');
  px.rect(1, 7, 5, 7, 'xe');
  px.rect(0, 10, 16, 10, 'xe');
  return px;
}

export function bucket() {
  const px = new Px(12, 8);
  px.rect(1, 2, 6, 7, 'xb');
  px.rect(2, 7, 5, 7, 'xb');
  px.rect(1, 4, 6, 4, 'xw');
  px.rect(1, 2, 6, 2, 'xk');
  px.set(0, 1, 'xk');
  px.set(7, 1, 'xk');
  px.rect(1, 0, 6, 0, 'xk');
  px.line([[8, 1], [10, 5]], 0.4, 'xy');
  px.rect(9, 5, 11, 7, 'xr');
  return px;
}

// A beach umbrella, tilted, with its shadow on the sand.
export function parasol(a, b) {
  const p = new Px(24, 26);
  for (let y = 0; y < 7; y++) {
    const half = Math.round(Math.sqrt(1 - ((6 - y) / 7) ** 2) * 11);
    for (let x = 12 - half; x < 12 + half; x++) p.set(x, y, Math.floor((x - 12 + 24) / 3) % 2 ? a : b);
  }
  for (let x = 1; x < 23; x++) if (x % 3 === 1) p.set(x, 7, Math.floor((x - 12 + 24) / 3) % 2 ? a : b);
  p.rect(12, 0, 12, 0, 'xk');
  p.rect(12, 7, 12, 25, 'xk');
  const t = rotate(p, -10);
  const px = new Px(t.w, t.h + 1);
  px.rect(Math.floor(t.w / 2) - 7, t.h, Math.floor(t.w / 2) + 5, t.h, SHADOW);
  px.draw(t, 0, 0);
  return px;
}

// A surfboard stuck upright in the sand.
export function surfboard() {
  const px = new Px(7, 22);
  px.ellipse(3.5, 10, 2.6, 10, (x, y) => (x === 3 ? 'xw' : 'xo'));
  px.rect(1, 19, 5, 21, 'xd');
  px.rect(0, 21, 6, 21, 'xd');
  return px;
}

export function flipflops() {
  return ascii(['.pp..pp.', 'pkp.pkp.', 'ppp.ppp.', 'ppp.ppp.', '.p...p..'], { p: 'xp', k: 'xk' });
}

export function cooler() {
  const px = new Px(10, 8);
  px.rect(0, 2, 9, 7, 'xt');
  px.rect(0, 2, 9, 3, 'xw');
  px.rect(3, 0, 6, 0, 'xk');
  px.set(3, 1, 'xk');
  px.set(6, 1, 'xk');
  px.rect(9, 2, 9, 7, SHADOW);
  return px;
}

// A low deck chair with a striped seat and back.
export function lounger() {
  const px = new Px(20, 10);
  for (let i = 0; i < 6; i++) px.set(14 + i * 0.6, 2 + i, 'xk');
  for (let x = 1; x < 15; x++) px.set(x, 6, x % 4 < 2 ? 'xb' : 'xw');
  for (let i = 0; i < 6; i++) px.set(13 + i * 0.6, 1 + i, i % 2 ? 'xb' : 'xw');
  px.rect(1, 7, 16, 7, 'xk');
  for (const x of [2, 15]) px.rect(x, 8, x, 9, 'xk');
  return px;
}

// A beach volleyball net between two poles.
export function volleyNet() {
  const px = new Px(36, 18);
  for (const x of [1, 34]) px.rect(x, 1, x, 17, 'xk');
  px.rect(1, 2, 34, 2, 'xw');
  for (let y = 3; y <= 7; y++) for (let x = 2; x <= 33; x++) if ((x + y) % 3 === 0) px.set(x, y, 'xw');
  px.rect(1, 8, 34, 8, 'xw');
  px.rect(0, 17, 2, 17, SHADOW);
  px.rect(33, 17, 35, 17, SHADOW);
  return px;
}

// A kayak lying on the sand with its paddle.
export function kayak() {
  const px = new Px(28, 7);
  for (let x = 0; x < 26; x++) {
    const d = Math.abs(x - 12.5) / 12.5;
    const top = d > 0.85 ? 2 : 1;
    px.rect(x + 1, top, x + 1, d > 0.92 ? 3 : 4, 'xo');
  }
  px.rect(11, 1, 15, 1, 'xk');
  px.line([[3, 6], [25, 5]], 0.4, 'xk');
  px.rect(2, 6, 4, 6, 'xy');
  px.rect(24, 5, 26, 5, 'xy');
  px.rect(3, 5, 24, 5, SHADOW);
  return px;
}

// Three surfboards leaning in a wooden rack.
export function surfRack() {
  const px = new Px(20, 26);
  [['xo', 4], ['xt', 10], ['xp', 16]].forEach(([c, cx], i) => px.ellipse(cx, 11 + i, 2.5, 10, (x) => (x === cx ? 'xw' : c)));
  for (const x of [0, 19]) px.rect(x, 9, x, 25, 'xk');
  px.rect(0, 15, 19, 15, 'xk');
  px.rect(0, 25, 19, 25, SHADOW);
  return px;
}

// ---------- sky ----------

export function cloud(blobs, w, h) {
  const c = new Px(w, h);
  for (const [cx, cy, r] of blobs) c.ellipse(cx, cy, r, r * 0.9, 'q1');
  return c.map((col, x, y) => (y >= h - 1 ? 'q3' : y >= h - 3 ? 'q2' : col));
}

export const cloudShapes = [
  [[[8, 8, 5], [15, 6, 6], [23, 6, 5.5], [29, 9, 4], [4, 10, 3]], 34, 13],
  [[[6, 6, 4], [12, 5, 5], [18, 6, 4]], 24, 10],
  [[[8, 10, 5], [16, 7, 7], [26, 6, 7], [34, 9, 5.5], [40, 11, 3.5]], 44, 15],
];

export function sun() {
  const s = new Px(25, 25);
  s.ellipse(12.5, 12.5, 10.5, 10.5, (x, y, dx, dy) => (dx + dy < -0.7 ? '#fffbe0' : dx * dx + dy * dy > 0.72 ? '#ffd45c' : '#fff1a8'));
  return s;
}

// Soft glow rings, drawn at a coarser scale than the sprites.
export function glowRings(r, color, steps) {
  const s = Math.ceil(r * 2);
  const g = new Px(s, s);
  steps.forEach(([k, a]) => g.ellipse(s / 2, s / 2, r * k, r * k, color + a));
  return g;
}

// Full moon of diameter d art pixels, lit from the upper left, with craters.
export function moon(d) {
  const k = d / 40;
  const m = new Px(d, d);
  m.ellipse(d / 2, d / 2, 18 * k, 18 * k, (x, y, dx, dy) => (dx + dy > 0.8 ? '#e6cfe4' : dx + dy < -1.05 ? '#fff8fb' : '#fbeaf2'));
  const crater = (cx, cy, r) => m.ellipse(cx * k, cy * k, r * k, r * k, (x, y) => (m.get(x, y) ? (x + 0.5 < cx * k ? '#dcc4dc' : '#f0dceb') : null));
  crater(13, 13, 3.6);
  crater(25, 23, 4.6);
  crater(12, 26, 2.6);
  crater(26, 10, 2.2);
  crater(20, 31, 1.8);
  return m;
}

export function crossStar() {
  return ascii(['..s..', '..S..', 'sSWSs', '..S..', '..s..'], { s: '#9a7fd6', S: '#e2d2ff', W: '#fffafc' });
}

export function flashStar() {
  return ascii(['...s...', '...S...', '..sWs..', 'sSWWWSs', '..sWs..', '...S...', '...s...'], { s: '#b08fe6', S: '#f0ddff', W: '#ffffff' });
}

export function shootingStar() {
  const s = new Px(16, 9);
  for (let i = 0; i < 15; i++) {
    const a = Math.round(255 * (1 - i / 15) ** 1.4)
      .toString(16)
      .padStart(2, '0');
    s.set(i, 8 - Math.floor(i * 0.55), i < 2 ? '#ffffff' : `#ffd9f0${a}`);
  }
  s.set(1, 7, '#ffffff');
  return s;
}

// A fireball: hot head at the bottom left, a thick tail cooling from gold to pink to violet up and to the right.
export function meteor() {
  const s = new Px(36, 20);
  for (let i = 0; i < 32; i++) {
    const x = 3 + i;
    const y = 16 - Math.floor(i * 0.5);
    const a = Math.round(255 * (1 - i / 32) ** 1.2)
      .toString(16)
      .padStart(2, '0');
    const c = i < 3 ? '#fff6d8' : i < 9 ? `#ffc85a${a}` : i < 18 ? `#ff6fa8${a}` : `#a77bff${a}`;
    s.set(x, y, c);
    if (i < 14) s.set(x, y - 1, c);
    if (i < 6) s.set(x, y + 1, c);
  }
  for (const [x, y] of [[2, 15], [2, 16], [2, 17], [3, 18], [4, 18], [1, 16]]) s.set(x, y, '#ffe9a866');
  s.rect(3, 15, 4, 17, '#ffffff');
  return s;
}

export function ufo() {
  return ascii(
    [
      '..........cCCc..........',
      '........cCCWWCCc........',
      '.......cCCCCWCCCc.......',
      '....mmmmmmmmmmmmmmmm....',
      '..MMMMMMMMMMMMMMMMMMMM..',
      '.MMMMMMMMMMMMMMMMMMMMMM.',
      'MMMMMMMMMMMMMMMMMMMMMMMM',
      '.dddddddddddddddddddddd.',
      '....dddddddddddddddd....',
      '.......dddd..dddd.......',
    ],
    { c: '#58d8cc', C: '#b9fff6', W: '#ffffff', m: '#e4def5', M: '#a59cc8', d: '#6a6290' },
  );
}
export function ufoLights(odd) {
  const px = new Px(24, 10);
  for (let x = odd ? 4 : 2; x < 23; x += 4) px.set(x, 6, odd ? '#ff6fa8' : '#ffd84f');
  return px;
}
// Tractor beam: widens downward and fades out.
export function beam() {
  const px = new Px(24, 44);
  for (let y = 0; y < 44; y++) {
    const half = 6 + (y / 43) * 6;
    const a = Math.round(0x66 * (1 - y / 48))
      .toString(16)
      .padStart(2, '0');
    for (let x = 0; x < 24; x++) if (Math.abs(x + 0.5 - 12) <= half) px.set(x, y, `${y % 4 === 0 ? '#e6fffb' : '#9ff5ea'}${a}`);
  }
  return px;
}

// Small plane towing a banner: banner on the left, the plane flying to the right.
export function bannerPlane(label) {
  const bw = textWidth(label) + 6;
  const px = new Px(bw + 27, 11);
  px.rect(0, 1, bw - 1, 9, '#fffaf2');
  px.rect(0, 9, bw - 1, 9, '#e6ddd0');
  px.rect(0, 1, 0, 9, '#e6ddd0');
  text(px, label, 3, 3, '#e4466e');
  px.line([[bw, 5], [bw + 8, 4]], 0.4, '#9aa0aa');
  const P = bw + 8;
  ['.##................', '.###.......###.....', '.####......###.....', '.#################.', '..###rrrrrrrrrrr##|', '...#############..|', '........k...k......'].forEach(
    (row, y) =>
      [...row].forEach((ch, x) => {
        const c = { '#': y === 5 ? '#e0a82e' : y < 3 ? '#ffc93c' : '#ffd84f', r: '#ef476f', k: '#3a3a48', '|': '#6a6a78' }[ch];
        if (c) px.set(P + x, y + 2, c);
      }),
  );
  px.rect(P + 12, 5, P + 13, 5, '#3b6f8a');
  return px;
}

// ---------- sea life ----------
// Slots: dp dolphin, db belly, de eye; wb whale, wl whale highlight; sx foam, sy spray.

const dolphinLevel = ascii(
  ['..........DD..........', '.........DDD..........', '.D.....DDDDDDDDDDD....', 'DD...DDDDDDDDDDDDDDD..', '.DDDDDDDDDDDDDDDDDDEDD', 'DD...BBBBBBBBBBBBBBDD.', '.D.....BBBBBBBBBB.....'],
  { D: 'dp', B: 'db', E: 'de' },
);
export const dolphin = (deg) => (deg ? rotate(dolphinLevel, deg) : dolphinLevel);

export const splash = (big) =>
  big
    ? ascii(['..y.....y..', 'y...y.y...y', '..y.xxx.y..', '.x.xxxxx.x.', 'xxxxxxxxxxx'], { x: 'sx', y: 'sy' })
    : ascii(['.y...y.', '..y.y..', 'x.xxx.x', '.xxxxx.'], { x: 'sx', y: 'sy' });
export const ripple = () => ascii(['..xxxxxx..', 'xx......xx', '..xxxxxx..'], { x: 'sx' });

export const whaleBack = (sink = 0) => {
  const rows = ['............WWW.................', '..........WWWWWWWWW.............', '......LLLLLLLLLLLLLLLLLLL.......', '...WWWWWWWWWWWWWWWWWWWWWWWWW....', '.WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'];
  return ascii([...rows.slice(sink, 5), rows[5]], { W: 'wb', L: 'wl', x: 'sx' });
};
export const whaleTail = (low = 0) => {
  const rows = ['WW................WW', 'WWW..............WWW', '.WWWW..........WWWW.', '..WWWWWW....WWWWWW..', '....WWWWWWWWWWWW....', '.......WWWWWW.......', '........WWWW........', '........WWWW........', '........WWWW........'];
  return ascii([...rows.slice(0, rows.length - low), '....xxxxxxxxxxxx....'], { W: 'wb', x: 'sx' });
};
export const spout = (big) =>
  big
    ? ascii(['y.y.y.y', '.y.x.y.', 'y.xxx.y', '..xxx..', '...x...', '...x...', '...x...'], { x: 'sx', y: 'sy' })
    : ascii(['.y.y.', 'y.x.y', '..x..', '..x..'], { x: 'sx', y: 'sy' });

// A glint on the water: a short bright dash with a faint cross.
export const glint = () => ascii(['..s..', 'sWWWs', '..s..'], { W: 'gw', s: 'gs' });
