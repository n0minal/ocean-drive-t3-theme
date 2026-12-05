// Builds ocean-drive.json (the T3 Code theme), plus preview pages and the scene layers in dist/.
// The whole scene is one SVG for both modes: it switches between day and night on prefers-color-scheme,
// which follows the color-scheme the theme sets on the layer for each mode.
import { writeFileSync, mkdirSync } from 'node:fs';
import * as A from './art.mjs';

const S = 4; // CSS pixels per art pixel
const STREET = 64; // street and sidewalk height, from the bottom
const SAND_TOP = 200; // where the sand meets the sea
const HORIZON = 360;
const ROW = 384; // the beach is laid out from this far from the center: just outside the 46rem chat column
const T = 600; // everything that crosses the middle runs on one ten-minute schedule
mkdirSync(new URL('dist/', import.meta.url), { recursive: true });


// ---------- sprites ----------
const sizes = {};
const defs = [];
const add = (id, ...layers) => {
  sizes[id] = layers[0];
  defs.push(A.def(id, ...layers));
};
// Palms of different heights and leans, each drawn from its own seed, so clumps never repeat.
// The left side uses m0 to m5 and the right side m6 to m11, so no palm appears on both.
[[60, 7, 3], [46, -5, 8], [54, 3, 13], [40, -8, 21], [64, -6, 34], [50, 9, 55], [44, 5, 89], [58, -3, 144], [66, 8, 233], [42, -7, 377], [52, 4, 610], [48, -2, 987]].forEach(([h, lean, seed], i) => add(`m${i}`, A.palm(h, lean, seed)));
[2, 5, 9].forEach((seed, i) => add(`u${i}`, A.tuft(seed)));
[4, 7].forEach((seed, i) => add(`o${i}`, A.tuft(seed, true)));
add('ball', A.beachBall());
add('towA', A.towel('xp', 'xw'));
add('towB', A.towel('xt', 'xy'));
add('castle', A.sandcastle());
add('bucket', A.bucket());
add('parA', A.parasol('xr', 'xw'));
add('parB', A.parasol('xt', 'xw'));
add('parC', A.parasol('xy', 'xw'));
add('net', A.volleyNet());
add('kayak', A.kayak());
add('rack', A.surfRack());
add('surf', A.surfboard());
add('flip', A.flipflops());
add('cool', A.cooler());
add('lounge', A.lounger());
add('lg', A.lifeguard());
add('fa', A.flamingo());
add('fb', A.flamingo(true));
const MOON = 30; // art pixels across
add('moon', A.moon(MOON));
add('mglow', A.glowRings(MOON / 2, '#ffd6f0', [[1, '0c'], [0.75, '16'], [0.55, '22']]));
add('sun', A.sun());
add('sglow', A.glowRings(11, '#fff8d0', [[1, '1a'], [0.75, '2a']]));
add('xs', A.crossStar());
add('fx', A.flashStar());
add('shoot', A.shootingStar());
add('mt', A.meteor());
add('ufo', A.ufo());
add('ul0', A.ufoLights(false));
add('ul1', A.ufoLights(true));
add('beam', A.beam());
add('sat', A.ascii(['.s.', 'sWs', '.s.'], { W: '#ffffff', s: '#ffffff55' }));
add('gl', A.glint());
A.cloudShapes.forEach((c, i) => add(`k${i}`, A.cloud(...c)));
const plane = A.bannerPlane('OCEAN DRIVE');
add('plane', plane);
add('dR', A.dolphin(-32));
add('dL', A.dolphin(0));
add('dD', A.dolphin(32));
add('sp0', A.splash(false));
add('sp1', A.splash(true));
add('rp', A.ripple());
[0, 1, 2, 3].forEach((k) => add(`wb${k}`, A.whaleBack(k)));
[0, 1, 2, 4].forEach((k) => add(`wt${k}`, A.whaleTail(k)));
add('sp2', A.spout(false));
add('sp3', A.spout(true));

// Anchored at the bottom center; flip mirrors it.
const use = (id, flip = false, cls = '') => {
  const { w, h } = sizes[id];
  return `<use href='#${id}'${cls ? ` class='${cls}'` : ''} style='translate:${((flip ? 1 : -1) * w * S) / 2}px ${-h * S}px;scale:${flip ? -S : S} ${S}'/>`;
};
const at = (x, y, inner, cls = '') => `<g${cls ? ` class='${cls}'` : ''} style='translate:${x} ${y}'>${inner}</g>`;
const ground = (x, bottom, inner) => at(x, `calc(100vh - ${bottom}px)`, inner);
const mid = (dx) => `calc(50vw ${dx < 0 ? '-' : '+'} ${Math.abs(dx)}px)`;

