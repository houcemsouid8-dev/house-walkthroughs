// The design model: palettes, colour resolution, pieces hosted on other pieces,
// parse/serialise, undo history. Pure: no three.js, no DOM.

export const ROLES = ['main', 'second', 'accent', 'wood', 'metal', 'textile'];
export const FINISH_KEYS = ['wall', 'floor0', 'floor1', 'trim', 'kitchenFront', 'worktop', 'stair'];

const palette = (id, name, hexes) => ({
  id, name, colors: Object.fromEntries([...ROLES, ...FINISH_KEYS].map((k, i) => [k, hexes.split(' ')[i]])),
});
// order: main second accent wood metal textile | wall floor0 floor1 trim kitchenFront worktop stair
export const PALETTES = [
  palette('warm-earth', 'Warm Earth', '#7a4a2e #9a7b2f #b5261e #c79a5b #1c1c1c #d9cdb8 #e9dcc6 #cfcac2 #c9a26b #f1ece2 #a9794a #f2f0ec #c79a5b'),
  palette('scandi', 'Light Scandinavian', '#d8d4cc #a8b5a2 #2f4858 #dcc39a #9a9a9a #f4f1ea #f7f5f0 #e3e0da #e0c9a0 #ffffff #e9e6df #ffffff #dcc39a'),
  palette('moody', 'Dark and Moody', '#2f3a36 #5b3a3a #c08a3e #4a3324 #b08d57 #8a8378 #3b3f3c #4a4744 #5a4030 #2a2c2b #1f2523 #2b2b2b #4a3324'),
  palette('coastal', 'Coastal', '#e8e2d4 #6f95b3 #1f4e79 #cdb58f #c9c9c9 #ffffff #f2f5f6 #dfe3e4 #d9c4a1 #ffffff #dfe8ee #ffffff #cdb58f'),
  palette('bold', 'Bold Colour', '#1f6f5c #e0527a #f2b632 #b9763f #20304a #f3e3d3 #f6e7dc #d9d2c8 #b9763f #20304a #1f6f5c #f7f3ee #b9763f'),
  palette('midcentury', 'Mid-century', '#c8641e #2f6f73 #d9a326 #8a5a33 #2a2a2a #efe6d2 #f3ecdf #d6d0c4 #a8703f #f3ecdf #8a5a33 #f4f1ea #8a5a33'),
  palette('soft-grey', 'Soft Grey', '#8b8f94 #2f3338 #2f6fb0 #b98a5e #1c1c1c #ecebe8 #f4f3f0 #9c7350 #9c7350 #ffffff #f7f7f5 #a87b4f #f2f2ef'),
];

const clone = (o) => JSON.parse(JSON.stringify(o));
const byId = (design, id) => design.items.find(i => i.id === id);
const rotate = (x, y, deg) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: x * c - y * s, y: x * s + y * c };
};

export function newDesign(name, pal) {
  return { v: 1, id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, palette: clone(pal), finishes: {}, items: [] };
}

/** colour of each slot: hand-set, else the palette colour of the slot's role */
export function colorsOf(item, def, pal) {
  return Object.fromEntries(Object.entries(def.slots).map(([slot, role]) => [slot, item.colors?.[slot] ?? pal.colors[role]]));
}
export const finishOf = (design, key) => design.finishes[key] ?? design.palette.colors[key];

/** hand-set colours and finishes are left alone */
export function setPalette(design, pal) { design.palette = clone(pal); }

const nextId = (design) => 'p' + (1 + Math.max(0, ...design.items.map(i => +i.id.slice(1) || 0)));

export function add(design, item) {
  const it = { ...item, id: nextId(design), colors: item.colors ?? {} };
  design.items.push(it);
  return it;
}

const childrenOf = (design, id) => design.items.filter(i => i.parent === id);

export function remove(design, id) {
  for (const c of childrenOf(design, id)) remove(design, c.id);
  design.items = design.items.filter(i => i.id !== id);
}

/** copy a piece and what stands on it. Floor pieces step aside, hosted ones sit beside the original,
 *  wall pieces stay put on the wall line (the editor slides them along the wall). */
export function duplicate(design, id, catalog = {}) {
  const src = byId(design, id);
  const shift = src.parent ? { x: src.x + 0.15 } : catalog[src.type]?.place === 'wall' ? {} : { x: src.x + 0.3, y: src.y + 0.3 };
  const copy = add(design, { ...clone(src), ...shift });
  for (const c of childrenOf(design, id)) add(design, { ...clone(c), parent: copy.id });
  return copy;
}

/** a small piece put down off any furniture: rest it on the fixed fixture under it (worktop), else on the floor */
export function settle(item, fixtures) {
  const top = Math.max(0, ...fixtures.filter(f => item.x >= f.x0 && item.x <= f.x1 && item.y >= f.y0 && item.y <= f.y1 && f.z1 <= 1.3).map(f => f.z1));
  if (top > 0) item.z = top; else delete item.z;
}

/** world pose, following the host */
export function pose(design, item, catalog) {
  if (!item.parent) return { x: item.x, y: item.y, rot: item.rot, z: item.z ?? 0, storey: item.storey };
  const h = byId(design, item.parent), hp = pose(design, h, catalog), r = rotate(item.x, item.y, hp.rot);
  return { x: hp.x + r.x, y: hp.y + r.y, rot: hp.rot + item.rot, z: hp.z + (catalog[h.type].surfaceH ?? 0), storey: hp.storey };
}

