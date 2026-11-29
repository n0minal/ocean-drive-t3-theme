// Pixel art for Ocean Drive.
// A pixel holds either a hex color or a slot name. Slots become CSS classes, so one drawing serves day and night
// and several buildings or cars in different colors.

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

// Neon halo around the tubes, as its own layer drawn over the building: strong near the tubes, soft further out.
export function halo(tubes, strong, soft) {
  const g = new Px(tubes.w, tubes.h);
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      if (tubes.get(x, y)) continue;
      let d = 9;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (tubes.get(x + dx, y + dy)) d = Math.min(d, Math.hypot(dx, dy));
      if (d <= 2.3) g.set(x, y, d <= 1.5 ? strong : soft);
    }
  return g;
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
function textDown(px, s, cx, y, c) {
  for (const ch of s) {
    letter(px, ch, cx - Math.floor(FONT[ch][0].length / 2), y, c);
    y += 6;
  }
}

// ---------- buildings ----------
// Slots: b body, s shade, l light, t trim, u shadow, w and v awning stripes, p sign panel, n sign letters,
// o neon outline, g1 g2 sign glow, g3 g4 outline glow, a and h lit glass, c and i dark glass, d and e lobby door.

function glass(px, r, x0, y0, x1, y1) {
  const lit = r() < 0.5;
  px.rect(x0, y0, x1, y1, lit ? 'a' : 'c');
  px.rect(x0, y0, Math.min(x1, x0 + 1), y0, lit ? 'h' : 'i');
}
const awning = (px, x0, x1, y0, y1) => {
  for (let x = x0; x <= x1; x++) px.rect(x, y0, x, y1, (x >> 1) % 2 ? 'w' : 'v');
};
// Returns the layers of a building: the building itself, then its neon halo.
const layers = (px, letters, outline) => {
  if (letters) px.draw(letters);
  if (outline) px.draw(outline);
  const glow = new Px(px.w, px.h);
  if (outline) glow.draw(halo(outline, 'g3', 'g4'));
  if (letters) glow.draw(halo(letters, 'g1', 'g2'));
  return [px, glow];
};

// Pink art deco hotel: stepped crown, a vertical HOTEL fin, eyebrow ledges over the windows.
export function hotel() {
  const r = rng(5);
  const px = new Px(46, 86);
  px.rect(14, 8, 31, 13, 'b');
  px.rect(9, 14, 36, 19, 'b');
  px.rect(3, 20, 42, 83, 'b');
  px.rect(39, 20, 42, 83, 's');
  px.rect(34, 14, 36, 19, 's');
  px.rect(29, 8, 31, 13, 's');
  px.rect(3, 20, 4, 83, 'l');
  for (const x of [8, 37]) px.rect(x, 21, x, 70, 'l');
  const outline = new Px(46, 86);
  for (const [x0, x1, y] of [[14, 31, 8], [9, 36, 14], [3, 42, 20]]) outline.rect(x0, y, x1, y, 'o');
  for (const top of [24, 34, 44, 54, 64]) {
    for (const [a, b] of [[10, 18], [27, 35]]) {
      px.rect(a - 1, top - 1, b + 1, top - 1, 't');
      px.rect(a, top, b, top, 'u');
      for (const x of [a, a + 5]) glass(px, r, x, top + 1, x + 2, top + 3);
    }
    px.rect(5, top + 1, 6, top + 2, 'c');
  }
  px.rect(5, 72, 40, 72, 't');
  glass(px, r, 6, 75, 14, 80);
  glass(px, r, 30, 75, 38, 80);
  awning(px, 16, 28, 71, 73);
  px.rect(19, 74, 25, 83, 'd');
  px.rect(22, 74, 22, 83, 'e');
  px.rect(2, 82, 43, 83, 'u');
  px.rect(19, 0, 25, 40, 'p');
  px.rect(19, 0, 19, 40, 'u');
  px.rect(25, 0, 25, 40, 'u');
  px.rect(20, 41, 24, 41, 'u');
  const letters = new Px(46, 86);
  textDown(letters, 'HOTEL', 22, 4, 'n');
  return layers(px, letters, outline);
}

