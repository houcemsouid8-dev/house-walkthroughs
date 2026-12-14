// Character movement: walls, furniture, floor edges and stairs. Pure.
import { STOREYS, blockers } from './house.js';

export const R = 0.25;        // character radius
const END = 0.9;              // how close to a flight's end you may step on or off
const SUB = 0.1;              // longest move resolved in one go

const flightOf = (b) => STOREYS[b.flight.storey].flights[b.flight.index];
const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
const onSlab = (storey, x, y) => STOREYS[storey].slabs.some(r => inRect(r, x, y));
const BLOCK = STOREYS.map((_, s) => blockers(s));

/** push point p out of rectangle r grown by R */
function pushRect(p, r) {
  const cx = Math.max(r.x0, Math.min(p.x, r.x1)), cy = Math.max(r.y0, Math.min(p.y, r.y1));
  let dx = p.x - cx, dy = p.y - cy;
  const d = Math.hypot(dx, dy);
  if (d >= R) return;
  if (d > 1e-9) { p.x = cx + (dx / d) * R; p.y = cy + (dy / d) * R; return; }
  // centre inside: leave by the nearest side
  const out = [[p.x - r.x0, -1, 0], [r.x1 - p.x, 1, 0], [p.y - r.y0, 0, -1], [r.y1 - p.y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
  p.x += out[1] * (out[0] + R); p.y += out[2] * (out[0] + R);
}

function pushObb(p, o) {
  const a = (o.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const lx = (p.x - o.x) * c + (p.y - o.y) * s, ly = -(p.x - o.x) * s + (p.y - o.y) * c;
  const q = { x: lx, y: ly };
  pushRect(q, { x0: -o.w / 2, x1: o.w / 2, y0: -o.d / 2, y1: o.d / 2 });
  p.x = o.x + q.x * c - q.y * s; p.y = o.y + q.x * s + q.y * c;
}

function resolve(p, storey, obbs) {
  for (let i = 0; i < 3; i++) {
    for (const r of BLOCK[storey]) pushRect(p, r);
    for (const o of obbs) pushObb(p, o);
  }
}

const blocked = (storey, x, y, obbs) => {
  const p = { x, y };
  resolve(p, storey, obbs);
  return Math.abs(p.x - x) > 1e-6 || Math.abs(p.y - y) > 1e-6;
};

/** the flight a body on `storey` would be standing in at (x, y), and whether it may step onto it there */
function flightAt(storey, x, y) {
  let hole = false;
  for (let s = Math.max(0, storey - 1); s <= storey; s++) {
    for (const [index, f] of STOREYS[s].flights.entries()) {
      if (!inRect(f, x, y)) continue;
      const up = f.lowStorey === storey && y <= f.y0 + END;         // bottom end, going up
      const down = f.lowStorey === storey - 1 && y >= f.y1 - END;   // top end, going down
      if (up || down) return { enter: { storey: s, index } };
      hole = true;
    }
  }
  return hole ? { hole: true } : null;
}

function offFlight(b, dx, dy, obbs) {
  const tryMove = (mx, my) => {
    const p = { x: b.x + mx, y: b.y + my };
    resolve(p, b.storey, obbs);
    const f = flightAt(b.storey, p.x, p.y);
    if (f?.enter) return { ...p, storey: b.storey, flight: f.enter };
    if (f?.hole || !onSlab(b.storey, p.x, p.y)) return null;
    return { ...p, storey: b.storey, flight: null };
  };
  return tryMove(dx, dy) ?? (dx ? tryMove(dx, 0) : null) ?? (dy ? tryMove(0, dy) : null) ?? b;
}

function onFlight(b, dx, dy, obbs) {
  const f = flightOf(b), low = f.lowStorey;
  const half = (y) => ((y - f.y0) / (f.y1 - f.y0) < 0.5 ? low : low + 1);
  const p = { x: b.x + dx, y: b.y + dy };
  resolve(p, half(p.y), []);
  if (inRect(f, p.x, p.y)) return { ...p, storey: half(p.y), flight: b.flight };
  // leaving: only near an end, onto a free spot of that end's storey
  const dest = b.y <= f.y0 + END ? low : b.y >= f.y1 - END ? low + 1 : null;
  if (dest != null && onSlab(dest, p.x, p.y) && !flightAt(dest, p.x, p.y) && !blocked(dest, p.x, p.y, obbs))
    return { ...p, storey: dest, flight: null };
  const q = { x: Math.max(f.x0, Math.min(p.x, f.x1)), y: Math.max(f.y0, Math.min(p.y, f.y1)) };
  return { ...q, storey: half(q.y), flight: b.flight };
}

/** Move a body by (dx, dy) with sliding. obbs: furniture footprints on the body's storey. */
export function step(body, dx, dy, obbs = []) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / SUB));
  let b = body;
  for (let i = 0; i < n; i++) b = b.flight ? onFlight(b, dx / n, dy / n, obbs) : offFlight(b, dx / n, dy / n, obbs);
  return b;
}

/** floor height under the body */
export function heightOf(body) {
  if (!body.flight) return STOREYS[body.storey].z;
  const f = flightOf(body), t = Math.max(0, Math.min(1, (body.y - f.y0) / (f.y1 - f.y0)));
  return f.zLow + t * (f.zHigh - f.zLow);
}

/** the body itself if it stands free, else the nearest free position on its storey (rings of 0.1 m, up to 3 m) */
export function freeSpot(body, obbs = []) {
  if (body.flight) return body;
  const ok = (x, y) => onSlab(body.storey, x, y) && !flightAt(body.storey, x, y) && !blocked(body.storey, x, y, obbs);
  if (ok(body.x, body.y)) return body;
  for (let r = 0.1; r <= 3.0001; r += 0.1)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 2 * Math.PI, x = body.x + r * Math.cos(a), y = body.y + r * Math.sin(a);
      if (ok(x, y)) return { ...body, x, y };
    }
  return body;
}
