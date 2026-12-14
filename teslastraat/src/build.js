// Floor plan view and editing: orbit / 2D camera, select, drag, rotate, wall snap, resting on surfaces.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { STOREYS, ROOMS, HOUSE, roomAt } from './house.js';
import { V } from './shell.js';
import { CATALOG } from './catalog.js';
import { sizeOf } from './catalog-meta.js';
import * as D from './design.js';
import { isTyping } from './ui.js';

const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
const SNAP = 0.05, snap = (v) => Math.round(v / SNAP) * SNAP;

/** wall faces of a storey that look into a room: { ax, ay, bx, by, nx, ny, len } */
const faceCache = [];
export function wallFaces(storey) {
  if (faceCache[storey]) return faceCache[storey];
  const S = STOREYS[storey], solid = [...S.walls, ...S.openings, ...S.fixtures.filter(f => f.z1 > 1.2)];
  const faces = [];
  for (const w of S.walls) {
    if (w.h || w.zigzag) continue;
    for (const f of [
      { ax: w.x1, ay: w.y0, bx: w.x1, by: w.y1, nx: 1, ny: 0 }, { ax: w.x0, ay: w.y0, bx: w.x0, by: w.y1, nx: -1, ny: 0 },
      { ax: w.x0, ay: w.y1, bx: w.x1, by: w.y1, nx: 0, ny: 1 }, { ax: w.x0, ay: w.y0, bx: w.x1, by: w.y0, nx: 0, ny: -1 },
    ]) {
      f.len = Math.hypot(f.bx - f.ax, f.by - f.ay);
      const mx = (f.ax + f.bx) / 2 + f.nx * 0.15, my = (f.ay + f.by) / 2 + f.ny * 0.15;
      if (f.len >= 0.4 && S.slabs.some(r => inRect(r, mx, my)) && !solid.some(r => inRect(r, mx, my))) faces.push(f);
    }
  }
  return (faceCache[storey] = faces);
}
const rotOf = (f) => Math.round((Math.atan2(f.nx, -f.ny) * 180) / Math.PI);
function onFace(f, x, y, w) {
  const ux = (f.bx - f.ax) / f.len, uy = (f.by - f.ay) / f.len;
  let t = (x - f.ax) * ux + (y - f.ay) * uy;
  t = f.len > w ? Math.max(w / 2, Math.min(t, f.len - w / 2)) : f.len / 2;
  return { x: f.ax + ux * t, y: f.ay + uy * t, rot: rotOf(f) };
}
/** where a wall piece of width w lands when dropped near (x, y) */
export function nearestWall(storey, x, y, w) {
  let best = null;
  for (const f of wallFaces(storey)) {
    const p = onFace(f, x, y, Math.min(w, f.len));
    const side = (x - p.x) * f.nx + (y - p.y) * f.ny, d = Math.hypot(x - p.x, y - p.y);
    if (side > -0.3 && d < 1.5 && (!best || d < best.d)) best = { ...p, d };
  }
  return best;
}

const WALL_Z = { art: (h) => 1.5 - h / 2, mirror: () => 0.75, tv: () => 1.0, sconce: () => 1.5, 'wall-shelf': () => 1.45, curtain: () => 0, 'blind-roman': (h, H) => H - 0.2 - h };