// ---------- colors ----------
const mixHex = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
// Slots that only change with the mode: [day, night].
const modeSlots = {
  pt: ['#cfa56d', '#3a3466'], pr: ['#9c7445', '#2a2650'], pe: ['#a97f4a', '#2e2a58'], ps: ['#2f8f4e', '#163a4e'],
  p1: ['#45b864', '#1d4a5c'], p2: ['#2f9a52', '#17405a'], ph: ['#7fd67f', '#24566a'], pc: ['#7a5530', '#1e1a3c'],
  lg: ['#f3efe6', '#4a4a7c'], ls: ['#cfc8ba', '#38386a'], dk: ['#e8e2d4', '#45457a'], dt: ['#fffaf0', '#55558a'],
  wn: ['#3b6f8a', '#1a1d44'], wh: ['#a9dcea', '#2a2e5a'], fa: ['#ef476f', '#6a2346'], fb: ['#ffd166', '#6a5a46'],
  fp: ['#ff8fb8', '#9a4488'], fq: ['#e96f9c', '#743472'], fw: ['#ffd0e2', '#b05a9a'], fk: ['#2b2430', '#14122a'], fy: ['#fff1d6', '#5a5070'],
  sa: ['#f5ddaa', '#776a96'], sg: ['#efd29a', '#6d6190'], sf: ['#dcbb82', '#5a5182'], sr: ['#e3c68c', '#655a8a'], sl: ['#fcefcd', '#8c80aa'],
  sb: ['#dcbd85', '#62578a'], sc: ['#fff6df', '#9286ae'], sd: ['#f6b2c5', '#9a6a96'], se: ['#fbd3df', '#b08aac'], so: ['#ff9e6e', '#9a5a7a'],
  fo: ['#ffffff', '#b4aee0'], fx: ['#bdf0e6', '#3a4280'], wt: ['#dcbb82', '#5a5182'],
  sw: ['#f3dcd6', '#3e3466'], sp: ['#e2c4bd', '#352c5a'], cb: ['#fbf3ee', '#55508a'], cs: ['#8a8496', '#141228'],
  as: ['#6d7282', '#1f1c38'], ak: ['#5d6272', '#19172e'], al: ['#80869a', '#2a2748'],
  wv: ['#ffffff55', '#5a64b055'], wq: ['#e6fbff40', '#7a84c840'],
  q1: ['#ffffff', '#2e2266'], q2: ['#eef8fb', '#281d5c'], q3: ['#d8eef5', '#221852'],
  dp: ['#6e8ba5', '#7584c4'], db: ['#d6e2ec', '#b4bde8'], de: ['#1b2230', '#0d0f22'],
  wb: ['#4a6582', '#5664a8'], wl: ['#6a87a3', '#7a88c8'], sx: ['#ffffff', '#c9c4f0'], sy: ['#c8f2f5', '#8a86c8'],
  gw: ['#ffffff', '#f2e8ff'], gs: ['#e6fbff', '#a99be0'],
  // Things on the sand: by night they fade toward the moonlit sand so they stay quiet.
  ...Object.fromEntries(
    Object.entries({ xr: '#ef476f', xw: '#fffaf0', xb: '#3a86ff', xy: '#ffd166', xp: '#ff8fb8', xt: '#2ec4b6', xo: '#ff8a3d' }).map(([k, c]) => [k, [c, mixHex(c, '#5a4f86', 0.62)]]),
  ),
  xk: ['#5a4a3a', '#2e2a4a'], xs: ['#efd29a', '#7f72a0'], xd: ['#d6b47c', '#665a8c'], xe: ['#fbe7bf', '#9a8fba'],
  xg: ['#7cb95a', '#3f5a6a'], xh: ['#a8d878', '#56707e'],
};
// Sea bands from the horizon down: [height, day, night].
const seaBands = [[4, '#2a8fc0', '#3d1d6c'], [8, '#2fa4cb', '#1d1a4c'], [14, '#38b8d2', '#181b4e'], [24, '#46c8d6', '#1a2056'], [40, '#5ad5d9', '#1d255e'], [70, '#78e0dc', '#212b66']];

// Slots each lifeguard tower takes from its palette class.
const varSlots = ['c1', 'c2', 'c3', 'r1', 'r2', 'r3'];
const guards = {
  La: { c1: '#ff7b6b', c2: '#ffd36e', c3: '#33c3b4', r1: '#1f8f8a', r2: '#2bb3ab', r3: '#5fd3c9' },
  Lb: { c1: '#9b7fe6', c2: '#ff9ec7', c3: '#ffd36e', r1: '#d9467c', r2: '#ef6a9a', r3: '#ff9cc0' },
};
const vars = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';');
const palettes = (night) =>
  Object.entries(guards)
    .map(([k, p]) => `.${k}{${vars(night ? Object.fromEntries(Object.entries(p).map(([s, c]) => [s, A.dusk(c)])) : p)}}`)
    .join('');
