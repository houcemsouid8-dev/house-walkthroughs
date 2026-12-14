// Measured house data for Teslastraat, read off ../../Plan/040, 041, 043 (.avif, 679x960 px) by
// scanning the black wall pixels. Pure: no three.js, no DOM. Same shape as the Hattem house.js.
// Pixel rects are (x0, y0, x1, y1) on the plan images, origin top-left.
// World: metres, x to the right, y toward the back (garden side); origin = inside front-left corner.
// ASSUMED: ceiling height 2.60 m and 0.30 m floors (the plans give no heights).

const Z1 = 2.9, Z2 = 5.8, H = 2.6;
const FRAMES = [
  { s: 64.5, px0: 145, py0: 748 },     // 040 ground floor: 5.08 m across 328 px
  { s: 64.5, px0: 155, py0: 746 },     // 041 first floor
  { s: 64.3, px0: 157, py0: 750 },     // 043 second floor
];

export const KINDS = {
  door: { bottom: 0, top: 2.1, glazed: false },
  win: { bottom: 0.9, top: 2.3, glazed: true },
  gdoor: { bottom: 0, top: 2.3, glazed: true },
  garage: { bottom: 0, top: 2.2, glazed: false },
};

export function toMetres(storey, px, py) {
  const f = FRAMES[storey];
  return { x: (px - f.px0) / f.s, y: (f.py0 - py) / f.s };
}
const rect = (st, [a, b, c, d]) => {
  const p = toMetres(st, a, d), q = toMetres(st, c, b);
  return { x0: p.x, y0: p.y, x1: q.x, y1: q.y };
};
const rects = (st, list) => list.map(r => rect(st, r));
const walls = (st, list, h) => list.map(r => {
  const m = rect(st, r);
  return { ...m, outer: Math.min(m.x1 - m.x0, m.y1 - m.y0) > 0.2, ...(h ? { h } : {}) };
});
const open = (st, kind, list, closed = false) => list.map(r => ({ ...rect(st, r), kind, closed }));
const fix = (st, name, r, z1, slot, z0 = 0) => ({ ...rect(st, r), name, z0, z1, slot });

// ───────────── stairs (all rise toward the back) ─────────────
const hallStair = { ...rect(0, [414, 480, 473, 660]), lowStorey: 0, zLow: 0, zHigh: Z1, steps: 15 };       // hall -> first-floor landing
const kitchenStair = { ...rect(0, [145, 141, 205, 322]), lowStorey: 0, zLow: 0, zHigh: Z1, steps: 15 };    // winder, drawn straight: kitchen -> living room
const upperStair = {                                                                                        // landing -> second floor
  x0: toMetres(1, 426, 0).x, x1: toMetres(1, 482, 0).x, y0: toMetres(1, 0, 412).y, y1: toMetres(2, 0, 230).y,
  lowStorey: 1, zLow: Z1, zHigh: Z2, steps: 15,
};