// Mint streamline hotel: rounded corner tower facing the beach, ribbon windows, OCEAN sign on the roof.
export function ocean() {
  const r = rng(9);
  const px = new Px(50, 72);
  px.rect(10, 16, 49, 69, 'b');
  px.rect(45, 16, 49, 69, 's');
  px.ellipse(6.5, 16, 6.5, 5, 'l');
  px.rect(0, 16, 12, 69, 'l');
  px.rect(0, 16, 1, 69, 't');
  px.rect(4, 18, 8, 58, 'c');
  for (let y = 20; y <= 58; y += 4) px.rect(4, y, 8, y, 'h');
  for (const y of [22, 33, 44, 55]) {
    px.rect(10, y, 49, y, 't');
    px.rect(10, y + 1, 49, y + 1, 'u');
    for (const x of [16, 27, 38]) glass(px, r, x, y + 4, x + 7, y + 7);
  }
  px.rect(15, 5, 44, 15, 'p');
  px.rect(15, 15, 44, 15, 'u');
  px.rect(17, 1, 17, 4, 't');
  px.rect(42, 1, 42, 4, 't');
  const letters = new Px(50, 72);
  text(letters, 'OCEAN', 30 - Math.ceil(textWidth('OCEAN') / 2), 8, 'n');
  const outline = new Px(50, 72);
  for (let x = 0; x <= 12; x++) for (let y = 10; y <= 16; y++) if (px.get(x, y) && !px.get(x, y - 1)) outline.set(x, y, 'o');
  awning(px, 20, 36, 59, 61);
  px.rect(24, 62, 31, 69, 'd');
  px.rect(27, 62, 28, 69, 'e');
  glass(px, r, 38, 63, 46, 67);
  px.rect(0, 70, 49, 71, 'u');
  return layers(px, letters, outline);
}

// Three-story deco block: stepped center parapet with neon fins, portholes between the windows.
export function deco() {
  const r = rng(13);
  const px = new Px(40, 58);
  px.rect(15, 4, 24, 8, 'b');
  px.rect(10, 9, 29, 13, 'b');
  px.rect(0, 14, 39, 57, 'b');
  px.rect(22, 4, 24, 8, 's');
  px.rect(27, 9, 29, 13, 's');
  px.rect(36, 15, 39, 56, 's');
  px.rect(0, 15, 1, 56, 'l');
  px.rect(0, 14, 39, 14, 't');
  px.rect(0, 15, 39, 15, 'u');
  const outline = new Px(40, 58);
  outline.rect(15, 4, 24, 4, 'o');
  outline.rect(10, 9, 14, 9, 'o');
  outline.rect(25, 9, 29, 9, 'o');
  for (const x of [17, 22]) outline.rect(x, 5, x, 13, 'o');
  for (const top of [19, 30, 41]) {
    for (const [a, b] of [[3, 9], [15, 24], [30, 36]]) {
      px.rect(a - 1, top - 1, b + 1, top - 1, 't');
      px.rect(a, top, b, top, 'u');
    }
    glass(px, r, 3, top + 1, 9, top + 4);
    glass(px, r, 15, top + 1, 18, top + 4);
    glass(px, r, 21, top + 1, 24, top + 4);
    glass(px, r, 30, top + 1, 36, top + 4);
    px.rect(12, top + 2, 13, top + 3, 'c');
    px.rect(26, top + 2, 27, top + 3, 'c');
  }
  awning(px, 8, 31, 46, 48);
  px.rect(16, 49, 23, 57, 'd');
  px.rect(19, 49, 20, 57, 'e');
  glass(px, r, 3, 50, 8, 55);
  glass(px, r, 31, 50, 36, 55);
  px.rect(0, 57, 39, 57, 'u');
  return layers(px, null, outline);
}