const modeRules = (i) =>
  Object.entries(modeSlots).map(([k, v]) => `.${k}{stroke:${v[i]}}`).join('') + seaBands.map((b, j) => `.z${j}{fill:${b[i + 1]}}`).join('');

// ---------- the beach: street, sand, water ----------
// Everything is placed by its distance outward from the edge of the chat column, so the nearest things are the same
// on every screen and wider screens show more beach. [kind, distance (px), bottom (px), details]
// The two sides differ on purpose. Left: sunbathers, with rows of umbrellas, towels and deck chairs and a palm grove
// far out. Right: surf and play, with a board rack, kayaks, a volleyball net, dune grass and flamingos.
const leftBeach = [
  ['palms', 40, 64, [['m4', 0, 0]]], ['parA', 150, 104], ['towA', 186, 90], ['lounge', 240, 112], ['parC', 300, 128], ['towB', 336, 116],
  ['cool', 380, 92], ['ball', 430, 100], ['parB', 500, 140], ['lounge', 545, 126], ['tower', 660, 112, 'La'], ['flip', 760, 80],
  ['palms', 840, 66, [['m0', 0, 0], ['m2', 30, -4]]], ['towA', 950, 96], ['parA', 990, 112], ['castle', 1080, 150],
  ['palms', 1250, 62, [['m3', 0, 0], ['m5', 26, 6], ['m1', -28, 4]]], ['parC', 1420, 100], ['towB', 1455, 86], ['lounge', 1520, 118],
  ['palms', 1640, 66, [['m4', 0, 0], ['m0', 30, 6]]],
];
const rightBeach = [
  ['oats', 30, 70], ['castle', 80, 150], ['bucket', 125, 146], ['rack', 200, 96], ['kayak', 270, 84], ['palms', 340, 66, [['m7', 0, 0]]],
  ['tower', 440, 112, 'Lb'], ['oats', 520, 74], ['net', 610, 118], ['ball', 660, 104], ['oats', 720, 70], ['flamingos', 780, 192],
  ['palms', 900, 64, [['m8', 0, 0], ['m9', -34, 6]]], ['surf', 1000, 96], ['surf', 1018, 92], ['kayak', 1090, 120], ['oats', 1150, 72],
  ['parB', 1220, 108], ['palms', 1320, 66, [['m10', 0, 0]]], ['oats', 1400, 70], ['flamingos', 1520, 194],
  ['palms', 1640, 64, [['m11', 0, 0], ['m6', -30, 4], ['m10', 30, 8]]],
];
// Returns [bottom, svg] pairs so the whole beach can be drawn back to front.
function beach(list, side) {
  const out = [];
  const x = (d) => mid(side * (ROW + d));
  for (const [kind, d, bottom, extra] of list) {
    if (kind === 'palms') {
      for (const [id, dx, db] of extra) out.push([bottom + db, ground(x(d + side * dx), bottom + db, use(id))]);
      out.push([bottom - 1, ground(x(d), bottom - 2, use(`u${d % 3}`))]);
    } else if (kind === 'tower') out.push([bottom, ground(x(d), bottom, use('lg', side > 0, extra))]);
    else if (kind === 'oats') out.push([bottom, ground(x(d), bottom, use(`o${d % 2}`))], [bottom - 2, ground(x(d + 34), bottom - 2, use(`o${(d + 1) % 2}`))]);
    else if (kind === 'flamingos') out.push([bottom, ground(x(d), bottom, use('fa'))], [bottom - 4, ground(x(d + 30), bottom - 4, use('fb', true))]);
    else out.push([bottom, ground(x(d), bottom, use(kind))]);
  }
  return out;
}
const things = [...beach(leftBeach, -1), ...beach(rightBeach, 1)].sort((a, b) => b[0] - a[0]).map(([, g]) => g).join('');

// ---------- the middle: one ten-minute schedule ----------
// Night: shooting star 0s, UFO 60s, dolphins 150s, meteor 225s, satellite 300s, whale 375s, shooting star 450s, meteor 525s.
// Day: banner plane 0s, UFO 60s, dolphins 150s, banner plane 300s, whale 375s.
// Everything fades in and out within 512px (32rem) of the center.
const kf = [];
const pct = (s) => `${+((s / T) * 100).toFixed(3)}%`;
let uid = 0;
// Steps are [time, properties, timing of the segment that follows].
const track = (steps) => {
  const name = `a${uid++}`;
  const out = [`0%{${steps[0][1]}}`, ...steps.map(([t, p, tf]) => `${pct(t)}{${p}${tf ? `;animation-timing-function:${tf}` : ''}}`), `100%{${steps.at(-1)[1]}}`];
  kf.push(`@keyframes ${name}{${out.join('')}}`);
  return name;
};
const ev = (steps, inner, style = '') => `<g class='ev' style='${style}animation-name:${track(steps)}'>${inner}</g>`;
const fade = (t, dur, fin, fout) => [[t, 'opacity:0'], [t + fin, 'opacity:1'], [t + dur - fout, 'opacity:1'], [t + dur, 'opacity:0']];
const move = (t, dur, from, to, n) => [[t, `translate:${from}`, `steps(${n})`], [t + dur, `translate:${to}`, 'step-end']];
// A frame of an animation shown from t0 to t1 only, at a fixed spot.
const frame = (t0, t1, x, y, inner) => {
  const name = `a${uid++}`;
  kf.push(`@keyframes ${name}{0%{opacity:0}${pct(t0)}{opacity:1}${pct(t1)}{opacity:0}}`);
  return `<g class='fr' style='translate:${x} ${y};animation-name:${name}'>${inner}</g>`;
};