// ───────────── ground floor (040) ─────────────
const counterA = [145, 349, 183, 466], counterB = [183, 437, 333, 466];
const ground = {
  z: 0, h: H,
  slabs: rects(0, [[128, 125, 488, 764]]),
  walls: walls(0, [
    [128, 125, 158, 141], [220, 125, 332, 141], [445, 125, 488, 141],          // back wall
    [129, 141, 145, 748], [473, 141, 488, 748],                               // party walls
    [145, 322, 217, 349],                                                     // shaft
    [145, 466, 340, 473],                                                     // kitchen | study
    [334, 391, 340, 492], [334, 550, 340, 692],                               // study | hall
    [334, 391, 345, 397], [402, 391, 473, 397],                               // hall | kitchen
    [407, 397, 414, 413], [407, 471, 414, 495], [414, 485, 473, 490],         // WC
    [407, 553, 414, 662],                                                     // stair side wall
    [306, 692, 340, 748],                                                     // meter cupboard
    [129, 748, 162, 764], [306, 748, 340, 764], [449, 748, 488, 764],         // front wall
  ]),
  openings: [
    ...open(0, 'door', [[345, 391, 402, 397], [334, 492, 340, 550], [407, 413, 414, 471]]),
    ...open(0, 'door', [[407, 495, 414, 553], [340, 748, 395, 764]], true),   // under-stair cupboard, front door
    ...open(0, 'win', [[158, 125, 220, 141]], true),
    ...open(0, 'gdoor', [[332, 125, 445, 141], [162, 748, 306, 764], [395, 748, 449, 764]], true),   // garden doors, study front glazing, door side light
  ],
  flights: [hallStair, kitchenStair],
  fixtures: [
    fix(0, 'Aanrecht.links', counterA, 0.9, 'kitchenFront'), fix(0, 'Aanrecht.muur', counterB, 0.9, 'kitchenFront'),
    fix(0, 'Werkblad.links', counterA, 0.94, 'worktop', 0.9), fix(0, 'Werkblad.muur', counterB, 0.94, 'worktop', 0.9),
    fix(0, 'Kastenwand', [433, 228, 473, 306], 2.1, 'kitchenFront'),
    fix(0, 'Toilet', [432, 447, 458, 480], 0.42, 'trim'),
    fix(0, 'Fontein', [458, 402, 473, 420], 0.85, 'trim', 0.7),
  ],
  low: [], skylights: [],
};

// ───────────── first floor (041) ─────────────
const first = {
  z: Z1, h: H,
  slabs: rects(1, [[139, 125, 426, 762], [420, 125, 499, 224], [420, 412, 499, 478], [420, 655, 499, 762]]),
  walls: [
    ...walls(1, [
      [139, 125, 171, 140], [223, 125, 276, 140], [469, 125, 499, 140],        // back wall
      [139, 140, 155, 746], [482, 140, 499, 746],                             // party walls
      [155, 321, 227, 346],                                                   // shaft
      [420, 225, 426, 412], [420, 470, 426, 762],                             // living room | stairs
      [139, 746, 183, 762], [465, 746, 499, 762],                             // front wall
    ]),
    ...walls(1, [[212, 200, 216, 321]], 1.0),                                 // railing beside the kitchen stair
  ],
  openings: [
    ...open(1, 'door', [[420, 412, 426, 470]]),                               // landing -> living room
    ...open(1, 'door', [[426, 219, 482, 225]], true),                         // cupboard under the upper stair
    ...open(1, 'win', [[171, 125, 223, 140], [276, 125, 469, 140], [183, 746, 420, 762], [426, 746, 465, 762]], true),
  ],
  flights: [upperStair],
  fixtures: [], low: [], skylights: [],
};

