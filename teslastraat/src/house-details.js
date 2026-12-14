// The things that make this particular house recognisable (three.js; one file per house).
import { toMetres } from './house.js';

/** called once by shell.js. g: ground-floor group; box(parent, rect, z0, z1, material); mat(key, storey?) */
export function details({ g, box, mat }) {
  const R = (a, b, c, d) => { const p = toMetres(0, a, d), q = toMetres(0, c, b); return { x0: p.x, y0: p.y, x1: q.x, y1: q.y }; };
  // kitchen (photos): white wall cabinets over the long counter, hob with a steel hood on the short leg, sink, black fridge
  box(g, R(200, 447, 333, 466), 1.45, 2.15, mat('kitchenFront'));
  box(g, R(160, 366, 183, 404), 0.94, 0.947, mat('oven'), false);
  box(g, R(147, 366, 172, 404), 1.62, 1.7, mat('metal'));
  box(g, R(147, 378, 158, 392), 1.7, 2.45, mat('metal'));
  box(g, R(238, 442, 277, 462), 0.94, 0.946, mat('metal'), false);
  box(g, R(255, 458, 259, 462), 0.94, 1.22, mat('oven'));
  box(g, R(432, 228, 434, 262), 0.02, 1.85, mat('dark'));
  box(g, R(431, 270, 434, 300), 1.05, 1.45, mat('oven'));
}