// Shooting stars and meteors fall down and to the left.
const shooting = ev(
  [[0, 'opacity:1'], [1.2, 'opacity:0', 'step-end'], [450, 'opacity:1'], [451.2, 'opacity:0']],
  ev([...move(0, 1.2, `${mid(200)} 12vh`, `${mid(-80)} calc(12vh + 150px)`, 14), ...move(450, 1.2, `${mid(120)} 28vh`, `${mid(-160)} calc(28vh + 150px)`, 14)], `<use href='#shoot' style='scale:${S}'/>`),
);
const meteors = ev(
  [...fade(225, 3.5, 0.3, 1.2), ...fade(525, 3.5, 0.3, 1.2)],
  ev([...move(225, 3.5, `${mid(280)} 8vh`, `${mid(-220)} calc(8vh + 250px)`, 28), ...move(525, 3.5, `${mid(140)} 18vh`, `${mid(-360)} calc(18vh + 250px)`, 28)], `<use href='#mt' style='scale:${S}'/>`),
);
const satellite = ev(fade(300, 70, 6, 6), ev(move(300, 70, `${mid(-470)} 10vh`, `${mid(440)} 15vh`, 140), `<use href='#sat' style='scale:${S}'/>`));
const planeW = plane.w * S;
const planes = ev(
  [...fade(0, 60, 3, 3), ...fade(300, 60, 3, 3)],
  ev([...move(0, 60, `${mid(-500)} 18vh`, `${mid(500 - planeW)} 18vh`, 120), ...move(300, 60, `${mid(-500)} 18vh`, `${mid(500 - planeW)} 18vh`, 120)], `<use href='#plane' style='scale:${S}'/>`),
);

// The UFO glides in, hovers with its beam on, then leaves rising.
const hover = (dy) => `${mid(-48)} calc(100vh - ${560 + dy}px)`;
const ufo = ev(
  fade(60, 24, 1.2, 1.2),
  ev(
    [
      [60, `translate:${mid(-460)} calc(100vh - 610px)`, 'steps(36)'],
      [66, `translate:${hover(0)}`, 'step-end'],
      ...[68, 70, 72, 74, 76].map((t, i) => [t, `translate:${hover(i % 2 ? 0 : 4)}`, 'step-end']),
      [78, `translate:${hover(0)}`, 'steps(36)'],
      [84, `translate:${mid(400)} calc(100vh - 660px)`],
    ],
    ev([[67.5, 'opacity:0'], [68.3, 'opacity:1'], [76, 'opacity:1'], [76.8, 'opacity:0']], `<use href='#beam' style='scale:${S}'/>`, `translate:0 ${9 * S}px;`) +
      `<use href='#ufo' style='scale:${S}'/><use href='#ul0' class='bl' style='scale:${S}'/><use href='#ul1' class='bl' style='scale:${S};animation-delay:-.4s'/>`,
  ),
);

// Dolphins jump in an arc from a splash and dive back in.
const SEA_Y = HORIZON - 104;
const jump = (t, dx) => {
  const f = [['sp0', 0, 0], ['dR', 12, -20], ['dL', 32, -34], ['dD', 52, -20], ['sp1', 64, 0], ['rp', 64, 0]];
  return f.map(([id, fx, fy], i) => frame(t + i * 0.3, t + (i + 1) * 0.3 + (i === 5 ? 0.4 : 0), mid(dx + fx), `calc(100vh - ${SEA_Y - fy}px)`, use(id))).join('');
};
// Two dolphins take turns, so their arcs never cross.
const dolphins = jump(150, -20) + jump(151.1, 50) + jump(152.6, 120) + jump(153.7, 190);

