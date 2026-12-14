// The character, keyboard movement, and the third/first person cameras.
import * as THREE from 'three';
import { step, heightOf, freeSpot } from './collide.js';
import { START, ROOMS, HOUSE, roomAt } from './house.js';
import { V } from './shell.js';
import { isTyping } from './ui.js';

const SPEED = 1.6, RUN = 3.2, EYE = 1.65;

function buildAvatar() {
  const g = new THREE.Group();
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const skin = m(0xd9a57e), shirt = m(0xc4623a), legsM = m(0x2f3e55), hair = m(0x4a2f22), shoe = m(0xf2efe8);
  const part = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; return o; };
  const limb = (len, r, mat, foot) => {
    const pivot = new THREE.Group();
    pivot.add(part(new THREE.CapsuleGeometry(r, len - 2 * r, 4, 10), mat, 0, -len / 2, 0));
    if (foot) pivot.add(part(new THREE.CapsuleGeometry(r * 1.05, 0.1, 4, 8).rotateX(Math.PI / 2), foot, 0, -len + 0.03, 0.05));
    return pivot;
  };
  g.add(part(new THREE.CapsuleGeometry(0.17, 0.34, 6, 14), shirt, 0, 1.13, 0));           // torso
  g.add(part(new THREE.SphereGeometry(0.125, 20, 16), skin, 0, 1.57, 0));                 // head
  g.add(part(new THREE.SphereGeometry(0.133, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 1.585, -0.012));
  g.add(part(new THREE.SphereGeometry(0.06, 12, 10), hair, 0, 1.6, -0.14));               // ponytail knot
  const legL = limb(0.86, 0.075, legsM, shoe), legR = limb(0.86, 0.075, legsM, shoe);
  legL.position.set(-0.09, 0.86, 0); legR.position.set(0.09, 0.86, 0);
  const armL = limb(0.6, 0.055, shirt), armR = limb(0.6, 0.055, shirt);
  armL.position.set(-0.235, 1.4, 0); armR.position.set(0.235, 1.4, 0);
  armL.add(part(new THREE.SphereGeometry(0.058, 10, 8), skin, 0, -0.6, 0));
  armR.add(part(new THREE.SphereGeometry(0.058, 10, 8), skin, 0, -0.6, 0));
  g.add(legL, legR, armL, armR);
  g.userData = { legL, legR, armL, armR };
  return g;
}

