// Renderer, lights, backdrop and the render loop.
import * as THREE from 'three';
import { CATALOG, disposePiece, setGlow } from './catalog.js';
import { colorsOf, pose } from './design.js';
import { STOREYS } from './house.js';
import { V } from './shell.js';

const MAX_LIGHTS = 8;

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const sky = new THREE.Color(0xd6e6f2), dusk = new THREE.Color(0x2b3550);
  scene.background = sky.clone();

  // sun from the garden side (the back of the plan is south), warm
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.3);
  sun.position.set(-6, 20, -26);
  sun.target.position.set(6, 0, -8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const fill = new THREE.HemisphereLight(0xffffff, 0xe3d6c2, 1.55);
  // unshadowed side light so walls facing different ways read differently indoors
  const side = new THREE.DirectionalLight(0xffffff, 0.7);
  side.position.set(10, 6, 14);
  scene.add(sun, sun.target, fill, side);

  // backdrop: lawn, terrace strip, hedges around the plot
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: 0x7c9a55, roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(6, -0.21, -8);
  lawn.receiveShadow = true;
  scene.add(lawn);
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x4f7040, roughness: 1 });
  for (const [x, z, w, d] of [[6, -25.5, 30, 1.2], [-8.5, -8, 1.2, 36], [20.5, -8, 1.2, 36], [6, 9.5, 30, 1.2]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, d), hedgeMat);
    h.position.set(x, 0.8, z);
    h.castShadow = h.receiveShadow = true;
    scene.add(h);
  }

  let camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
  const frameFns = [];
  const clock = new THREE.Clock();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    if (camera.isPerspectiveCamera) camera.aspect = w / h;
    else { const k = (camera.top - camera.bottom) / 2; camera.left = -k * w / h; camera.right = k * w / h; }
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  function render() { renderer.render(scene, camera); }
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    for (const f of frameFns) f(dt);
    render();
  });

  // ── furniture: one group per design item, rebuilt only when its look changes ──
  const pieces = new Map();                 // item id -> { group, sig }
  const pieceRoot = new THREE.Group();
  scene.add(pieceRoot);
  let lamps = [], evening = false, view = { storey: 0, cut: false };

  function syncPieces(design) {
    const seen = new Set();
    for (const item of design.items) {
      const def = CATALOG[item.type];
      if (!def) continue;
      seen.add(item.id);
      const colors = colorsOf(item, def, design.palette);
      const sig = [item.type, item.size, item.aspect, item.art, item.drop, item.image?.length, item.image?.slice(-24), JSON.stringify(colors)].join('|');
      let e = pieces.get(item.id);
      if (!e || e.sig !== sig) {
        if (e) { pieceRoot.remove(e.group); disposePiece(e.group); }
        const group = def.build(colors, item);
        group.userData.itemId = item.id;
        if (group.userData.light) {
          const l = new THREE.PointLight(group.userData.light.color, 0, 7, 1.6);
          l.position.y = group.userData.light.y;
          group.add(l);
          group.userData.lamp = l;
        }
        pieceRoot.add(group);
        e = { group, sig };
        pieces.set(item.id, e);
      }
      const p = pose(design, item, CATALOG), S = STOREYS[p.storey];
      e.group.position.copy(V(p.x, p.y, S.z + (def.place === 'ceiling' ? S.h : p.z)));
      e.group.rotation.y = (p.rot * Math.PI) / 180;
      e.group.userData.storey = p.storey;
      e.group.userData.onWall = def.place === 'wall' && !item.parent;
      e.group.userData.hangs = def.place === 'ceiling';
    }
    for (const [id, e] of pieces) if (!seen.has(id)) { pieceRoot.remove(e.group); disposePiece(e.group); pieces.delete(id); }
    lamps = [...pieces.values()].map(e => e.group).filter(g => g.userData.lamp);
    setPieceView(view.storey, view.cut, view.noHanging);
  }

  /** in cut-open views, hide furniture on the storeys above (and hanging lamps' cords stay) */
  function setPieceView(storey, cut, noHanging = false) {
    view = { storey, cut, noHanging };
    // noHanging: behind the character, pendants would hang in front of the camera
    for (const { group } of pieces.values()) group.visible = (!cut || group.userData.storey <= storey) && !(noHanging && group.userData.hangs);
  }

  // with the walls cut open, things hanging on a wall are hidden while the camera is behind that wall
  frameFns.push(() => {
    if (!view.cut) return;
    for (const { group: g } of pieces.values()) {
      if (!g.userData.onWall || g.userData.storey > view.storey) continue;
      const a = g.rotation.y;
      g.visible = (camera.position.x - g.position.x) * Math.sin(a) + (camera.position.z - g.position.z) * Math.cos(a) > 0;
    }
  });

  // only the lamps nearest the camera cast real light
  let lampTimer = 0;
  frameFns.push((dt) => {
    if ((lampTimer -= dt) > 0) return;
    lampTimer = 0.4;
    const near = lamps.filter(g => g.visible).sort((a, b) => a.position.distanceToSquared(camera.position) - b.position.distanceToSquared(camera.position));
    lamps.forEach(g => { g.userData.lamp.intensity = 0; });
    near.slice(0, MAX_LIGHTS).forEach(g => { g.userData.lamp.intensity = evening ? 9 : 1.6; });
  });

  return {
    scene, renderer, canvas, render, syncPieces, setPieceView, pieceRoot,
    pieceOf: (id) => pieces.get(id)?.group,
    get camera() { return camera; },
    setCamera(c) { camera = c; resize(); },
    onFrame(fn) { frameFns.push(fn); },
    /** evening: dim, cooler sun and a dusk sky; lamps do the rest */
    setEvening(on) {
      evening = on; lampTimer = 0; setGlow(on ? 1.5 : 0.5);
      sun.intensity = on ? 0.25 : 2.3;
      fill.intensity = on ? 0.38 : 1.55;
      side.intensity = on ? 0.12 : 0.7;
      scene.background.copy(on ? dusk : sky);
    },
    resize,
  };
}