/** put a piece on a host (or back on the floor with null), keeping it where it is in the room */
export function host(design, id, hostId, catalog) {
  const it = byId(design, id), w = pose(design, it, catalog);
  if (hostId == null) {
    delete it.parent;
    Object.assign(it, { x: w.x, y: w.y, rot: w.rot, storey: w.storey });
    return;
  }
  const hp = pose(design, byId(design, hostId), catalog), l = rotate(w.x - hp.x, w.y - hp.y, -hp.rot);
  Object.assign(it, { parent: hostId, x: l.x, y: l.y, rot: w.rot - hp.rot, storey: hp.storey });
  delete it.z;
}

/** replace a piece by another type in the same spot; hosted pieces stay on it, or drop to the floor */
export function swap(design, id, newType, catalog) {
  const it = byId(design, id), def = catalog[newType], kids = childrenOf(design, id);
  if (def.surfaceH == null) for (const c of kids) host(design, c.id, null, catalog);
  it.type = newType;
  delete it.size;
  if (def.surfaceH != null) for (const c of kids) {
    c.x = Math.max(-(def.w / 2 - 0.05), Math.min(c.x, def.w / 2 - 0.05));
    c.y = Math.max(-(def.d / 2 - 0.05), Math.min(c.y, def.d / 2 - 0.05));
  }
}

/** keep a floor piece's centre on the storey's slabs (10 cm in from the edge) */
export function clampToFloor(item, def, slabs) {
  if (slabs.some(r => item.x >= r.x0 && item.x <= r.x1 && item.y >= r.y0 && item.y <= r.y1)) return;
  let best = null;
  for (const r of slabs) {
    const x = Math.max(r.x0 + 0.1, Math.min(item.x, r.x1 - 0.1)), y = Math.max(r.y0 + 0.1, Math.min(item.y, r.y1 - 0.1));
    const d = Math.hypot(x - item.x, y - item.y);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (best) { item.x = best.x; item.y = best.y; }
}

/** footprints the character cannot walk through */
export function obbs(design, storey, catalog) {
  return design.items
    .filter(i => !i.parent && i.storey === storey && catalog[i.type]?.blocks && catalog[i.type].place === 'floor')
    .map(i => ({ x: i.x, y: i.y, w: catalog[i.type].w, d: catalog[i.type].d, rot: i.rot }));
}

export const serialize = (design) => JSON.stringify(design);

/** never throws: returns { design: null, skipped: [reason] } for anything that is not a design */
export function parse(text, catalog) {
  let raw;
  try { raw = typeof text === 'string' ? JSON.parse(text) : text; } catch { return { design: null, skipped: ['not a design file (unreadable)'] }; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.items) || typeof raw.palette?.colors !== 'object')
    return { design: null, skipped: ['not a design file'] };
  if (raw.v !== 1) return { design: null, skipped: [`design "${raw.name ?? '?'}" is from another version (${raw.v})`] };
  const skipped = [];
  const design = { ...raw, name: String(raw.name ?? 'Untitled') };
  design.palette = { id: raw.palette.id ?? 'custom', name: raw.palette.name ?? 'Custom', colors: { ...PALETTES[0].colors, ...raw.palette.colors } };
  const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  design.finishes = plain(raw.finishes);
  const ids = new Set();
  design.items = raw.items.filter(i => {
    const known = i && typeof i === 'object' && catalog[i.type];
    const ok = known && [i.x, i.y, i.rot].every(Number.isFinite) && typeof i.id === 'string' && [0, 1, 2].includes(i.storey) && !ids.has(i.id);
    if (ok) ids.add(i.id);
    else skipped.push(`"${design.name}": ${known ? `a damaged ${catalog[i.type].name.toLowerCase()}` : `unknown piece "${i?.type ?? '?'}"`} skipped`);
    return ok;
  }).map(i => ({ ...i, colors: plain(i.colors) }));
  for (let changed = true; changed;) {                                 // hosted pieces need a real host that can carry things
    changed = false;
    for (const i of design.items) {
      if (!i.parent) continue;
      const h = byId(design, i.parent);
      if (h && !h.parent && catalog[h.type].surfaceH != null) continue;
      skipped.push(`"${design.name}": ${catalog[i.type].name} lost what it stood on, skipped`);
      design.items = design.items.filter(x => x !== i);
      changed = true;
    }
  }
  return { design, skipped };
}

export class History {
  constructor(limit = 100) { this.limit = limit; this.stack = []; this.at = -1; }
  commit(design) {
    this.stack.length = this.at + 1;
    this.stack.push(serialize(design));
    if (this.stack.length > this.limit) this.stack.shift();
    this.at = this.stack.length - 1;
  }
  undo() { return this.at > 0 ? JSON.parse(this.stack[--this.at]) : null; }
  redo() { return this.at < this.stack.length - 1 ? JSON.parse(this.stack[++this.at]) : null; }
  get canUndo() { return this.at > 0; }
  get canRedo() { return this.at < this.stack.length - 1; }
}
