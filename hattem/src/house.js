// Measured house data, ported from ../Blender/build_hattem.py (same pixel
// rectangles, same px/m scales). Pure: no three.js, no DOM.
// Pixel rects are (x0, y0, x1, y1) on the plan images, origin top-left.
// World: metres, x to the right, y toward the back of the house.

const Z1 = 2.8, Z2 = 5.4;
const F1X = (px) => (px - 177) / 98.05, F1Y = (py) => (1496 - py) / 98.05;
const FRAMES = [
  { s: 84.9, px0: 197, py0: 1731, X0: 0, Y0: 0 },
  { s: 98.05, px0: 177, py0: 1496, X0: 0, Y0: 0 },
  { s: 154.85, px0: 175, py0: 1578, X0: F1X(498), Y0: F1Y(1405) },   // attic sits on the right block of the first floor
];

export const KINDS = {
  door: { bottom: 0, top: 2.1, glazed: false },
  win: { bottom: 0.9, top: 2.2, glazed: true },
  gdoor: { bottom: 0, top: 2.3, glazed: true },
  garage: { bottom: 0, top: 2.2, glazed: false },
};

export function toMetres(storey, px, py) {
  const f = FRAMES[storey];
  return { x: f.X0 + (px - f.px0) / f.s, y: f.Y0 + (f.py0 - py) / f.s };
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

// ───────────── ground floor (plan1, 84.9 px/m) ─────────────
const island = [628, 860, 732, 1058];
const ground = {
  z: 0, h: 2.5,
  slabs: rects(0, [[210, 128, 482, 715], [172, 715, 476, 1491], [450, 715, 698, 1755],
    [673, 636, 1228, 960], [690, 937, 1050, 1664]]),
  walls: [
    ...walls(0, [
      [210, 128, 235, 715], [210, 128, 482, 142], [460, 403, 482, 425],               // overkapping: side, back, post
      [172, 715, 197, 1491], [172, 715, 308, 740], [395, 715, 526, 740], [608, 715, 698, 740],
      [172, 1466, 216, 1491], [418, 1466, 476, 1491],
      [450, 740, 475, 798], [450, 866, 475, 1755],                                    // garage | house
      [197, 780, 235, 792], [197, 835, 235, 847], [197, 890, 235, 902],               // 3 cupboards
      [197, 945, 256, 953], [323, 945, 450, 953],                                     // berging | garage
      [673, 636, 700, 663], [673, 706, 698, 797],
      [938, 636, 950, 660], [1202, 636, 1228, 660], [1203, 636, 1228, 959],
      [1026, 937, 1050, 1404], [1026, 1530, 1050, 1664],
      [665, 1640, 766, 1664], [978, 1640, 1050, 1664],
      [665, 1360, 690, 1755],                                                         // entree | woonkamer
      [475, 1203, 536, 1210], [528, 1203, 536, 1274], [528, 1266, 563, 1274],                                 // stair enclosure
      [450, 1731, 506, 1755], [531, 1731, 568, 1755], [651, 1731, 690, 1755],
      [475, 1582, 485, 1590], [553, 1582, 568, 1590], [475, 1622, 568, 1630],
      [560, 1582, 568, 1640], [560, 1707, 568, 1731],
    ]),
    // stair side wall: drawn stepped (oak zig-zag, photo 536), blocks like any wall
    { ...rect(0, [555, 1266, 563, 1512]), outer: false, zigzag: true },
    // the box the Blender script called "Haard" is a plastered pier at the end of the peninsula (photo 004)
    { ...rect(0, [628, 1058, 732, 1121]), outer: false },
  ],
  openings: [
    ...open(0, 'door', [[308, 715, 395, 740], [450, 798, 475, 866], [256, 945, 323, 953],
      [563, 1358, 665, 1368], [485, 1582, 553, 1590], [560, 1640, 568, 1707]]),
    ...open(0, 'door', [[568, 1731, 651, 1755]], true),                               // front door
    ...open(0, 'garage', [[216, 1466, 418, 1491]], true),
    ...open(0, 'win', [[526, 715, 608, 740], [673, 663, 698, 706], [1050, 946, 1203, 960],
      [1026, 1404, 1050, 1530], [766, 1640, 978, 1664], [506, 1731, 531, 1755]], true),
    ...open(0, 'gdoor', [[700, 636, 938, 660], [950, 636, 1202, 660]], true),         // sliding doors
  ],
  flights: [{ ...rect(0, [476, 1273, 555, 1513]), lowStorey: 0, zLow: 0, zHigh: Z1, steps: 14 }],
  fixtures: [
    fix(0, 'Buitenberging', [237, 142, 481, 205], 0.9, 'trim'),
    fix(0, 'Wasmachine', [347, 892, 397, 943], 0.85, 'trim'),
    fix(0, 'Droger', [397, 890, 448, 945], 0.85, 'trim'),
    fix(0, 'Garage.Aanrecht', [325, 955, 449, 1003], 0.9, 'trim'),
    fix(0, 'Garage.Kasten', [398, 1003, 449, 1177], 0.9, 'trim'),
    fix(0, 'Keuken.Kastenwand', [476, 890, 525, 1200], 2.2, 'kitchenFront'),
    fix(0, 'Keuken.Eiland', island, 0.92, 'kitchenFront'),
    fix(0, 'Keuken.Werkblad', [island[0] - 2, island[1] - 2, island[2] + 2, island[3]], 0.96, 'worktop', 0.92),
    fix(0, 'Toilet', [497, 1672, 527, 1712], 0.42, 'trim'),
    fix(0, 'Fontein', [477, 1633, 495, 1672], 0.85, 'trim', 0.7),
  ],
  low: [],
  skylights: rects(0, [[752, 835, 987, 905]]),
};

// ───────────── first floor (plan2, 98.05 px/m) ─────────────
const first = {
  z: Z1, h: 2.33,
  slabs: rects(1, [[147, 336, 498, 1194], [498, 336, 738, 968], [590, 968, 738, 1194],
    [468, 1164, 745, 1539], [716, 587, 1162, 1434]]),
  walls: [
    ...walls(1, [
      [147, 336, 738, 365], [147, 336, 177, 1194], [147, 1164, 498, 1194],
      [716, 336, 738, 871], [716, 950, 738, 1060], [716, 1139, 738, 1405], [716, 1405, 745, 1539],
      [468, 336, 498, 713], [468, 791, 498, 815], [468, 893, 498, 1539],              // spine wall
      [177, 462, 716, 473],                                                           // knee wall at the back
      [498, 794, 716, 808], [574, 706, 583, 794],                                     // inloopkast
      [498, 1195, 632, 1206], [710, 1195, 716, 1206],                                 // overloop | badkamer
      [468, 1496, 522, 1539], [617, 1496, 745, 1539],
      [619, 1321, 716, 1331],                                                         // shower wall
      [738, 587, 807, 616], [1053, 587, 1162, 616], [1134, 587, 1162, 1434],
      [738, 998, 1134, 1012], [738, 1405, 830, 1434], [1076, 1405, 1162, 1434],
      [1078, 1012, 1084, 1405],                                                       // wardrobe front
    ]),
    ...walls(1, [[590, 968, 597, 1130]], 1.0),                                        // railing
  ],
  openings: [
    ...open(1, 'door', [[716, 871, 738, 950], [716, 1060, 738, 1139], [468, 713, 498, 791],
      [468, 815, 498, 893], [632, 1195, 710, 1206]]),
    ...open(1, 'win', [[522, 1496, 617, 1539], [807, 587, 1053, 616], [830, 1405, 1076, 1434]], true),
  ],
  flights: [{ ...rect(1, [498, 968, 590, 1195]), lowStorey: 1, zLow: Z1, zHigh: Z2, steps: 13 }],
  fixtures: [
    // the bathtub is a movable catalogue piece, not a fixture
    fix(1, 'Toilet', [520, 1232, 568, 1265], 0.42, 'trim'),
    fix(1, 'Wastafel', [499, 1312, 541, 1496], 0.85, 'trim'),
    fix(1, 'Douchewand', [617, 1331, 621, 1435], 2.0, 'glass'),
  ],
  low: rects(1, [[177, 473, 468, 497], [498, 473, 716, 497], [177, 977, 468, 1164]]),
  skylights: rects(1, [[278, 473, 382, 555]]),
};

// ───────────── attic (plan3, 154.85 px/m) ─────────────
const attic = {
  z: Z2, h: 2.2,
  slabs: rects(2, [[130, 284, 1228, 877], [130, 1245, 1228, 1625], [320, 877, 1228, 1245], [130, 877, 175, 1245]]),
  walls: [
    ...walls(2, [
      [130, 284, 1228, 331], [130, 1578, 1228, 1625],
      [130, 284, 175, 880], [130, 1062, 175, 1625], [1181, 284, 1228, 828], [1181, 1011, 1228, 1625],
      [545, 331, 560, 897], [545, 1015, 560, 1578],                                   // overloop | slaapkamer
      [175, 858, 410, 876], [533, 858, 545, 876],                                     // berging
      [175, 1360, 373, 1385], [462, 1360, 545, 1385],                                 // kast
    ]),
    // railing starts at 1010 (script: 955) so the stair arrival has a 0.86 m opening to step off sideways
    ...walls(2, [[320, 1010, 334, 1255], [175, 1244, 334, 1255]], 1.0),
  ],
  openings: [
    ...open(2, 'door', [[545, 897, 560, 1015], [410, 858, 533, 876], [373, 1360, 462, 1385]]),
    ...open(2, 'win', [[130, 880, 175, 1062], [1181, 828, 1228, 1011]], true),
  ],
  flights: [],
  fixtures: [fix(2, 'CV-ketel', [177, 739, 238, 808], 1.6, 'metal')],
  low: rects(2, [[175, 331, 545, 627], [560, 331, 1181, 627], [175, 1282, 545, 1360],
    [175, 1385, 545, 1578], [560, 1282, 1181, 1578]]),
  skylights: [],
};

Object.assign(ground.slabs[0], { outdoor: true, roof: 2.45 });              // overkapping: paved, roofed, no storey above

export const STOREYS = [ground, first, attic];

/** what the shared engine needs to know about this particular house */
export const HOUSE = {
  id: 'hattem', address: 'Duisteresteeg 3', mark: 'D3',
  storeyNames: ['Ground floor', 'First floor', 'Attic'],
  landings: ['entree', 'overloop', 'zolderoverloop'],                      // where the storey buttons put you
  centre: { x: 6, y: 8.5, dist: 24 },                                      // whole-house floor-plan view
  thumb: { storey: 0, from: [13.6, -2.4, 7.2], to: [7.6, 6.2, 0.4] },      // style thumbnails: [x, y, height]
  selftest: { room: 'woonkamer' },
};

/** Everything a walking character cannot pass on a storey (flights are handled in collide.js). */
export function blockers(storey) {
  const s = STOREYS[storey];
  return [...s.walls, ...s.fixtures, ...s.openings.filter(o => o.closed)];
}

// ───────────── rooms ─────────────
const room = (id, name, storey, pxRects, spot) =>
  ({ id, name, storey, rects: rects(storey, pxRects), spot: toMetres(storey, ...spot) });

export const ROOMS = [
  room('entree', 'Entrance', 0, [[476, 1210, 555, 1582], [563, 1368, 665, 1731], [476, 1513, 568, 1582]], [610, 1600]),
  room('toilet', 'Toilet', 0, [[475, 1630, 560, 1731]], [540, 1650]),
  room('keuken', 'Kitchen', 0, [[475, 740, 733, 1203]], [575, 1000]),
  room('dining', 'Dining', 0, [[733, 660, 1203, 946], [698, 660, 733, 740]], [860, 720]),
  room('woonkamer', 'Living room', 0, [[733, 946, 1026, 1640], [536, 1203, 733, 1360], [690, 1360, 733, 1640]], [830, 1250]),
  room('berging', 'Utility room', 0, [[197, 740, 450, 945]], [300, 840]),
  room('garage', 'Garage', 0, [[197, 953, 450, 1466]], [285, 1220]),
  room('overkapping', 'Outdoor kitchen', 0, [[235, 142, 482, 715]], [350, 430]),
  room('slaapkamer1', 'Main bedroom', 1, [[177, 473, 468, 1164]], [320, 700]),
  room('inloopkast', 'Walk-in closet', 1, [[498, 473, 716, 794]], [640, 650]),
  room('overloop', 'Landing', 1, [[498, 808, 716, 1195]], [650, 900]),
  room('badkamer', 'Bathroom', 1, [[498, 1206, 716, 1496]], [590, 1290]),
  room('slaapkamer2', 'Bedroom 2', 1, [[738, 616, 1134, 998]], [930, 806]),
  room('slaapkamer3', 'Bedroom 3', 1, [[738, 1012, 1134, 1405]], [900, 1226]),
  room('zolderberging', 'Attic storage', 2, [[175, 331, 545, 858]], [350, 750]),
  room('zolderoverloop', 'Attic landing', 2, [[175, 876, 545, 1360]], [440, 1100]),
  room('slaapkamer4', 'Attic bedroom', 2, [[560, 331, 1181, 1578]], [780, 978]),
  room('zolderkast', 'Attic cupboard', 2, [[175, 1385, 545, 1578]], [350, 1480]),
];

export function roomAt(storey, x, y) {
  return ROOMS.find(r => r.storey === storey &&
    r.rects.some(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1)) ?? null;
}

const door = toMetres(0, 609.5, 1731);
export const START = { storey: 0, x: door.x, y: 0.8, facing: 90 };