export function createWalk(app, sceneApi, getObbs) {
  let body = { x: START.x, y: START.y, storey: START.storey, flight: null };
  let facing = START.facing;                       // degrees, 90 = toward the back of the house
  let phase = 0, moving = 0, height = 0;
  const avatar = buildAvatar();
  sceneApi.scene.add(avatar);
  const cam = new THREE.PerspectiveCamera(62, 1, 0.05, 200);
  const orbit = { yaw: 0, pitch: 0.55, dist: 3.6 };     // third person: camera sits at yaw around the body
  const look = { yaw: 0, pitch: 0 };                          // first person
  const keys = new Set();
  const canvas = sceneApi.canvas;

  addEventListener('keydown', (e) => { if (!isTyping(e) && !e.metaKey && !e.ctrlKey) keys.add(e.code); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  let drag = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (app.view === 'first' && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    if (app.view !== 'plan' && e.button === 0) drag = true;
  });
  addEventListener('pointerup', () => { drag = false; });
  addEventListener('pointermove', (e) => {
    const locked = document.pointerLockElement === canvas;
    if (app.view === 'first' && (locked || drag)) {
      look.yaw -= e.movementX * 0.0025;
      look.pitch = Math.max(-1.2, Math.min(1.2, look.pitch - e.movementY * 0.0025));
    } else if (app.view === 'third' && drag) {
      orbit.yaw -= e.movementX * 0.006;
      orbit.pitch = Math.max(0.12, Math.min(1.35, orbit.pitch + e.movementY * 0.005));
    }
  });
  canvas.addEventListener('wheel', (e) => {
    if (app.view !== 'third') return;
    orbit.dist = Math.max(1.5, Math.min(8, orbit.dist * (1 + Math.sign(e.deltaY) * 0.1)));
    e.preventDefault();
  }, { passive: false });
  app.on('view', () => {
    if (app.view !== 'first' && document.pointerLockElement) document.exitPointerLock();
    if (app.view === 'first') { look.yaw = ((facing - 90) * Math.PI) / 180; look.pitch = 0; }
    if (app.view === 'third') orbit.yaw = ((facing - 90) * Math.PI) / 180;
    unstick();
  });
  app.on('design', unstick);

  function unstick() { place(freeSpot(body, getObbs(body.storey))); }

  function place(b) {
    const was = body.storey;
    body = b;
    if (body.storey !== was || app.storey !== body.storey) { app.storey = body.storey; app.emit('storey'); }
    const room = roomAt(body.storey, body.x, body.y)?.id ?? app.room;
    if (room !== app.room) { app.room = room; app.emit('room'); }
  }

  /** ground-plane direction "away from the viewer" for the active camera, as plan (dx, dy) */
  function forward() {
    const c = sceneApi.camera, f = new THREE.Vector3();
    c.getWorldDirection(f);
    if (Math.hypot(f.x, f.z) < 0.3) f.setFromMatrixColumn(c.matrixWorld, 1);   // looking straight down: use screen-up
    const l = Math.hypot(f.x, f.z) || 1;
    return { x: f.x / l, y: -f.z / l };
  }

  function update(dt) {
    const k = (...c) => c.some(x => keys.has(x));
    const ax = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    const ay = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    moving = 0;
    if (ax || ay) {
      const f = forward(), n = Math.hypot(ax, ay);
      const dx = (f.x * ay + f.y * ax) / n, dy = (f.y * ay - f.x * ax) / n;       // right = forward rotated -90°
      const v = (k('ShiftLeft', 'ShiftRight') ? RUN : SPEED) * dt;
      const before = body;
      place(step(body, dx * v, dy * v, getObbs(body.storey)));
      moving = Math.hypot(body.x - before.x, body.y - before.y) / dt;
      const want = (Math.atan2(dy, dx) * 180) / Math.PI;
      facing += (((want - facing + 540) % 360) - 180) * Math.min(1, dt * 12);
    }
    height += (heightOf(body) - height) * Math.min(1, dt * 14);

    // avatar pose
    phase += dt * (4 + moving * 3.2);
    const swing = Math.min(1, moving / SPEED) * 0.65 * Math.sin(phase);
    const u = avatar.userData;
    u.legL.rotation.x = swing; u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing * 0.8; u.armR.rotation.x = swing * 0.8;
    avatar.position.copy(V(body.x, body.y, height + Math.abs(Math.sin(phase)) * 0.025 * Math.min(1, moving)));
    avatar.rotation.y = ((facing - 90) * Math.PI) / 180;       // model faces -z (= +y on the plan) at 90°
    avatar.rotation.y += Math.PI;
    avatar.visible = app.view !== 'first';

    if (app.debugCam) return;
    if (app.view === 'third') {
      const t = V(body.x, body.y, height + 1.25);
      const h = Math.cos(orbit.pitch) * orbit.dist;
      cam.position.set(t.x + Math.sin(orbit.yaw) * h, t.y + Math.sin(orbit.pitch) * orbit.dist, t.z + Math.cos(orbit.yaw) * h);
      cam.lookAt(t);
    } else if (app.view === 'first') {
      cam.position.copy(V(body.x, body.y, height + EYE));
      cam.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    }
  }

  return {
    camera: cam, update, avatar,
    get body() { return body; },
    /** put the character somewhere (nudged to a free spot) */
    goTo(storey, x, y, face) {
      place(freeSpot({ x, y, storey, flight: null }, getObbs(storey)));
      if (face != null) facing = face;
      height = heightOf(body);
      look.yaw = ((facing - 90) * Math.PI) / 180;
      orbit.yaw = look.yaw;
    },
    goToRoom(id) { const r = ROOMS.find(q => q.id === id); if (r) this.goTo(r.storey, r.spot.x, r.spot.y); },
    /** storey up/down buttons: arrive on that storey's landing */
    teleport(storey) { this.goToRoom(HOUSE.landings[storey]); },
  };
}