export function createBuild(app, sceneApi, api) {
  const canvas = sceneApi.canvas;
  const persp = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const ortho = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 300);
  const orbit = new OrbitControls(persp, canvas), pan = new OrbitControls(ortho, canvas);
  Object.assign(orbit, { maxPolarAngle: 1.35, minDistance: 3, maxDistance: 45, enabled: false });
  Object.assign(pan, { enableRotate: false, minZoom: 0.4, maxZoom: 6, enabled: false, screenSpacePanning: true });
  pan.mouseButtons.LEFT = THREE.MOUSE.PAN;
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const box = new THREE.BoxHelper(new THREE.Object3D(), 0xb5532f);
  box.visible = false; box.material.depthTest = false; box.renderOrder = 9;
  sceneApi.scene.add(box);
  let drag = null, downAt = null;

  const cam = () => (app.flat2d ? ortho : persp);
  const active = () => app.view === 'plan';
  const editing = () => active() && app.redesign && !app.presenting;
  const itemOf = (id) => app.design.items.find(i => i.id === id);

  function centre() {
    const r = ROOMS.find(q => q.id === app.room && q.storey === app.storey) ?? ROOMS.find(q => q.storey === app.storey);
    const xs = r.rects.flatMap(q => [q.x0, q.x1]), ys = r.rects.flatMap(q => [q.y0, q.y1]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, z: STOREYS[app.storey].z };
  }
  function recentre(wide) {
    const c = wide ? { ...HOUSE.centre, z: STOREYS[app.storey].z } : centre(), t = V(c.x, c.y, c.z);
    const d = wide ? HOUSE.centre.dist : 13;
    orbit.target.copy(t); persp.position.set(t.x + d * 0.25, t.y + d * 0.75, t.z + d * 0.62);
    pan.target.copy(t); ortho.position.set(t.x, t.y + 60, t.z + 0.001); ortho.zoom = wide ? 15 / HOUSE.centre.dist : 1.1; ortho.updateProjectionMatrix();
    orbit.update(); pan.update();
  }
  function apply() {
    orbit.enabled = active() && !app.flat2d; pan.enabled = active() && app.flat2d;
    if (active()) sceneApi.setCamera(cam());
  }
  recentre(true);
  let wasPlan = false;
  app.on('view', () => { if (active() && !wasPlan) recentre(true); wasPlan = active(); apply(); });   // keep the owner's zoom and pan
  app.on('storey', () => { if (active()) { const dy = STOREYS[app.storey].z - orbit.target.y; for (const o of [orbit.target, persp.position, pan.target]) o.y += dy; } });

  // ── picking ──
  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, cam());
  }
  const owner = (o) => { while (o && !o.userData.itemId) o = o.parent; return o; };
  function pick(excludeId) {
    for (const h of ray.intersectObjects(sceneApi.pieceRoot.children, true)) {
      const g = owner(h.object);
      if (!g || !g.visible || g.userData.storey !== app.storey) continue;       // never grab through the floor
      if (excludeId != null && (g.userData.itemId === excludeId || itemOf(g.userData.itemId)?.parent === excludeId)) continue;
      return { id: g.userData.itemId, point: h.point };
    }
    return null;
  }
  function floorHit(height) {
    const p = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), p) ? { x: p.x, y: -p.z } : null;
  }

  /** where the pointer lands for a small piece: on a fixed worktop if one is under it, else on the floor */
  function topHit(S) {
    for (const fx of [...S.fixtures].filter(q => q.z1 <= 1.3).sort((p, q) => q.z1 - p.z1)) {
      const p = floorHit(S.z + fx.z1);
      if (p && inRect(fx, p.x, p.y)) return p;
    }
    return floorHit(S.z);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!editing() || e.button !== 0) return;
    aim(e);
    downAt = { x: e.clientX, y: e.clientY };
    const hit = pick();
    if (!hit) return;
    api.select(hit.id);
    const it = itemOf(hit.id), p = D.pose(app.design, it, CATALOG), f = floorHit(STOREYS[p.storey].z);
    drag = { id: hit.id, moved: false, dx: f ? p.x - f.x : 0, dy: f ? p.y - f.y : 0 };
    orbit.enabled = pan.enabled = false;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    e.stopImmediatePropagation();
  }, true);

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 4) return;
    drag.moved = true;
    aim(e);
    const it = itemOf(drag.id), def = CATALOG[it.type], S = STOREYS[app.storey];
    if (def.place === 'surface') {
      const on = pick(drag.id), hostDef = on && CATALOG[itemOf(on.id).type];
      const where = on && hostDef.surfaceH != null ? { x: on.point.x, y: -on.point.z } : topHit(S);
      if (!where) return;
      D.host(app.design, it.id, null, CATALOG);
      Object.assign(it, { x: where.x, y: where.y, storey: app.storey });
      if (on && hostDef.surfaceH != null) D.host(app.design, it.id, on.id, CATALOG);
      else { D.clampToFloor(it, def, S.slabs); D.settle(it, S.fixtures); }
    } else {
      const f = floorHit(S.z);
      if (!f) return;
      if (def.place === 'wall') {
        const w = nearestWall(app.storey, f.x, f.y, sizeOf(it).w);
        if (w) Object.assign(it, { x: w.x, y: w.y, rot: w.rot, storey: app.storey });
      } else {
        Object.assign(it, { x: snap(f.x + drag.dx), y: snap(f.y + drag.dy), storey: app.storey });
        D.clampToFloor(it, def, S.slabs);
      }
    }
    api.live();
  });

  addEventListener('pointerup', (e) => {
    if (drag) {
      if (drag.moved) api.commit();
      drag = null;
      apply();
    } else if (editing() && downAt && e.target === canvas && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 4) api.select(null);
    downAt = null;
  });

  // ── keys ──
  addEventListener('keydown', (e) => {
    if (isTyping(e) || app.presenting) return;
    const mod = e.metaKey || e.ctrlKey;
    if (e.code === 'KeyB' && !mod) return e.repeat ? undefined : api.toggleRedesign();
    if (!app.redesign) return;
    if (mod && e.code === 'KeyZ') { e.preventDefault(); return e.shiftKey ? api.redo() : api.undo(); }
    const it = itemOf(app.selectedId);
    if (!it) return;
    if (e.code === 'Escape') api.select(null);
    else if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); removeSelected(); }
    else if (mod && e.code === 'KeyD') { e.preventDefault(); duplicateSelected(); }
    else if (e.code === 'KeyR' && !mod) rotateSelected(e.shiftKey ? -15 : 15);
  });

  function removeSelected() { const id = app.selectedId; api.select(null); api.edit(d => D.remove(d, id)); }
  function duplicateSelected() {
    let c;
    api.edit(d => {
      c = D.duplicate(d, app.selectedId, CATALOG);
      if (CATALOG[c.type].place !== 'wall' || c.parent) return;
      // slide the copy along its wall, to whichever side has room
      const a = (c.rot * Math.PI) / 180, n = { x: Math.sin(a), y: -Math.cos(a) }, w = sizeOf(c).w;
      for (const dir of [1, -1]) {
        const k = dir * (w + 0.15), spot = nearestWall(c.storey, c.x - n.y * k + n.x * 0.1, c.y + n.x * k + n.y * 0.1, w);
        if (spot && spot.rot === ((c.rot % 360) + 360) % 360 % 360 || spot && Math.abs(((spot.rot - c.rot) % 360 + 360) % 360) < 1e-6) {
          if (Math.hypot(spot.x - c.x, spot.y - c.y) > w * 0.9) { c.x = spot.x; c.y = spot.y; break; }
        }
      }
    });
    api.select(c.id);
  }
  function rotateSelected(deg) {
    const it = itemOf(app.selectedId);
    if (it && CATALOG[it.type].place !== 'wall') api.edit(() => { it.rot = (((it.rot + deg) % 360) + 360) % 360; });
  }

  /** add a piece to the current room in a sensible spot, and select it */
  function addPiece(type, extra = {}) {
    const def = CATALOG[type], room = ROOMS.find(r => r.id === app.room) ?? ROOMS[0], S = STOREYS[room.storey];
    const item = { type, storey: room.storey, x: room.spot.x, y: room.spot.y, rot: 0, ...extra };
    const size = sizeOf(item);
    if (def.place === 'wall') {
      const mine = app.design.items.filter(i => !i.parent && i.storey === room.storey && CATALOG[i.type].place === 'wall');
      const faces = wallFaces(room.storey)
        .filter(f => roomAt(room.storey, (f.ax + f.bx) / 2 + f.nx * 0.2, (f.ay + f.by) / 2 + f.ny * 0.2)?.id === room.id && f.len >= size.w)
        .sort((a, b) => b.len - a.len);
      let spot = null;
      search: for (const f of faces) for (const t of [0.5, 0.25, 0.75, 0.12, 0.88]) {
        const p = onFace(f, f.ax + (f.bx - f.ax) * t, f.ay + (f.by - f.ay) * t, size.w);
        if (!mine.some(o => Math.hypot(o.x - p.x, o.y - p.y) < (size.w + sizeOf(o).w) / 2 + 0.12)) { spot = p; break search; }
      }
      spot ??= faces[0] ? onFace(faces[0], faces[0].ax, faces[0].ay, size.w) : nearestWall(room.storey, item.x, item.y, size.w);
      if (spot) Object.assign(item, { x: spot.x, y: spot.y, rot: spot.rot });
      item.z = Math.max(0, WALL_Z[type](size.h, S.h));
    } else if (def.place === 'surface' && CATALOG[itemOf(app.selectedId)?.type]?.surfaceH != null) {
      // something that can carry it is selected: put it on that
      const hostIt = itemOf(app.selectedId), n = app.design.items.filter(i => i.parent === hostIt.id).length;
      Object.assign(item, { parent: hostIt.id, x: Math.min(0.3, CATALOG[hostIt.type].w / 4) * ((n % 3) - 1), y: 0, storey: hostIt.storey });
    } else if (def.place === 'surface' || (def.place === 'floor' && def.blocks)) {
      const others = app.design.items.filter(i => !i.parent && i.storey === room.storey && CATALOG[i.type].blocks);
      const rad = (d) => Math.max(d.w, d.d) / 2;
      search: for (let r = 0; r <= 3; r += 0.4) for (let k = 0; k < (r ? 10 : 1); k++) {
        const x = snap(room.spot.x + r * Math.cos(k * 0.628)), y = snap(room.spot.y + r * Math.sin(k * 0.628));
        if (roomAt(room.storey, x, y)?.id !== room.id) continue;
        if (others.some(o => Math.hypot(o.x - x, o.y - y) < (rad(def) + rad(CATALOG[o.type])) * 0.8)) continue;
        item.x = x; item.y = y; break search;
      }
    }
    let made;
    api.edit(d => { made = D.add(d, item); });
    api.select(made.id);
    return made;
  }

  function update() {
    if (active()) (app.flat2d ? pan : orbit).update();
    const g = editing() || (app.redesign && !app.presenting) ? sceneApi.pieceOf(app.selectedId) : null;
    box.visible = !!g && g.visible;
    if (box.visible) { box.setFromObject(g); }
  }

  return {
    update, addPiece, recentre, removeSelected, duplicateSelected, rotateSelected, apply,
    zoom(f) {
      if (app.flat2d) { ortho.zoom = Math.max(0.4, Math.min(6, ortho.zoom * f)); ortho.updateProjectionMatrix(); }
      else persp.position.sub(orbit.target).multiplyScalar(1 / f).add(orbit.target);
    },
  };
}
