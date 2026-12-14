// The furniture pieces, built from simple rounded shapes. Metadata lives in catalog-meta.js.
// Local frame of a piece: x right, y up, +z is its front. Floor/surface pieces: origin at the
// centre of the footprint on the floor. Wall pieces: origin on the wall, bottom centre, body
// toward +z. Ceiling pieces: origin at the ceiling, hanging down.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { CATALOG_META, ARTWORKS, sizeOf } from './catalog-meta.js';

const KIND = {
  velvet: { roughness: 0.97 }, linen: { roughness: 0.92 }, wood: { roughness: 0.62 }, paint: { roughness: 0.8 },
  ceramic: { roughness: 0.32 }, metal: { roughness: 0.42, metalness: 0.55 }, glow: { roughness: 0.9 },
  leaf: { roughness: 0.85 }, open: { roughness: 0.75, side: THREE.DoubleSide },
};
const mats = new Map();
let glowLevel = 0.5;
function M(color, kind = 'paint') {
  const key = `${color}|${kind}`;
  if (!mats.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, ...KIND[kind] });
    if (kind === 'glow') { m.emissive = new THREE.Color(color); m.emissiveIntensity = glowLevel; }
    m.userData.kind = kind;
    mats.set(key, m);
  }
  return mats.get(key);
}
/** lamps glow harder in the evening */
export function setGlow(v) { glowLevel = v; for (const m of mats.values()) if (m.userData.kind === 'glow') m.emissiveIntensity = v; }

const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const tint = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(0xffffff), k).getHexString();
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

function put(g, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }
function box(g, w, h, d, mat, x = 0, y = 0, z = 0, r) {
  r = r ?? Math.min(0.03, Math.min(w, h, d) * 0.3);
  return put(g, r > 0.002 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
}
const cyl = (g, rt, rb, h, mat, x = 0, y = 0, z = 0, open = false) => put(g, new THREE.CylinderGeometry(rt, rb, h, 28, 1, open), mat, x, y, z);
function sph(g, r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) { const m = put(g, new THREE.SphereGeometry(r, 24, 16), mat, x, y, z); m.scale.set(sx, sy, sz); return m; }
const lathe = (g, pts, mat, x = 0, y = 0, z = 0) => put(g, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 28), mat, x, y, z);
function legs(g, mat, xs, zs, h, r = 0.022, square = false) {
  for (const x of xs) for (const z of zs) square ? box(g, r * 2, h, r * 2, mat, x, h / 2, z, 0.006) : cyl(g, r, r * 0.8, h, mat, x, h / 2, z);
}
/** flat blob outline, extruded: tabletops, hides */
function blob(g, w, d, t, mat, y, wob = [0.06, 3, 1, 0.08, 2, 0]) {
  const s = new THREE.Shape(), n = 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const px = (w / 2) * Math.cos(a) * (1 - wob[0] + wob[0] * Math.sin(wob[1] * a + wob[2]));
    const py = (d / 2) * Math.sin(a) * (1 - wob[3] + wob[3] * Math.cos(wob[4] * a + wob[5]));
    i ? s.lineTo(px, py) : s.moveTo(px, py);
  }
  const bev = Math.min(0.02, t / 3);
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  return put(g, geo, mat, 0, y + bev, 0);
}