// The whale blows, rolls its back, lifts its tail and slips under.
const WX = -200;
const WY = `calc(100vh - ${HORIZON - 70}px)`;
const blow = (big) => `<g style='translate:-24px ${-6 * S}px'>${use(big ? 'sp3' : 'sp2')}</g>`;
const whaleFrames = [
  [0.6, use('rp')], [0.6, use('wb2') + blow(false)], [1.2, use('wb0') + blow(true)], [0.6, use('wb0') + blow(false)], [1, use('wb0')],
  [0.5, use('wb1')], [0.5, use('wb3')], [0.5, use('wt4')], [1.2, use('wt0')], [0.4, use('wt1')], [0.4, use('wt2')], [0.8, use('rp')],
];
let wt = 375;
const whale = whaleFrames
  .map(([d, inner]) => {
    const g = frame(wt, wt + d, mid(WX), WY, inner);
    wt += d;
    return g;
  })
  .join('');

// ---------- sky ----------
const cloudDrift = (id, y, T2, delay, opacity = 1) =>
  `<use href='#${id}' class='cm' style='--y:${y};--T:${T2}s;--n:${T2};animation-delay:${delay}s;scale:${S};opacity:${opacity}'/>`;
const stars = [];
for (let i = 0; i < 64; i++) stars.push(`<use href='#${i % 4 === 0 ? 's2' : i % 5 === 0 ? 's3' : 's1'}' x='${(A.rnd() * 100).toFixed(1)}%' y='${(A.rnd() * 55).toFixed(1)}%'/>`);
for (let i = 0; i < 8; i++) stars.push(at(`${(4 + A.rnd() * 92).toFixed(1)}vw`, `${(4 + A.rnd() * 40).toFixed(1)}vh`, `<use href='#xs' style='scale:${S}'/>`));
// Now and then a star in the middle of the sky flares bigger and brighter for about a second.
for (let i = 0; i < 7; i++) {
  const d = (14 + A.rnd() * 8).toFixed(1);
  stars.push(
    at(mid(Math.round(-420 + A.rnd() * 840)), `${(6 + A.rnd() * 34).toFixed(1)}vh`, `<rect width='4' height='4' fill='#fff'/><use href='#fx' class='fl' style='translate:-12px -12px;scale:${S};animation-duration:${d}s;animation-delay:-${(A.rnd() * d).toFixed(1)}s'/>`),
  );
}
const glints = [];
for (let i = 0; i < 11; i++) {
  const d = (5 + A.rnd() * 5).toFixed(1);
  glints.push(`<g class='fl' style='translate:${mid(Math.round(-440 + A.rnd() * 880))} calc(100vh - ${Math.round(HORIZON - 12 - A.rnd() * 128)}px);animation-duration:${d}s;animation-delay:-${(A.rnd() * d).toFixed(1)}s'><use href='#gl' style='scale:${S}'/></g>`);
}
const pattern = (id, px) => `<pattern id='${id}' width='${px.w * S}' height='${px.h * S}' patternUnits='userSpaceOnUse'><g transform='scale(${S})'>${A.paths(px)}</g></pattern>`;
let sy = 0;
const sea = `<defs>${pattern('wv', A.waveTile(77, 'wv', 24))}${pattern('wq', A.waveTile(91, 'wq', 19))}</defs><g style='translate:0 calc(100vh - ${HORIZON}px)'>${seaBands
  .map(([h], j) => {
    const r = `<rect class='z${j}' y='${sy}' width='100%' height='${h}'/>`;
    sy += h;
    return r;
  })
  .join('')}<rect class='mv1' y='6' width='200%' height='${HORIZON - SAND_TOP - 6}' fill='url(#wv)'/><rect class='mv2' y='6' width='200%' height='${HORIZON - SAND_TOP - 6}' fill='url(#wq)'/></g>`;
const band = (id, top, h) => `<g style='translate:0 calc(100vh - ${top}px)'><rect width='100%' height='${h}' fill='url(#${id})'/></g>`;

// The moon sits center-left, a little off center.
const hotelX = -(ROW + 92); // center-left, a little off center
// Its center sits a quarter of the way down the screen.
const moonR = (MOON * S) / 2;

const body = [
  `<defs>${defs.join('')}<rect id='s1' width='2' height='2' fill='#fff' fill-opacity='.7'/><rect id='s2' width='4' height='4' fill='#fff' fill-opacity='.9'/><rect id='s3' width='2' height='2' fill='#ffd9f0'/>${pattern('sand', A.sandTile())}${pattern('foam', A.foamTile())}${pattern('street', A.streetTile())}</defs>`,
  `<g class='nt'>${stars.join('')}${at(mid(hotelX - moonR * 2), `calc(25vh - ${moonR * 2}px)`, `<use href='#mglow' style='scale:8'/>`)}${at(mid(hotelX - moonR), `calc(25vh - ${moonR}px)`, `<use href='#moon' style='scale:${S}'/>`)}</g>`,
  `<g class='dy'>${at('calc(1vw + 30px)', '-6px', `<use href='#sglow' style='scale:8'/>`)}${at('calc(1vw + 66px)', '30px', `<use href='#sun' style='scale:${S}'/>`)}</g>`,
  `<g class='cl'>${cloudDrift('k0', '14vh', 1500, -600)}${cloudDrift('k2', '30vh', 1800, -1350)}${cloudDrift('k1', '44vh', 1300, -150, 0.85)}</g>`,
  `<g class='nt'>${shooting}${meteors}${satellite}</g>`,
  `<g class='dy'>${planes}</g>`,
  sea,
  ufo,
  dolphins,
  whale,
  glints.join(''),
  band('sand', SAND_TOP, SAND_TOP - STREET),
  `<g style='translate:0 calc(100vh - ${SAND_TOP}px)'><rect class='wash' width='100%' height='12' fill='url(#foam)'/></g>`,
  band('street', STREET, STREET),
  things,
].join('');

