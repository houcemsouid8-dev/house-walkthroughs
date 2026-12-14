// three.js meshes for the fixed house: walls, floors, ceilings, openings, stairs, fixtures.
import * as THREE from 'three';
import { STOREYS, KINDS } from './house.js';
import { details } from './house-details.js';

/** plan (x, y) + height -> three.js position */
export const V = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

const slabT = (s) => (s ? STOREYS[s].z - STOREYS[s - 1].z - STOREYS[s - 1].h : 0.2);
const FIXED = { glass: 0xbfe0ee, dark: 0x1b1b1b, paving: 0x8d8a86, travertine: 0xd9c7a8, sky: 0xffffff, cap: 0x4a4640, oven: 0x151515 };

export function buildShell(finish) {
  const group = new THREE.Group();
  const planes = STOREYS.map(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6));
  const mats = new Map();     // 'key:storey' -> material (storey '' = never clipped)

  function mat(key, storey = '') {
    const id = `${key}:${storey}`;
    if (mats.has(id)) return mats.get(id);
    const fixed = key in FIXED;
    const m = new THREE.MeshStandardMaterial({
      color: fixed ? FIXED[key] : finish(key), roughness: key === 'worktop' ? 0.35 : 0.88,
      metalness: key === 'metal' ? 0.5 : 0,
    });
    if (key === 'glass') Object.assign(m, { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.1 });
    if (key === 'sky') { m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 1.2; }
    if (storey !== '') { m.clippingPlanes = [planes[storey]]; m.clipShadows = true; }
    m.userData.key = fixed ? null : key;
    mats.set(id, m);
    return m;
  }

  function box(parent, r, z0, z1, material, shadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, z1 - z0, r.y1 - r.y0), material);
    mesh.position.copy(V((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (z0 + z1) / 2));
    mesh.castShadow = shadow && material.userData.key !== undefined && !material.transparent;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const storeys = STOREYS.map((S, s) => {
    const g = new THREE.Group(), ceil = new THREE.Group(), caps = new THREE.Group();
    g.add(ceil, caps);
    group.add(g);
    const floorKey = s === 0 ? 'floor0' : 'floor1';
    const z = S.z, H = S.h;
    const capMat = mat('cap');

    // floors
    S.slabs.forEach((r) => box(g, r, z - slabT(s), z, mat(r.outdoor ? 'paving' : floorKey)));
    S.low.forEach(r => box(g, r, z, z + 0.004, mat('cap'), false).material = lowMat);

    // walls (+ caps shown when the storey is cut open)
    const wallBox = (r, z0, z1) => {
      box(g, r, z + z0, z + z1, mat('wall', s));
      if (z0 === 0 && z1 > 1.25) {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.y1 - r.y0), capMat);
        c.rotation.x = -Math.PI / 2;
        c.position.copy(V((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, 0));
        caps.add(c);
      }
    };
    for (const w of S.walls) {
      if (w.zigzag) { zigzagWall(w, S.flights[0]); continue; }
      wallBox(w, 0, w.h ?? H);
    }

    // the stair's side wall steps up with the treads, capped in oak
    function zigzagWall(w, f) {
      const dy = (f.y1 - f.y0) / f.steps, dz = (f.zHigh - f.zLow) / f.steps;
      for (let k = 0; k < f.steps; k++) {
        const y0 = Math.max(w.y0, f.y0 + k * dy), y1 = Math.min(w.y1, f.y0 + (k + 1) * dy);
        if (y1 <= y0) continue;
        const top = Math.min(H, (k + 1) * dz + 0.14);
        const r = { x0: w.x0, x1: w.x1, y0, y1 };
        wallBox(r, 0, top);
        if (top < H) {
          box(g, { x0: w.x0 - 0.012, x1: w.x1 + 0.012, y0, y1 }, z + top, z + top + 0.035, mat('stair', s));
          box(g, { x0: w.x0 - 0.012, x1: w.x1 + 0.012, y0: y0 - 0.02, y1: y0 + 0.02 }, z + top - dz, z + top + 0.035, mat('stair', s));
        }
      }
      if (w.y1 > f.y1) wallBox({ ...w, y0: f.y1 }, 0, H);
    }

    // openings
    for (const o of S.openings) {
      const k = KINDS[o.kind], top = Math.min(k.top, H - 0.15);
      if (k.bottom) box(g, o, z, z + k.bottom, mat('wall', s));
      box(g, o, z + top, z + H, mat('wall', s));
      const alongX = (o.x1 - o.x0) > (o.y1 - o.y0);
      const thin = (t) => alongX
        ? { x0: o.x0, x1: o.x1, y0: (o.y0 + o.y1) / 2 - t / 2, y1: (o.y0 + o.y1) / 2 + t / 2 }
        : { y0: o.y0, y1: o.y1, x0: (o.x0 + o.x1) / 2 - t / 2, x1: (o.x0 + o.x1) / 2 + t / 2 };
      if (k.glazed) {
        box(g, thin(0.02), z + k.bottom, z + top, mat('glass', s), false);
        // frame: head, foot and a mullion every ~1.2 m
        const fr = mat(o.kind === 'gdoor' ? 'stair' : 'trim', s);
        box(g, thin(0.06), z + top - 0.05, z + top, fr);
        box(g, thin(0.06), z + k.bottom, z + k.bottom + 0.05, fr);
        const len = alongX ? o.x1 - o.x0 : o.y1 - o.y0, n = Math.max(1, Math.round(len / 1.2));
        for (let i = 0; i <= n; i++) {
          const c = (alongX ? o.x0 : o.y0) + (len * i) / n, t = thin(0.06);
          const r = alongX ? { ...t, x0: c - 0.025, x1: c + 0.025 } : { ...t, y0: c - 0.025, y1: c + 0.025 };
          box(g, r, z + k.bottom, z + top, fr);
        }
      } else if (o.closed) {
        box(g, thin(0.06), z, z + top, mat('dark', s));
      }
    }

    // stairs: tread + riser per step, in the stair finish
    for (const f of S.flights) {
      const dy = (f.y1 - f.y0) / f.steps, dz = (f.zHigh - f.zLow) / f.steps;
      for (let k = 0; k < f.steps; k++) {
        const top = f.zLow + (k + 1) * dz;
        box(g, { x0: f.x0, x1: f.x1, y0: f.y0 + k * dy, y1: f.y0 + (k + 1) * dy + 0.02 }, top - 0.045, top, mat('stair'));
        box(g, { x0: f.x0, x1: f.x1, y0: f.y0 + k * dy, y1: f.y0 + k * dy + 0.03 }, top - dz, top, mat('stair'));
      }
    }

    // fixtures
    for (const f of S.fixtures) box(g, f, z + f.z0, z + f.z1, mat(f.slot, f.slot === 'glass' ? s : ''));

    // ceiling: slabs' footprint at z+H, minus skylights and the hole above the up-flight
    const holes = [...S.skylights, ...S.flights];
    const ceilMat = mat('trim');
    for (const r of S.slabs.filter(q => !q.outdoor)) {
      const shape = new THREE.Shape([[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(p => new THREE.Vector2(...p)));
      for (const h of holes) {
        const e = 0.002, c = { x0: Math.max(h.x0, r.x0 + e), y0: Math.max(h.y0, r.y0 + e), x1: Math.min(h.x1, r.x1 - e), y1: Math.min(h.y1, r.y1 - e) };
        if (c.x1 > c.x0 && c.y1 > c.y0)
          shape.holes.push(new THREE.Path([[c.x0, c.y0], [c.x0, c.y1], [c.x1, c.y1], [c.x1, c.y0]].map(p => new THREE.Vector2(...p))));
      }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), ceilSide);
      m.rotation.x = -Math.PI / 2;
      m.position.y = z + H - 0.006;
      m.castShadow = true;
      ceil.add(m);
    }
    for (const r of S.slabs.filter(q => q.roof)) box(ceil, r, z + r.roof, z + r.roof + 0.05, ceilMat);   // roofed outdoor floor
    // skylight shafts with a bright top
    for (const k of S.skylights) {
      const t = 0.05, up = 0.55;
      box(ceil, { ...k, x1: k.x0, x0: k.x0 - t }, z + H, z + H + up, ceilMat);
      box(ceil, { ...k, x0: k.x1, x1: k.x1 + t }, z + H, z + H + up, ceilMat);
      box(ceil, { ...k, y1: k.y0, y0: k.y0 - t }, z + H, z + H + up, ceilMat);
      box(ceil, { ...k, y0: k.y1, y1: k.y1 + t }, z + H, z + H + up, ceilMat);
      box(ceil, k, z + H + up, z + H + up + 0.02, mat('glass'), false);
    }
    return { g, ceil, caps, z, H };
  });

  details({ g: storeys[0].g, groups: storeys.map(S => S.g), box, mat });

  function setFinish(f) {
    finish = f;
    for (const m of mats.values()) if (m.userData.key) m.color.set(finish(m.userData.key));
    lowMat.color.set(finish('floor1')).multiplyScalar(0.6);
    ceilSide.color.set(finish('trim'));
  }

  /** wallCut: metres above the storey base where its walls are cut open (null = whole house, uncut) */
  function setView({ storey, ceilings, wallCut }) {
    storeys.forEach((S, s) => {
      S.g.visible = wallCut == null || s <= storey;
      S.ceil.visible = ceilings;
      const cut = wallCut != null && s === storey;
      planes[s].constant = cut ? S.z + wallCut : 1e6;
      S.caps.visible = cut;
      S.caps.position.y = S.z + (wallCut ?? 0) + 0.002;
    });
  }

  return { group, setFinish, setView };
}

// shared, created before buildShell runs its loops
const lowMat = new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 1 });
const ceilSide = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 1, side: THREE.DoubleSide });