// ───────────── builders ─────────────
function tufted(g, w, d, c, sides) {
  const m = M(c.seat, 'velvet'), B = 0.28, P = 0.56;
  const x0 = sides.includes('left') ? -w / 2 + B : -w / 2, z0 = -d / 2 + B;
  const sw = w / 2 - x0, sd = d / 2 - z0, nx = Math.max(1, Math.round(sw / P)), nz = Math.max(1, Math.round(sd / P));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
    box(g, sw / nx - 0.012, 0.42, sd / nz - 0.012, m, x0 + (i + 0.5) * (sw / nx), 0.21, z0 + (j + 0.5) * (sd / nz), 0.1);
  const nb = Math.max(1, Math.round(w / P));
  for (let i = 0; i < nb; i++) box(g, w / nb - 0.012, 0.36, B, m, -w / 2 + (i + 0.5) * (w / nb), 0.52, -d / 2 + B / 2, 0.1);
  if (sides.includes('left')) {
    const nl = Math.max(1, Math.round((d - B) / P));
    for (let j = 0; j < nl; j++) box(g, B, 0.36, (d - B) / nl - 0.012, m, -w / 2 + B / 2, 0.52, z0 + (j + 0.5) * ((d - B) / nl), 0.1);
    box(g, B, 0.42, d, m, -w / 2 + B / 2, 0.21, 0, 0.1);
  }
  box(g, w, 0.42, B, m, 0, 0.21, -d / 2 + B / 2, 0.1);
}

function bed(g, w, c) {
  const fr = M(c.frame, 'wood'), bd = M(c.bedding, 'linen'), cv = M(c.cover, 'linen');
  box(g, w, 0.22, 2.1, fr, 0, 0.19, 0, 0.02);
  legs(g, fr, [-w / 2 + 0.08, w / 2 - 0.08], [-0.95, 0.95], 0.09, 0.03, true);
  box(g, w, 0.9, 0.06, fr, 0, 0.45, -1.02, 0.02);
  box(g, w - 0.06, 0.22, 1.98, bd, 0, 0.41, 0.02, 0.07);
  box(g, w + 0.03, 0.1, 1.3, cv, 0, 0.53, 0.37, 0.045);
  const n = w > 1.2 ? 2 : 1;
  for (let i = 0; i < n; i++) box(g, 0.62, 0.13, 0.4, bd, (i - (n - 1) / 2) * 0.78, 0.59, -0.72, 0.06);
}

function cord(g, len) { cyl(g, 0.004, 0.004, len, M('#2a2a2a', 'metal'), 0, -len / 2, 0); cyl(g, 0.05, 0.05, 0.02, M('#2a2a2a', 'metal'), 0, -0.01, 0); }

function artTexture(c, style, seed) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x = cv.getContext('2d'), r = rng(seed), cols = [c.a, c.b, c.c, tint(c.a, 0.45), shade(c.b, 0.7), tint(c.c, 0.5)];
  const pick = () => cols[Math.floor(r() * cols.length)];
  x.fillStyle = c.ground; x.fillRect(0, 0, 256, 256);
  if (style === 'bands') {
    for (let i = 0, y = 70 + r() * 30; y < 256; i++, y += 28 + r() * 34) {
      x.fillStyle = cols[i % cols.length]; x.beginPath(); x.moveTo(0, y);
      const ph = r() * 6;
      for (let px = 0; px <= 256; px += 16) x.lineTo(px, y + Math.sin(px / 40 + ph) * 9);
      x.lineTo(256, 256); x.lineTo(0, 256); x.fill();
    }
    x.fillStyle = c.c; x.beginPath(); x.arc(70 + r() * 120, 52, 24, 0, 7); x.fill();
  } else if (style === 'circles') {
    for (let i = 0; i < 5; i++) { x.fillStyle = pick(); x.globalAlpha = 0.9; x.beginPath(); x.arc(50 + r() * 156, 50 + r() * 156, 26 + r() * 50, 0, 7); x.fill(); }
  } else if (style === 'leaves') {
    for (let i = 0; i < 6; i++) {
      x.save(); x.translate(50 + r() * 156, 50 + r() * 156); x.rotate(r() * Math.PI);
      x.fillStyle = pick(); x.beginPath(); x.ellipse(0, 0, 16 + r() * 16, 50 + r() * 34, 0, 0, 7); x.fill();
      x.strokeStyle = c.ground; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -70); x.lineTo(0, 70); x.stroke(); x.restore();
    }
  } else if (style === 'blocks') {
    for (let i = 0; i < 7; i++) { x.fillStyle = pick(); const w = 40 + r() * 90, h = 40 + r() * 90; x.beginPath(); x.roundRect(20 + r() * (216 - w), 20 + r() * (216 - h), w, h, 12); x.fill(); }
  } else {  // arches
    for (let i = 0; i < 5; i++) {
      const w = 50 + r() * 70, h = 60 + r() * 110, px = 20 + r() * (216 - w), py = 236 - h - r() * 40;
      x.fillStyle = pick(); x.beginPath(); x.moveTo(px, py + h); x.lineTo(px, py + w / 2); x.arc(px + w / 2, py + w / 2, w / 2, Math.PI, 0); x.lineTo(px + w, py + h); x.fill();
    }
    x.fillStyle = c.c; x.beginPath(); x.arc(60 + r() * 136, 60 + r() * 40, 16, 0, 7); x.fill();
  }
  x.globalAlpha = 1; x.strokeStyle = shade(c.ground, 0.85); x.lineWidth = 10; x.strokeRect(5, 5, 246, 246);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const GREENS = ['#5f7f45', '#6f8f4f', '#4f6f3d', '#7d9a55'];