const style = [
  `svg{shape-rendering:crispEdges}`,
  varSlots.map((k) => `.${k}{stroke:var(--${k})}`).join(''),
  modeRules(0),
  palettes(false),
  `.nt{display:none}`,
  `@media (prefers-color-scheme:dark){.dy{display:none}.nt{display:inline}.cl{opacity:.6}${modeRules(1)}${palettes(true)}}`,
  `.cm{animation:cm var(--T) steps(var(--n)) infinite}@keyframes cm{from{translate:-200px var(--y)}to{translate:calc(100vw + 40px) var(--y)}}`,
  `.fl{opacity:0;animation:fl 16s step-end infinite}@keyframes fl{0%{opacity:1}8%{opacity:0}}`,
  `.bl{animation:bl .8s step-end infinite}@keyframes bl{50%{opacity:0}}`,
  // The sea drifts slowly: two layers of wave marks slide opposite ways one pixel every 6 and 9 seconds, and the foam laps up and back every 8 seconds.
  `.mv1{animation:mv1 384s steps(64) infinite}@keyframes mv1{to{translate:-${64 * S}px}}`,
  `.mv2{animation:mv2 576s steps(64) infinite}@keyframes mv2{from{translate:-${64 * S}px}to{translate:0}}`,
  `.wash{animation:wash 16s step-end infinite}@keyframes wash{50%{translate:0 -${S}px}}`,
  `.ev{animation:${T}s linear infinite}.fr{opacity:0;animation:${T}s step-end infinite}`,
  kf.join(''),
  `@media (prefers-reduced-motion:reduce){*{animation-play-state:paused!important}}`,
].join('');
const scene = `<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%'><style>${style}</style>${body}</svg>`;
writeFileSync(new URL('dist/scene.svg', import.meta.url), scene);

// ---------- the theme ----------
const uri = (s) => `url("data:image/svg+xml,${s.replace(/\s+/g, ' ').replace(/%/g, '%25').replace(/#/g, '%23')}")`;

// Question previews move into one box beside the options, only for questions that carry previews.
// If a T3 Code update changes the panel's markup these selectors stop matching and its own layout returns.
const list = 'div:has(> div > button[aria-pressed] + .chat-markdown)';
const preview = `${list} > div > button[aria-pressed] + .chat-markdown`;
const sideBox = [
  `${list}{position:relative;min-height:11rem}`,
  `${list} > div > button[aria-pressed]{width:52%}`,
  `${preview}{display:none;position:absolute;top:0;right:0;bottom:0;width:46%;box-sizing:border-box;overflow:auto;margin:0;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:color-mix(in srgb,var(--muted) 85%,transparent);color:var(--foreground);font-size:12px;text-shadow:none}`,
  // The box shows the option under the pointer or keyboard focus, else the selected one, else the first.
  `${list}:not(:has(> div:hover,> div > button:focus-visible,> div > button[aria-pressed=true])) > div:first-child > .chat-markdown{display:block}`,
  `${list}:not(:has(> div:hover,> div > button:focus-visible)) > div > button[aria-pressed=true] + .chat-markdown{display:block}`,
  `${list} > div:is(:hover,:has(> button:focus-visible)) > .chat-markdown{display:block}`,
].join('');

const sky = (stops) => `linear-gradient(180deg,${stops.map(([c, a, b]) => (b === undefined ? `${c} ${a}` : `${c} calc(100% - ${a}px) calc(100% - ${b}px)`)).join(',')})`;
const daySky = sky([['#3eb0e8', '0%'], ['#86d2f2', `calc(100% - ${HORIZON + 136}px)`], ['#9cdbf4', HORIZON + 136, HORIZON + 86], ['#b4e5f5', HORIZON + 86, HORIZON + 48], ['#cdeef5', HORIZON + 48, HORIZON + 22], ['#e4f7f3', HORIZON + 22, HORIZON], ['#78e0dc', `calc(100% - ${HORIZON}px)`]]);
const nightSky = sky([['#060620', '0%'], ['#100d36', '40%'], ['#1a1248', `calc(100% - ${HORIZON + 176}px)`], ['#23145a', HORIZON + 176, HORIZON + 106], ['#311866', HORIZON + 106, HORIZON + 54], ['#451b72', HORIZON + 54, HORIZON + 22], ['#62217c', HORIZON + 22, HORIZON], ['#212b66', `calc(100% - ${HORIZON}px)`]]);