// Tall setback tower with pilasters and an antenna light.
export function tower() {
  const r = rng(17);
  const px = new Px(34, 96);
  px.rect(16, 0, 17, 9, 't');
  px.rect(11, 10, 22, 17, 'b');
  px.rect(7, 18, 26, 25, 'b');
  px.rect(2, 26, 31, 95, 'b');
  px.rect(20, 10, 22, 17, 's');
  px.rect(24, 18, 26, 25, 's');
  px.rect(29, 27, 31, 95, 's');
  px.rect(2, 27, 3, 95, 'l');
  for (const x of [8, 16, 17, 25]) px.rect(x, 27, x, 83, 'l');
  const outline = new Px(34, 96);
  outline.rect(16, 0, 17, 0, 'o');
  outline.rect(11, 10, 22, 10, 'o');
  outline.rect(7, 18, 26, 18, 'o');
  outline.rect(2, 26, 31, 26, 'o');
  for (const [x0, y0] of [[13, 12], [18, 12], [10, 20], [14, 20], [19, 20], [23, 20]]) glass(px, r, x0, y0, x0 + 1, y0 + 3);
  for (let top = 30; top <= 78; top += 6) for (const x of [4, 11, 19, 26]) glass(px, r, x, top, x + 2, top + 3);
  px.rect(2, 84, 31, 84, 't');
  awning(px, 8, 25, 85, 87);
  px.rect(13, 88, 20, 95, 'd');
  px.rect(16, 88, 17, 95, 'e');
  glass(px, r, 3, 89, 9, 93);
  glass(px, r, 24, 89, 30, 93);
  px.rect(1, 95, 32, 95, 'u');
  return layers(px, null, outline);
}

// One-story cafe with a big striped awning and a CAFE sign on the roof.
export function cafe() {
  const px = new Px(44, 36);
  px.rect(9, 0, 34, 8, 'p');
  px.rect(9, 8, 34, 8, 'u');
  px.rect(11, 9, 11, 11, 't');
  px.rect(32, 9, 32, 11, 't');
  const letters = new Px(44, 36);
  text(letters, 'CAFE', 22 - Math.floor(textWidth('CAFE') / 2), 2, 'n');
  px.rect(1, 12, 42, 35, 'b');
  px.rect(39, 13, 42, 35, 's');
  px.rect(1, 13, 2, 35, 'l');
  const outline = new Px(44, 36);
  outline.rect(1, 12, 42, 12, 'o');
  px.rect(1, 13, 42, 13, 'u');
  awning(px, 0, 43, 15, 19);
  for (let x = 0; x <= 43; x++) if (x % 4 < 2) px.set(x, 20, (x >> 1) % 2 ? 'w' : 'v');
  for (const [a, b] of [[4, 15], [28, 39]]) {
    px.rect(a, 23, b, 31, 'a');
    px.rect(a, 23, b, 23, 'h');
    px.rect((a + b) >> 1, 23, (a + b) >> 1, 31, 't');
  }
  px.rect(19, 23, 24, 35, 'd');
  px.rect(21, 23, 22, 35, 'e');
  px.rect(0, 35, 43, 35, 'u');
  return layers(px, letters, outline);
}

// ---------- cars ----------
// Low supercars, nose to the left, each drawn from its roof line.
// Slots: b body, s side skirt, l highlight, t trim; kg glass, kt tire, kr rim, kh headlight, kl taillight, ku underglow.

const lerp = (pts) => (x) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    if (x <= x1) return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return pts.at(-1)[1];
};
function supercar(roof, glass, pillar) {
  const px = new Px(44, 12);
  const top = lerp(roof);
  for (let x = 0; x < 44; x++) {
    px.rect(x, top(x), x, 9, 'b');
    px.set(x, top(x), 'l');
    px.set(x, 9, 's');
    if (x >= glass[0] && x <= glass[1] && x !== pillar) px.rect(x, top(x) + 1, x, 4, 'kg');
  }
  for (const cx of [9, 34])
    px.ellipse(cx, 9, 2.9, 2.9, (x, y, dx, dy) => {
      const d = dx * dx + dy * dy;
      return d < 0.18 ? 't' : d < 0.5 ? 'kr' : 'kt';
    });
  for (let x = 4; x <= 39; x++) if (!px.get(x, 11)) px.set(x, 11, 'ku');
  return { px, top };
}