const BOOKS = ['#b9a58a', '#8d7b68', '#5d6b62', '#cfc4b0', '#7a5a44', '#a3876a', '#e6dccb'];

const BUILD = {
  'sofa-tufted': (g, c) => tufted(g, 2.4, 1.0, c, ['back']),
  'sofa-tufted-corner': (g, c) => tufted(g, 2.0, 2.0, c, ['back', 'left']),
  'sofa-tufted-chaise': (g, c) => tufted(g, 1.0, 1.7, c, ['back']),
  'sofa-plain'(g, c) {
    const s = M(c.seat, 'linen');
    box(g, 2.2, 0.22, 0.95, s, 0, 0.26, 0, 0.05);
    box(g, 2.2, 0.48, 0.2, s, 0, 0.56, -0.375, 0.07);
    for (const x of [-1.01, 1.01]) box(g, 0.18, 0.36, 0.95, s, x, 0.45, 0, 0.06);
    for (const x of [-0.46, 0.46]) box(g, 0.9, 0.15, 0.72, s, x, 0.435, 0.09, 0.06);
    legs(g, M(c.legs, 'wood'), [-1, 1], [-0.38, 0.38], 0.15);
  },
  'sofa-plain-chaise'(g, c) {                      // the long end of an L-shaped sofa; back at the rear, open at the front
    const s = M(c.seat, 'linen');
    box(g, 1.0, 0.22, 1.6, s, 0, 0.26, 0, 0.05);
    box(g, 1.0, 0.48, 0.2, s, 0, 0.56, -0.7, 0.07);
    box(g, 0.9, 0.15, 1.34, s, 0, 0.435, 0.1, 0.06);
    legs(g, M(c.legs, 'wood'), [-0.42, 0.42], [-0.7, 0.7], 0.15);
  },
  armchair(g, c) {
    const s = M(c.seat, 'velvet');
    box(g, 0.85, 0.2, 0.85, s, 0, 0.32, 0, 0.07);
    box(g, 0.85, 0.48, 0.2, s, 0, 0.56, -0.325, 0.08);
    for (const x of [-0.355, 0.355]) box(g, 0.14, 0.3, 0.66, s, x, 0.5, 0.06, 0.06);
    legs(g, M(c.legs, 'wood'), [-0.34, 0.34], [-0.34, 0.34], 0.22);
  },
  'lounge-chair'(g, c) {
    const s = M(c.seat, 'velvet');
    box(g, 0.8, 0.36, 0.78, s, 0, 0.2, 0.06, 0.16);
    box(g, 0.8, 0.52, 0.24, s, 0, 0.49, -0.31, 0.11).rotation.x = -0.18;
  },
  pouf(g, c) { box(g, 0.6, 0.4, 0.6, M(c.seat, 'velvet'), 0, 0.2, 0, 0.17); },
  'chair-upholstered'(g, c) {
    const s = M(c.seat, 'velvet');
    box(g, 0.56, 0.11, 0.52, s, 0, 0.46, 0.02, 0.05);
    box(g, 0.58, 0.36, 0.09, s, 0, 0.62, -0.24, 0.04).rotation.x = -0.1;
    for (const x of [-0.265, 0.265]) box(g, 0.07, 0.24, 0.34, s, x, 0.6, -0.08, 0.03);
    legs(g, M(c.legs, 'wood'), [-0.23, 0.23], [-0.2, 0.22], 0.42);
  },
  'chair-wood'(g, c) {
    const w = M(c.frame, 'wood');
    box(g, 0.45, 0.04, 0.44, w, 0, 0.45, 0.02, 0.015);
    legs(g, w, [-0.19, 0.19], [0.2], 0.44, 0.018);
    legs(g, w, [-0.19, 0.19], [-0.21], 0.82, 0.018);
    box(g, 0.4, 0.13, 0.025, w, 0, 0.73, -0.21, 0.01);
  },
  'stool-bar'(g, c) {
    const w = M(c.frame, 'wood');
    box(g, 0.42, 0.055, 0.36, w, 0, 0.652, 0, 0.025);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const l = cyl(g, 0.017, 0.021, 0.64, w, x * 0.165, 0.32, z * 0.135);
      l.rotation.set(z * 0.07, 0, -x * 0.07);
    }
    box(g, 0.34, 0.02, 0.02, w, 0, 0.24, 0.145, 0.006); box(g, 0.34, 0.02, 0.02, w, 0, 0.24, -0.145, 0.006);
    box(g, 0.02, 0.02, 0.28, w, 0.175, 0.3, 0, 0.006); box(g, 0.02, 0.02, 0.28, w, -0.175, 0.3, 0, 0.006);
  },
  bench(g, c) {
    const w = M(c.frame, 'wood');
    box(g, 1.4, 0.05, 0.4, w, 0, 0.425, 0, 0.015);
    for (const x of [-0.6, 0.6]) box(g, 0.06, 0.4, 0.36, w, x, 0.2, 0, 0.015);
  },
  'table-freeform'(g, c) {
    blob(g, 2.9, 1.32, 0.09, M(c.top, 'paint'), 0.67, [0.05, 3, 1, 0.1, 2, 0.6]);
    for (const x of [-0.72, 0.72]) cyl(g, 0.25, 0.25, 0.67, M(c.base, 'paint'), x, 0.335, 0);
  },
  'table-rect'(g, c) {
    box(g, 2.2, 0.05, 1.0, M(c.top, 'wood'), 0, 0.735, 0, 0.015);
    legs(g, M(c.legs, 'wood'), [-1.02, 1.02], [-0.42, 0.42], 0.71, 0.04, true);
  },
  'table-round'(g, c) {
    cyl(g, 0.65, 0.65, 0.04, M(c.top, 'wood'), 0, 0.74, 0);
    cyl(g, 0.05, 0.07, 0.7, M(c.base, 'metal'), 0, 0.37, 0);
    cyl(g, 0.3, 0.33, 0.03, M(c.base, 'metal'), 0, 0.015, 0);
  },
  'coffee-slab'(g, c) {
    const w = M(c.top, 'wood');
    box(g, 1.6, 0.06, 0.8, w, 0, 0.27, 0, 0.012);
    for (const x of [-0.6, 0.6]) for (const z of [-0.26, 0.26]) box(g, 0.14, 0.24, 0.14, w, x, 0.12, z, 0.012);
  },
  'coffee-round'(g, c) {
    cyl(g, 0.45, 0.45, 0.035, M(c.top, 'wood'), 0, 0.3625, 0);
    for (let i = 0; i < 3; i++) cyl(g, 0.013, 0.013, 0.345, M(c.legs, 'metal'), 0.32 * Math.cos(i * 2.094), 0.1725, 0.32 * Math.sin(i * 2.094));
  },
  'side-table'(g, c) {
    const w = M(c.top, 'wood');
    cyl(g, 0.225, 0.225, 0.03, w, 0, 0.485, 0); cyl(g, 0.022, 0.022, 0.46, w, 0, 0.24, 0); cyl(g, 0.15, 0.17, 0.025, w, 0, 0.0125, 0);
  },
  console(g, c) {
    const w = M(c.frame, 'wood');
    box(g, 1.6, 0.04, 0.4, w, 0, 0.78, 0, 0.012);
    legs(g, w, [-0.72, 0.72], [-0.15, 0.15], 0.76, 0.025, true);
    box(g, 1.44, 0.04, 0.04, w, 0, 0.22, 0, 0.01);
  },
  desk(g, c) {
    box(g, 1.8, 0.07, 0.9, M(c.top, 'paint'), 0, 0.715, 0, 0.03);
    for (const x of [-0.68, 0.68]) box(g, 0.1, 0.68, 0.7, M(c.legs, 'paint'), x, 0.34, 0, 0.04);
  },
  'desk-small'(g, c) {
    box(g, 1.0, 0.04, 0.5, M(c.top, 'paint'), 0, 0.73, 0, 0.012);
    for (const x of [-0.48, 0.48]) box(g, 0.04, 0.71, 0.48, M(c.legs, 'paint'), x, 0.355, 0, 0.01);
    box(g, 0.92, 0.12, 0.02, M(c.legs, 'paint'), 0, 0.64, -0.22, 0.006);
  },
  sideboard(g, c) {
    box(g, 2.4, 0.52, 0.45, M(c.body, 'paint'), 0, 0.34, 0, 0.015);
    box(g, 2.3, 0.08, 0.4, M(shade(c.body, 0.8), 'paint'), 0, 0.04, 0, 0.005);
    for (const x of [-0.6, 0, 0.6]) box(g, 0.006, 0.46, 0.006, M(shade(c.body, 0.7), 'paint'), x, 0.34, 0.226, 0);
  },
  'shelving-open'(g, c) {
    const w = M(c.frame, 'wood');
    legs(g, w, [-0.78, 0.78], [-0.155, 0.155], 1.9, 0.018, true);
    for (const y of [0.12, 0.55, 0.9375, 1.4, 1.86]) box(g, 1.6, 0.025, 0.35, w, 0, y, 0, 0.008);
  },
  bookcase(g, c, it) {
    const w = M(c.body, 'wood'), r = rng(hash(it?.id ?? 1));
    for (const x of [-0.49, 0.49]) box(g, 0.02, 2.0, 0.32, w, x, 1.0, 0, 0.005);
    box(g, 1.0, 2.0, 0.012, M(shade(c.body, 0.85), 'wood'), 0, 1.0, -0.154, 0);
    for (let k = 0; k <= 5; k++) {
      const y = 0.012 + k * 0.395;
      box(g, 0.96, 0.024, 0.31, w, 0, y, 0, 0.005);
      if (k === 5) break;
      for (let x = -0.46; x < 0.38 && r() > 0.08;) {
        const bw = 0.025 + r() * 0.035, bh = 0.2 + r() * 0.13;
        box(g, bw, bh, 0.2, M(BOOKS[Math.floor(r() * BOOKS.length)], 'paint'), x + bw / 2, y + 0.012 + bh / 2, 0.02, 0.004);
        x += bw + 0.004;
      }
    }
  },
  wardrobe(g, c) {
    box(g, 1.2, 2.2, 0.6, M(c.body, 'paint'), 0, 1.1, 0, 0.012);
    box(g, 0.006, 2.1, 0.006, M(shade(c.body, 0.7), 'paint'), 0, 1.1, 0.301, 0);
    for (const x of [-0.05, 0.05]) box(g, 0.012, 0.22, 0.02, M('#2a2a2a', 'metal'), x, 1.1, 0.31, 0.004);
  },
  'wall-shelf'(g, c) {
    const w = M(c.shelf, 'wood');
    box(g, 1.6, 0.05, 0.25, w, 0, 0.025, 0.125, 0.012);
    for (const x of [-0.6, 0.6]) box(g, 0.04, 0.1, 0.18, w, x, -0.05, 0.09, 0.01);
  },
  'bed-double': (g, c) => bed(g, 1.8, c),
  'bed-single': (g, c) => bed(g, 0.9, c),
  bedside(g, c) {
    const w = M(c.body, 'wood');
    box(g, 0.45, 0.38, 0.4, w, 0, 0.31, 0, 0.015);
    legs(g, w, [-0.18, 0.18], [-0.16, 0.16], 0.13, 0.015);
    box(g, 0.4, 0.006, 0.006, M(shade(c.body, 0.7), 'wood'), 0, 0.31, 0.201, 0);
  },
  bathtub(g, c) {
    box(g, 1.7, 0.6, 0.8, M(c.body, 'ceramic'), 0, 0.3, 0, 0.27);
    box(g, 1.46, 0.06, 0.56, M(shade(c.body, 0.82), 'ceramic'), 0, 0.575, 0, 0.028);
    cyl(g, 0.018, 0.018, 0.9, M('#2a2a2a', 'metal'), 0.88, 0.45, 0);
    box(g, 0.2, 0.025, 0.025, M('#2a2a2a', 'metal'), 0.79, 0.88, 0, 0.008);
  },
  'pendant-lantern'(g, c, it) {
    const L = it?.drop ?? 0.5, r = 0.4, cy = -(L + r * 0.92);
    cord(g, L);
    sph(g, r, M(c.shade, 'glow'), 0, cy, 0, 1, 0.92, 1);
    for (let k = -3; k <= 3; k++) {
      const lat = (k / 4) * (Math.PI / 2), ring = put(g, new THREE.TorusGeometry(r * Math.cos(lat) + 0.003, 0.0045, 6, 40), M(shade(c.shade, 0.8), 'paint'), 0, cy + r * 0.92 * Math.sin(lat), 0);
      ring.rotation.x = Math.PI / 2;
    }
    g.userData.light = { y: cy, color: 0xffd9a0 };
  },
  'pendant-rattan'(g, c, it) {
    const L = it?.drop ?? 0.4;
    cord(g, L);
    const dome = put(g, new THREE.SphereGeometry(0.35, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(c.shade, 'open'), 0, -(L + 0.45), 0);
    dome.scale.y = 1.25;
    sph(g, 0.06, M('#fff1cf', 'glow'), 0, -(L + 0.32), 0);
    g.userData.light = { y: -(L + 0.4), color: 0xffd9a0 };
  },
  'pendant-cluster'(g, c, it) {
    const L = it?.drop ?? 0.2;
    cyl(g, 0.09, 0.09, 0.02, M('#2a2a2a', 'metal'), 0, -0.01, 0);
    for (const [x, z, d] of [[-0.19, 0.08, 0.25], [0.19, 0.16, 0.45], [0.02, -0.19, 0.1]]) {
      cyl(g, 0.004, 0.004, L + d, M('#2a2a2a', 'metal'), x, -(L + d) / 2, z);
      sph(g, 0.15, M(c.shade, 'glow'), x, -(L + d + 0.13), z, 1, 0.9, 1);
    }
    g.userData.light = { y: -(L + 0.5), color: 0xffd9a0 };
  },
  'lamp-floor'(g, c) {
    const s = M(c.stand, 'metal');
    cyl(g, 0.14, 0.15, 0.02, s, 0, 0.01, 0); cyl(g, 0.012, 0.012, 1.2, s, 0, 0.62, 0);
    cyl(g, 0.09, 0.22, 0.28, M(c.shade, 'glow'), 0, 1.36, 0, true).material = M(c.shade, 'glow');
    g.userData.light = { y: 1.3, color: 0xffc98a };
  },
  'lamp-table'(g, c) {
    sph(g, 0.09, M(c.base, 'ceramic'), 0, 0.11, 0, 1, 1.2, 1);
    cyl(g, 0.01, 0.01, 0.12, M('#2a2a2a', 'metal'), 0, 0.26, 0);
    cyl(g, 0.08, 0.15, 0.2, M(c.shade, 'glow'), 0, 0.4, 0);
  },
  sconce(g, c) {
    const m = M(c.body, 'metal');
    box(g, 0.08, 0.2, 0.02, m, 0, 0.15, 0.01, 0.006);
    box(g, 0.02, 0.02, 0.08, m, 0, 0.15, 0.05, 0.004);
    sph(g, 0.06, M('#fff1cf', 'glow'), 0, 0.2, 0.09);
  },
  'rug-rect'(g, c) { box(g, 3.0, 0.012, 2.0, M(c.border, 'linen'), 0, 0.006, 0, 0); box(g, 2.7, 0.02, 1.7, M(c.field, 'linen'), 0, 0.01, 0, 0); },
  'rug-round'(g, c) { cyl(g, 1.0, 1.0, 0.012, M(c.border, 'linen'), 0, 0.006, 0); cyl(g, 0.88, 0.88, 0.02, M(c.field, 'linen'), 0, 0.01, 0); },
  'rug-hide'(g, c) { blob(g, 1.6, 1.1, 0.035, M(c.pile, 'velvet'), 0, [0.1, 5, 0.4, 0.12, 4, 1.3]); },
  cushion(g, c) { box(g, 0.45, 0.15, 0.45, M(c.cover, 'linen'), 0, 0.075, 0, 0.07); },
  throw(g, c) { box(g, 0.9, 0.05, 0.6, M(c.cover, 'linen'), 0, 0.03, 0, 0.022); },
  basket(g, c) {
    const w = M(c.weave, 'open');
    cyl(g, 0.25, 0.2, 0.4, w, 0, 0.2, 0, true); cyl(g, 0.2, 0.2, 0.01, w, 0, 0.006, 0);
    for (const x of [-0.24, 0.24]) put(g, new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI), w, x, 0.39, 0).rotation.y = Math.PI / 2;
  },
  vase(g, c) { lathe(g, [[0, 0], [0.07, 0], [0.122, 0.13], [0.1, 0.26], [0.05, 0.33], [0.062, 0.4]], M(c.body, 'ceramic')).material = M(c.body, 'open'); },
  'vase-branch'(g, c, it) {
    lathe(g, [[0, 0], [0.09, 0], [0.17, 0.16], [0.14, 0.33], [0.05, 0.42], [0.06, 0.47]], M(c.body, 'open'));
    const r = rng(hash(it?.id ?? 3)), tw = M('#5a4636', 'wood'), berry = M(c.branch, 'paint');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 2 * Math.PI + r(), reach = 0.25 + r() * 0.18, top = 0.95 + r() * 0.35;
      const from = new THREE.Vector3(0, 0.4, 0), to = new THREE.Vector3(Math.cos(a) * reach, top, Math.sin(a) * reach);
      const b = cyl(g, 0.005, 0.008, from.distanceTo(to), tw);
      b.position.copy(from).lerp(to, 0.5); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      for (let k = 0; k < 7; k++) { const p = from.clone().lerp(to, 0.5 + r() * 0.5); sph(g, 0.022, berry, p.x + (r() - 0.5) * 0.12, p.y + (r() - 0.5) * 0.1, p.z + (r() - 0.5) * 0.12); }
    }
  },
  'plant-small'(g, c) {
    cyl(g, 0.09, 0.07, 0.14, M(c.pot, 'ceramic'), 0, 0.07, 0);
    for (let i = 0; i < 6; i++) sph(g, 0.085, M(GREENS[i % 4], 'leaf'), 0.07 * Math.cos(i * 1.05), 0.25 + (i % 3) * 0.045, 0.07 * Math.sin(i * 1.05));
  },
  'plant-tall'(g, c, it) {
    cyl(g, 0.2, 0.16, 0.4, M(c.pot, 'ceramic'), 0, 0.2, 0);
    cyl(g, 0.018, 0.026, 1.1, M('#5a4636', 'wood'), 0, 0.9, 0);
    const r = rng(hash(it?.id ?? 5));
    for (let i = 0; i < 16; i++) {
      const a = r() * 6.28, rad = 0.05 + r() * 0.2, l = sph(g, 0.15, M(GREENS[i % 4], 'leaf'), Math.cos(a) * rad, 1.0 + r() * 0.78, Math.sin(a) * rad, 1, 0.4, 0.55);
      l.rotation.set(r() - 0.5, a, r() - 0.5);
    }
  },
  bowl(g, c) { lathe(g, [[0, 0.012], [0.08, 0.012], [0.165, 0.1], [0.175, 0.12], [0.16, 0.11], [0.075, 0.03], [0, 0.03]], M(c.body, 'ceramic')); },
  candles(g, c) {
    box(g, 0.25, 0.03, 0.1, M(c.body, 'metal'), 0, 0.015, 0, 0.008);
    for (const [x, h] of [[-0.085, 0.3], [0, 0.26], [0.085, 0.32]]) cyl(g, 0.012, 0.012, h, M('#efe6d2', 'paint'), x, 0.03 + h / 2, 0);
  },
  art(g, c, it) {
    const { w, h } = sizeOf(it ?? { type: 'art' });
    box(g, w, h, 0.035, M(c.frame, 'wood'), 0, h / 2, 0.0175, 0.006);
    let tex;
    if (it?.image) { tex = new THREE.TextureLoader().load(it.image); tex.colorSpace = THREE.SRGBColorSpace; }
    else { const a = ARTWORKS.find(q => q.id === it?.art) ?? ARTWORKS[Math.abs(hash(it?.id ?? 0)) % ARTWORKS.length]; tex = artTexture(c, a.style, a.seed); }
    put(g, new THREE.PlaneGeometry(w - 0.06, h - 0.06), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), 0, h / 2, 0.036).userData.own = true;
  },
  mirror(g, c) {
    box(g, 0.8, 1.2, 0.035, M(c.frame, 'wood'), 0, 0.6, 0.0175, 0.008);
    const m = new THREE.MeshStandardMaterial({ color: 0xcfdde2, roughness: 0.15, metalness: 0.2, emissive: 0x6f8088, emissiveIntensity: 0.25 });
    put(g, new THREE.PlaneGeometry(0.72, 1.12), m, 0, 0.6, 0.036).userData.own = true;
  },
  tv(g, c) {
    box(g, 1.2, 0.7, 0.04, M(c.body, 'metal'), 0, 0.35, 0.02, 0.008);
    put(g, new THREE.PlaneGeometry(1.16, 0.66), M('#0c0e10', 'ceramic'), 0, 0.35, 0.041);
  },
  curtain(g, c) {
    const n = Math.round(1.6 / 0.1), m = M(c.cloth, 'linen');
    for (let i = 0; i < n; i++) cyl(g, 0.052, 0.052, 2.4, m, -0.8 + (i + 0.5) * (1.6 / n), 1.2, 0.06);
  },
  'blind-roman'(g, c) {
    const m = M(c.cloth, 'linen');
    box(g, 1.6, 0.6, 0.02, m, 0, 0.3, 0.02, 0.005);
    for (const y of [0.04, 0.16, 0.28]) box(g, 1.6, 0.05, 0.05, m, 0, y, 0.035, 0.02);
  },
};

export const CATALOG = Object.fromEntries(Object.entries(CATALOG_META).map(([type, meta]) => [type, {
  ...meta,
  /** colours: { slot: hex }; item is optional (thumbnails) */
  build(colors, item) {
    const g = new THREE.Group();
    BUILD[type](g, colors, item);
    const flat = meta.h < 0.1;
    g.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = !flat && o.material.userData.kind !== 'glow';
      o.receiveShadow = o.material.userData.kind !== 'glow';
    });
    return g;
  },
}]));

/** free a piece's geometry (materials are shared, except textures the piece owns) */
export function disposePiece(g) {
  g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } } });
}