const area = '[data-workspace-area="conversation"]';
const dim = 'linear-gradient(90deg,transparent calc(50% - 32rem),var(--bg-dim) calc(50% - 23rem),var(--bg-dim) calc(50% + 23rem),transparent calc(50% + 32rem))';
const css = [
  `${area}{position:relative;isolation:isolate;overflow:clip}`,
  `${area}::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:${dim},${uri(scene)} 0 0/100% 100% no-repeat}`,
  `.dark ${area}::after{color-scheme:dark}`,
  `:root:not(.dark) ${area}::after{color-scheme:light}`,
  `.dark ${area}{background-image:${nightSky}!important;--bg-dim:rgba(12,9,38,.5)}`,
  `:root:not(.dark) ${area}{background-image:${daySky}!important;--bg-dim:rgba(244,252,252,.5)}`,
  `.messages-timeline-scroll{background:transparent!important}`,
  `.dark [data-user-message-bubble]{background:rgba(28,20,66,.86)!important}`,
  `:root:not(.dark) [data-user-message-bubble]{background:rgba(255,255,255,.84)!important}`,
  `.dark .chat-markdown{text-shadow:0 1px 2px rgba(0,0,0,.75)}`,
  `:root:not(.dark) .chat-markdown{text-shadow:0 0 3px rgba(255,255,255,.9)}`,
  `@media (min-width:900px){${sideBox}}`,
].join('');

const dark = {
  canvas: '#0e0b26', chrome: '#0e0b26', toolbar: '#0e0b26', toolbarForeground: '#f3edff', toolbarBorder: '#251d4d',
  toolbarControl: '#191438', toolbarControlForeground: '#f3edff', toolbarControlHover: '#241c4c',
  surface: '#120e2e', surfaceRaised: '#181338', surfaceOverlay: '#1e1842', text: '#f3edff', textMuted: '#9d94c8',
  border: '#2a2256', input: '#382e6a', focus: '#ff5fae', accent: '#ff5fae', accentForeground: '#1c0614',
  secondary: '#1f1a4a', secondaryForeground: '#f3edff', muted: '#16123a', mutedForeground: '#8e86b8',
  placeholder: '#7f78a8', secondaryLabel: '#9d94c8', iconMuted: '#9d94c8',
  error: '#ff5a6e', errorForeground: '#ff8a98', errorSurface: '#2e1230',
  warning: '#ffb547', warningForeground: '#ffc977', warningSurface: '#2e2216',
  update: '#52f2ff', updateForeground: '#f3edff', updateSurface: '#132a44',
  accentSurface: '#3a1a48', accentSurfaceForeground: '#ffe3f1', messageSurface: '#2a1f5a', messageForeground: '#f3edff',
  messageAction: '#ff5fae', messageActionForeground: '#1c0614', messageActionHover: '#ff86c2',
  codeBackground: '#120f30', codeForeground: '#f3edff',
  searchMatchBackground: '#13405a', searchMatchForeground: '#e6fdff', searchMatchActiveBackground: '#52f2ff', searchMatchActiveForeground: '#000000',
  sidebar: '#0a0820', sidebarForeground: '#f3edff', sidebarMutedForeground: '#8e86b8', sidebarControlSurface: '#17123a',
  sidebarRowHover: '#151034', sidebarRowActive: '#1c1544', sidebarRowSelected: '#241a52', sidebarBorder: '#1e1846',
  terminalBackground: '#0e0b26', terminalForeground: '#f3edff', terminalCursor: '#ff5fae', terminalSelection: '#3a2a6a',
  terminalScrollbar: '#352c60', terminalScrollbarHover: '#4a3f7a',
};
const light = {
  canvas: '#f1fbfa', chrome: '#f1fbfa', toolbar: '#f1fbfa', toolbarForeground: '#14303a', toolbarBorder: '#cfe8e6',
  toolbarControl: '#dff3f1', toolbarControlForeground: '#14303a', toolbarControlHover: '#cdebe8',
  surface: '#f8fdfc', surfaceRaised: '#ecf8f6', surfaceOverlay: '#e2f3f1', text: '#14303a', textMuted: '#587480',
  border: '#cbe5e3', input: '#b2d6d4', focus: '#e4466e', accent: '#e4466e', accentForeground: '#ffffff',
  secondary: '#fde4ea', secondaryForeground: '#14303a', muted: '#e6f5f3', mutedForeground: '#577078',
  placeholder: '#6a8590', secondaryLabel: '#587480', iconMuted: '#587480',
  error: '#d93a3a', errorForeground: '#b01e24', errorSurface: '#fde6e4',
  warning: '#f59e0b', warningForeground: '#a35200', warningSurface: '#fdf2dc',
  update: '#1f9e93', updateForeground: '#14303a', updateSurface: '#d6f3ee',
  accentSurface: '#fde0e8', accentSurfaceForeground: '#3a1020', messageSurface: '#fde3ea', messageForeground: '#14303a',
  messageAction: '#e4466e', messageActionForeground: '#ffffff', messageActionHover: '#cc3459',
  codeBackground: '#e8f5f3', codeForeground: '#14303a',
  searchMatchBackground: '#c4ece6', searchMatchForeground: '#0e2a26', searchMatchActiveBackground: '#2ec4b6', searchMatchActiveForeground: '#000000',
  sidebar: '#fbf3e2', sidebarForeground: '#14303a', sidebarMutedForeground: '#6f6650', sidebarControlSurface: '#f3e7cc',
  sidebarRowHover: '#f4e9cf', sidebarRowActive: '#efe0c0', sidebarRowSelected: '#ead8b4', sidebarBorder: '#eadcbe',
  terminalBackground: '#f1fbfa', terminalForeground: '#14303a', terminalCursor: '#e4466e', terminalSelection: '#fbd0dc',
  terminalScrollbar: '#b9d3d1', terminalScrollbarHover: '#9fbdbb',
};

