// The things that make this particular house recognisable (three.js; one file per house).
import * as THREE from 'three';
import { toMetres } from './house.js';
import { V } from './shell.js';

/** called once by shell.js. g: ground-floor group; box(parent, rect, z0, z1, material); mat(key, storey?) */
export function details({ g, box, mat }) {
    const P = (px, py) => toMetres(0, px, py);
    // kitchen: two ovens and door seams on the tall cabinet wall (faces east)
    const face = P(525, 0).x;
    for (const py of [1010, 1080]) {
      const a = P(0, py + 30).y, b = P(0, py - 30).y;
      box(g, { x0: face, x1: face + 0.012, y0: a, y1: b }, 0.98, 1.56, mat('oven'));
    }
    for (const py of [945, 1045, 1115, 1150]) {
      const y = P(0, py).y;
      box(g, { x0: face, x1: face + 0.004, y0: y - 0.004, y1: y + 0.004 }, 0, 2.2, mat('oven'), false);
    }
    // peninsula: hob and sink
    const hob = P(680, 900), sink = P(680, 1020);
    box(g, { x0: hob.x - 0.3, x1: hob.x + 0.3, y0: hob.y - 0.4, y1: hob.y + 0.4 }, 0.96, 0.966, mat('oven'), false);
    box(g, { x0: sink.x - 0.2, x1: sink.x + 0.2, y0: sink.y - 0.25, y1: sink.y + 0.25 }, 0.955, 0.962, mat('metal'), false);
    box(g, { x0: sink.x - 0.25, x1: sink.x - 0.22, y0: sink.y - 0.015, y1: sink.y + 0.015 }, 0.96, 1.3, mat('metal'));
    box(g, { x0: sink.x - 0.25, x1: sink.x - 0.1, y0: sink.y - 0.015, y1: sink.y + 0.015 }, 1.28, 1.31, mat('metal'));
    // pier beside the peninsula: travertine splashback and an oak shelf on its kitchen face
    const pier = { ...P(628, 1058), x1: P(732, 0).x };
    box(g, { x0: pier.x, x1: pier.x1, y0: pier.y, y1: pier.y + 0.012 }, 0.96, 1.62, mat('travertine'));
    box(g, { x0: pier.x, x1: pier.x1, y0: pier.y, y1: pier.y + 0.2 }, 1.64, 1.68, mat('stair'));
    // arched glazed door between entree and living room: oak frame, leaf standing open against the wall
    const a = P(563, 1363), b = P(665, 1363), wood = mat('stair', 0), w = 0.05;
    box(g, { x0: a.x, x1: a.x + w, y0: a.y - 0.06, y1: a.y + 0.06 }, 0, 2.1, wood);
    box(g, { x0: b.x - w, x1: b.x, y0: a.y - 0.06, y1: a.y + 0.06 }, 0, 2.1, wood);
    box(g, { x0: a.x, x1: b.x, y0: a.y - 0.06, y1: a.y + 0.06 }, 2.05, 2.1, wood);
    const leafX = b.x - 0.03, y1 = a.y - 0.08, y0 = y1 - (b.x - a.x) + 0.1;
    box(g, { x0: leafX - 0.02, x1: leafX + 0.02, y0, y1 }, 0.02, 0.12, wood);
    box(g, { x0: leafX - 0.02, x1: leafX + 0.02, y0, y1: y0 + w }, 0.02, 1.7, wood);
    box(g, { x0: leafX - 0.02, x1: leafX + 0.02, y0: y1 - w, y1 }, 0.02, 1.7, wood);
    box(g, { x0: leafX - 0.006, x1: leafX + 0.006, y0, y1 }, 0.1, 1.9, mat('glass', 0), false);
    const arch = new THREE.Mesh(new THREE.TorusGeometry((y1 - y0) / 2 - w / 2, w / 2, 8, 24, Math.PI), wood);
    arch.rotation.y = Math.PI / 2;
    arch.position.copy(V(leafX, (y0 + y1) / 2, 1.7));
    arch.castShadow = true;
    g.add(arch);
}