// ───────────── second floor (043) ─────────────
const second = {
  z: Z2, h: H,
  slabs: rects(2, [[141, 123, 427, 766], [427, 123, 502, 230], [427, 387, 502, 766]]),
  walls: [
    ...walls(2, [
      [142, 123, 189, 139], [245, 123, 292, 139], [348, 123, 399, 139], [455, 123, 502, 139],   // back wall
      [141, 139, 157, 750], [487, 139, 502, 750],                             // party walls
      [141, 320, 355, 326], [348, 139, 355, 261], [348, 326, 355, 414],       // back bedroom, landing wall
      [157, 327, 229, 349],                                                   // shaft
      [141, 472, 355, 478],                                                   // bathroom | main bedroom
      [349, 538, 355, 750], [355, 545, 358, 551], [415, 545, 502, 551],       // main bedroom | small bedroom
      [420, 387, 502, 393], [420, 393, 427, 441], [420, 499, 427, 545],       // closet
      [141, 750, 189, 766], [245, 750, 292, 766], [348, 750, 399, 766], [454, 750, 502, 766],   // front wall
    ]),
    ...walls(2, [[423, 230, 427, 387]], 1.0),                                 // railing beside the stair hole
  ],
  openings: [
    ...open(2, 'door', [[348, 261, 355, 320], [348, 414, 355, 472], [349, 478, 355, 538], [358, 545, 415, 551], [420, 441, 427, 499]]),
    ...open(2, 'win', [[189, 123, 245, 139], [292, 123, 348, 139], [399, 123, 455, 139],
      [189, 750, 245, 766], [292, 750, 348, 766], [399, 750, 454, 766]], true),
  ],
  flights: [],
  fixtures: [
    fix(2, 'Bad', [160, 355, 210, 466], 0.55, 'trim'),
    fix(2, 'Toilet', [246, 330, 270, 364], 0.42, 'trim'),
    fix(2, 'Douche', [291, 330, 347, 385], 0.05, 'trim'),
    fix(2, 'Douchewand', [289, 330, 291, 385], 2.0, 'glass'), fix(2, 'Douchewand2', [291, 385, 347, 387], 2.0, 'glass'),
    fix(2, 'Wastafel', [276, 440, 316, 468], 0.85, 'kitchenFront'),
  ],
  low: [], skylights: [],
};

export const STOREYS = [ground, first, second];

/** Everything a walking character cannot pass on a storey (flights are handled in collide.js). */
export function blockers(storey) {
  const s = STOREYS[storey];
  return [...s.walls, ...s.fixtures, ...s.openings.filter(o => o.closed)];
}

// ───────────── rooms ─────────────
const room = (id, name, storey, pxRects, spot) =>
  ({ id, name, storey, rects: rects(storey, pxRects), spot: toMetres(storey, ...spot) });

export const ROOMS = [
  room('hal', 'Hall', 0, [[340, 397, 407, 748], [407, 662, 473, 748]], [375, 600]),
  room('wc', 'Toilet', 0, [[414, 397, 473, 485]], [440, 424]),
  room('werkkamer', 'Study', 0, [[145, 473, 334, 748]], [240, 610]),
  room('keuken', 'Kitchen', 0, [[145, 141, 473, 391], [145, 391, 334, 466]], [300, 280]),
  room('woonkamer', 'Living room', 1, [[155, 140, 420, 746], [426, 140, 482, 219]], [290, 450]),
  room('tussenbordes', 'Stair landing', 1, [[426, 412, 482, 478]], [454, 445]),
  room('slaapkamer1', 'Main bedroom', 2, [[157, 478, 349, 750]], [250, 610]),
  room('slaapkamer2', 'Back bedroom', 2, [[157, 139, 348, 320]], [250, 230]),
  room('slaapkamer3', 'Small bedroom', 2, [[355, 551, 487, 750]], [420, 650]),
  room('badkamer', 'Bathroom', 2, [[157, 349, 348, 472]], [240, 412]),
  room('overloop', 'Landing', 2, [[355, 139, 423, 545], [423, 139, 487, 230]], [390, 300]),
  room('kast', 'Closet', 2, [[427, 393, 487, 545]], [456, 500]),
];

export function roomAt(storey, x, y) {
  return ROOMS.find(r => r.storey === storey &&
    r.rects.some(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1)) ?? null;
}

export const START = { storey: 0, x: toMetres(0, 367, 0).x, y: 0.8, facing: 90 };

/** what the shared engine needs to know about this particular house */
export const HOUSE = {
  id: 'teslastraat', address: 'Teslastraat', mark: 'TS',
  storeyNames: ['Ground floor', 'First floor', 'Second floor'],
  landings: ['hal', 'woonkamer', 'overloop'],
  centre: { x: 2.55, y: 4.7, dist: 17 },
  thumb: { storey: 1, from: [9.2, -3.2, 9.4], to: [2.3, 4.6, 3.3] },          // the living room, first floor
  selftest: { room: 'woonkamer' },
};