const theme = {
  version: 1,
  id: 'ocean-drive',
  name: 'Ocean Drive',
  appearance: 'dark',
  description: 'Pixel-art Miami beach behind the chat: palm clumps, lifeguard towers, flamingos and beach things on the sand, then the sea. Dark mode is a starry night with the moon, meteors and a UFO; light mode is a sunny midday with a banner plane. Dolphins and a whale surface in the middle now and then.',
  colors: dark,
  variants: { light },
  css,
};
writeFileSync(new URL('ocean-drive.json', import.meta.url), `${JSON.stringify(theme, null, 2)}\n`);
// The scene as layers, for pages that need to seek its animations (demo videos and screenshots).
writeFileSync(
  new URL('dist/layers.json', import.meta.url),
  JSON.stringify({
    id: theme.id,
    name: theme.name,
    colors: { dark, light },
    dim,
    modes: {
      dark: { area: nightSky, bgDim: 'rgba(12,9,38,.5)', bubble: 'rgba(28,20,66,.86)', shadow: '0 1px 2px rgba(0,0,0,.75)', layers: [{ svg: scene, dim: true }] },
      light: { area: daySky, bgDim: 'rgba(244,252,252,.5)', bubble: 'rgba(255,255,255,.84)', shadow: '0 0 3px rgba(255,255,255,.9)', layers: [{ svg: scene, dim: true }] },
    },
  }),
);

// The theme CSS holds SVG with its own </style>, so it goes in through textContent, the way T3 Code applies it.
const page = (mode) => {
  const c = mode === 'dark' ? dark : light;
  return `<!doctype html><html class='${mode}'><head><script>{const s=document.createElement('style');s.textContent=${JSON.stringify(css).replace(/</g, '\\u003c')};document.head.append(s)}</script><style>
html,body{margin:0;background:${c.canvas};font:15px/1.5 system-ui;color:${c.text}}
${area}{width:100vw;height:100vh}
.messages-timeline-scroll{position:absolute;inset:0 0 150px;padding:40px calc(50% - 22rem);overflow:hidden}
[data-user-message-bubble]{margin-left:auto;width:fit-content;padding:10px 14px;border-radius:14px}
[data-slot="composer-host"]{position:absolute;left:calc(50% - 23rem);width:46rem;bottom:18px;height:118px;border-radius:18px;border:1px solid ${c.border};background:${c.surface};padding:14px 16px;box-sizing:border-box;color:${c.placeholder}}
</style></head><body><div data-workspace-area="conversation"><div class="messages-timeline-scroll">
<div data-user-message-bubble>Can you make the beach calmer?</div>
<div class="chat-markdown"><p>Ocean Drive is now just the beach: palm clumps, lifeguard towers, flamingos and small things on the sand.</p><p>In the middle, now and then: a UFO, meteors, a satellite, dolphins and a whale.</p></div>
</div><div data-slot="composer-host">Ask anything…</div></div></body></html>`;
};
writeFileSync(new URL('dist/preview-dark.html', import.meta.url), page('dark'));
writeFileSync(new URL('dist/preview-light.html', import.meta.url), page('light'));
// For checking the schedule: the scene inline, so a script can seek its animations.
writeFileSync(new URL('dist/scene.html', import.meta.url), `<!doctype html><html><body style='margin:0;overflow:hidden'><div style='position:fixed;inset:0;background:#888'>${scene}</div></body></html>`);
console.log('css chars', css.length, '| scene', uri(scene).length, '| keyframes', kf.join('').length, '| defs', defs.join('').length);