// Sharp wedge with a rear wing and a side intake.
export function wedgeCar() {
  const { px } = supercar([[0, 8], [13, 5], [19, 2], [27, 2], [34, 4], [43, 4]], [15, 32], 24);
  for (let x = 28; x <= 32; x++) px.set(x, x > 30 ? 7 : 6, 'kt');
  px.rect(36, 1, 43, 1, 't');
  for (const x of [38, 42]) px.rect(x, 2, x, 3, 't');
  px.rect(2, 8, 3, 8, 'kh');
  px.rect(43, 4, 43, 6, 'kl');
  return px;
}

// Smooth teardrop hypercar with a big curved intake and a diffuser.
export function curveCar() {
  const { px } = supercar([[0, 8], [6, 6], [12, 5], [16, 3], [20, 2], [26, 2], [31, 3], [37, 4], [41, 5], [43, 7]], [16, 30], 0);
  for (const [x, y] of [[27, 6], [28, 6], [29, 6], [30, 7], [31, 7], [32, 8], [28, 7], [29, 7]]) px.set(x, y, 'kt');
  px.rect(39, 9, 43, 9, 't');
  px.rect(1, 7, 2, 7, 'kh');
  px.rect(42, 7, 42, 8, 'kl');
  return px;
}

// Eighties flat-deck supercar with side strakes and a wide tail.
export function strakeCar() {
  const { px } = supercar([[0, 7], [12, 5], [17, 2], [26, 2], [36, 4], [43, 4]], [16, 32], 26);
  for (const y of [6, 8]) px.rect(26, y, 37, y, 's');
  px.rect(3, 6, 6, 6, 's');
  px.rect(43, 5, 43, 6, 'kl');
  return px;
}

// ---------- beach and street ----------

export function palm(h, lean, flip = false) {
  const W = 48;
  const H = h + 18;
  const px = new Px(W, H);
  const bx = 24 - lean;
  const cx = 24;
  const cy = 12;
  for (let i = 0; i <= h; i++) {
    const t = i / h;
    const x = bx + (cx - bx) * (1 - (1 - t) ** 2);
    const wdt = t < 0.3 ? 3 : 2;
    for (let k = 0; k < wdt; k++) px.set(x + k - 1, H - 1 - i, i % 3 === 0 ? 'pr' : k === wdt - 1 ? 'pe' : 'pt');
  }
  const fronds = [[-172, 17, 0.9], [-146, 16, 0.5], [-118, 11, 0.2], [-62, 11, 0.2], [-34, 16, 0.5], [-8, 17, 0.9], [150, 12, 1.4], [30, 12, 1.4]];
  for (const [deg, len, droop] of fronds) {
    const a = (deg * Math.PI) / 180;
    for (let s = 0; s <= len; s++) {
      const t = s / len;
      const x = cx + Math.cos(a) * s;
      const y = cy + Math.sin(a) * s + droop * t * t * len * 0.55;
      px.set(x, y, 'ps');
      const hang = Math.round((1 - t) * 3 + 1);
      for (let k = 1; k <= hang; k++) px.set(x, y + k, k === 1 ? 'p1' : 'p2');
      if (s % 2 === 0) px.set(x, y - 1, 'ph');
    }
  }
  for (const [x, y] of [[23, 13], [25, 13], [24, 14]]) px.set(x, y, 'pc');
  return flip ? mirror(px) : px;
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

// Sidewalk, curb, then asphalt with a dashed center line.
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
    if (x % 16 < 8) px.set(x, 12, 'ln');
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
