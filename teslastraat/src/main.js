import * as THREE from 'three';
import { createScene } from './scene.js';
import { buildShell, V } from './shell.js';
import { createWalk } from './walk.js';
import { createBuild } from './build.js';
import { createUI, isTyping } from './ui.js';
import { CATALOG } from './catalog.js';
import * as D from './design.js';
import { loadAll, saveAll, open } from './library.js';
import { roomAt, HOUSE } from './house.js';

const q = new URLSearchParams(location.search);
const listeners = {};
const app = {
  design: null, designId: null, storey: 0, view: 'third', flat2d: false, evening: false, redesign: false,
  presenting: false, selectedId: null, room: HOUSE.landings[0], catalog: CATALOG,
  on(e, fn) { (listeners[e] ??= []).push(fn); },
  emit(e, ...a) { for (const fn of listeners[e] ?? []) fn(...a); },
};
window.app = app;

const sceneApi = createScene(document.getElementById('view'));
const shell = buildShell(k => D.PALETTES[0].colors[k]);
sceneApi.scene.add(shell.group);

// ── library ──
const { library, messages } = await loadAll(localStorage, (u) => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), CATALOG);
if (!library.styles.length) library.styles.push({ ...D.newDesign('Original', D.PALETTES[0]), id: 'today' });
let history = new D.History();
const thumbs = new Map();
const clone = (o) => JSON.parse(JSON.stringify(o));
const isStyle = (id) => library.styles.some(s => s.id === id);

function showDesign(d) {
  sceneApi.syncPieces(d);
  shell.setFinish(k => D.finishOf(d, k));
}

let saveTimer, thumbTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { const r = saveAll(localStorage, library); if (!r.ok) ui.message(r.message); }, 500);
}
function touch() {
  if (isStyle(app.designId)) { app.design.edited = true; library.edits[app.designId] = app.design; }
  save();
  clearTimeout(thumbTimer);
  thumbTimer = setTimeout(() => { thumbs.set(app.designId, styleThumb(app.design)); app.emit('thumbs'); }, 1000);
}
/** every change to the design goes through here */
function edit(fn) {
  const hadEdit = !!library.edits[app.designId];
  fn(app.design);
  touch();
  history.commit(app.design);
  app.emit('design');
  if (!hadEdit && isStyle(app.designId)) app.emit('library');
}
const live = (fn) => { fn?.(app.design); showDesign(app.design); };          // while dragging: no history, no panel rebuild
const commit = () => edit(() => {});
function adopt(d) {                                                           // undo/redo: keep the object, swap its contents
  if (!d) return;
  for (const k of Object.keys(app.design)) delete app.design[k];
  Object.assign(app.design, d);
  if (!app.design.items.some(i => i.id === app.selectedId)) select(null);
  touch();
  app.emit('design');
}
function select(id) { if (app.selectedId !== id) { app.selectedId = id; app.emit('select'); } }

function openDesign(id, force = false) {
  if (id === app.designId && !force) return;                                // re-clicking the current style keeps its undo history
  const d = open(library, id);
  if (!d) return;
  app.design = d; app.designId = id;
  history = new D.History(); history.commit(d);
  app.selectedId = null;
  app.emit('select'); app.emit('design'); app.emit('library');
}

const roomOf = (it) => { const p = D.pose(app.design, it, CATALOG); return roomAt(p.storey, p.x, p.y)?.id; };

// ── modules ──
const walk = createWalk(app, sceneApi, (storey) => (app.design ? D.obbs(app.design, storey, CATALOG) : []));
const api = {
  library, thumbs, edit, live, commit, select, openDesign, roomOf,
  undo: () => adopt(history.undo()), redo: () => adopt(history.redo()),
  toggleRedesign(on = !app.redesign) {
    if (app.presenting) return;
    app.redesign = on;
    if (on && app.view !== 'plan') setView('plan'); else app.emit('view');
  },
  togglePresenting() {
    app.presenting = !app.presenting;
    if (app.presenting) { app.redesign = false; select(null); }
    app.emit('view');
  },
  setView, setStorey(d) { const s = Math.max(0, Math.min(2, app.storey + d)); if (s !== app.storey) walk.teleport(s); },
  goToRoom(id) { walk.goToRoom(id); app.room = id; app.emit('room'); if (app.view === 'plan') build.recentre(); },
  toggle2d() { app.flat2d = !app.flat2d; build.apply(); app.emit('view'); },
  toggleEvening() { app.evening = !app.evening; sceneApi.setEvening(app.evening); app.emit('view'); },
  zoom: (f) => build.zoom(f), recentre: () => build.recentre(),
  addPiece: (type, extra) => build.addPiece(type, extra),
  rotateSelected: (deg) => build.rotateSelected(deg), duplicateSelected: () => build.duplicateSelected(),
  compare(on) { showDesign(on ? library.styles[0] : app.design); },
  saveVersion() {
    const name = prompt('Name this version', `${app.design.name} – my version`);
    if (!name?.trim()) return;
    const copy = { ...clone(app.design), id: 'v' + Date.now().toString(36), name: name.trim() };
    delete copy.edited;
    library.versions.push(copy);
    thumbs.set(copy.id, thumbs.get(app.designId));
    openDesign(copy.id); save();
  },
  resetStyle() {
    if (!library.edits[app.designId] || !confirm(`Throw away your changes to "${app.design.name}"?`)) return;
    delete library.edits[app.designId];
    openDesign(app.designId, true); save();
    thumbs.set(app.designId, styleThumb(app.design)); app.emit('thumbs');
  },
  renameVersion(id) {
    const v = library.versions.find(x => x.id === id), name = v && prompt('Rename this version', v.name);
    if (name?.trim()) { v.name = name.trim(); save(); app.emit('library'); }
  },
  deleteVersion(id) {
    const i = library.versions.findIndex(x => x.id === id);
    if (i < 0 || !confirm(`Delete "${library.versions[i].name}"? This cannot be undone.`)) return;
    library.versions.splice(i, 1);
    if (app.designId === id) openDesign(library.styles[0].id); else app.emit('library');
    save();
  },
  exportDesign() { download(new Blob([D.serialize(app.design)], { type: 'application/json' }), `${app.design.name}.json`); },
  async importFile(file) {
    const { design, skipped } = D.parse(await file.text(), CATALOG);
    if (!design) return ui.message(`"${file.name}" was not imported: ${skipped[0]}.`);
    delete design.edited;
    design.id = 'v' + Date.now().toString(36);
    library.versions.push(design);
    try { openDesign(design.id); thumbs.set(design.id, styleThumb(app.design)); } catch {
      library.versions.pop();                                                // never keep a design that cannot be shown
      openDesign(library.styles[0].id, true);
      return ui.message(`"${file.name}" was not imported: it could not be displayed.`);
    }
    save(); app.emit('thumbs');
    if (skipped.length) ui.message(`Imported, but ${skipped.length} piece(s) were skipped: ${skipped.join('; ')}`);
  },
  screenshot() {
    sceneApi.render();
    sceneApi.canvas.toBlob(b => download(b, `hattem-${app.design.name.toLowerCase().replace(/\W+/g, '-')}-${Date.now() % 100000}.png`));
  },
};
const build = createBuild(app, sceneApi, api);
const ui = createUI(app, api);
sceneApi.onFrame(dt => { walk.update(dt); build.update(dt); });

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function setView(v) { app.view = v; app.emit('view'); }
function applyView() {
  if (app.debugCam) return;
  const cut = app.view !== 'first';
  shell.setView({ storey: app.storey, ceilings: !cut, wallCut: cut ? (app.view === 'plan' ? 1.0 : 1.2) : null });
  sceneApi.setPieceView(app.storey, cut, app.view === 'third');
  if (app.view === 'plan') build.apply(); else sceneApi.setCamera(walk.camera);
}
app.on('view', applyView);
app.on('storey', applyView);
app.on('design', () => showDesign(app.design));

// ── style thumbnails: the living room from a fixed corner, rendered off-screen ──
const thumbRT = new THREE.WebGLRenderTarget(300, 200, { samples: 4 }), thumbCam = new THREE.PerspectiveCamera(42, 1.5, 0.1, 100);
thumbCam.position.copy(V(HOUSE.thumb.from[0], HOUSE.thumb.from[1], HOUSE.thumb.from[2])); thumbCam.lookAt(V(HOUSE.thumb.to[0], HOUSE.thumb.to[1], HOUSE.thumb.to[2]));
function styleThumb(d) {
  const r = sceneApi.renderer, px = new Uint8Array(300 * 200 * 4);
  showDesign(d);
  shell.setView({ storey: HOUSE.thumb.storey, ceilings: false, wallCut: 1.2 }); sceneApi.setPieceView(HOUSE.thumb.storey, true);
  if (app.evening) sceneApi.setEvening(false);                               // thumbnails are always daylight
  const seen = walk.avatar.visible;
  walk.avatar.visible = false;
  r.setRenderTarget(thumbRT); r.render(sceneApi.scene, thumbCam); r.readRenderTargetPixels(thumbRT, 0, 0, 300, 200, px); r.setRenderTarget(null);
  walk.avatar.visible = seen;
  if (app.evening) sceneApi.setEvening(true);
  const c = document.createElement('canvas'); c.width = 300; c.height = 200;
  const img = c.getContext('2d').createImageData(300, 200);
  for (let y = 0; y < 200; y++) for (let x = 0; x < 300; x++) {
    const s = ((199 - y) * 300 + x) * 4, t = (y * 300 + x) * 4;
    for (let k = 0; k < 3; k++) img.data[t + k] = 255 * Math.pow(Math.min(1, (px[s + k] / 255) * 0.9), 1 / 2.2);   // linear -> screen
    img.data[t + 3] = 255;
  }
  c.getContext('2d').putImageData(img, 0, 0);
  showDesign(app.design); applyView();
  return c.toDataURL('image/jpeg', 0.8);
}

// ── keys ──
addEventListener('keydown', (e) => {
  if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === 'KeyV') setView(app.view === 'first' ? 'third' : 'first');
  else if (e.code === 'KeyP') api.togglePresenting();
  else if (e.code === 'KeyK') api.screenshot();
  else if (e.code === 'KeyC') api.compare(true);
  else if (/^Digit[1-9]$/.test(e.code)) { const d = [...library.styles, ...library.versions][+e.code.slice(5) - 1]; if (d) openDesign(d.id); }
});
addEventListener('keyup', (e) => { if (e.code === 'KeyC') api.compare(false); });

addEventListener('pagehide', () => saveAll(localStorage, library));           // do not lose the last half second of edits

// ── start ──
openDesign(open(library, q.get('design')) ? q.get('design') : library.styles[0].id);
if (messages.length) ui.message(messages.join(' '));

// debug, for test/shots.sh:
//   ?cam=x,h,y,tx,th,ty&storey=n&ceil=0|1[&cut=m][&fov=deg]   fixed camera
//   ?at=x,y,storey,facing  ?view=first|third|plan  ?design=id  ?palette=id  ?redesign=1  ?tab=..  ?room=id  ?select=n  ?evening=1  ?flat=1
if (q.has('gallery')) gallery();
if (q.has('palette')) D.setPalette(app.design, D.PALETTES.find(p => p.id === q.get('palette')));
if (q.has('at')) { const [x, y, s, f] = q.get('at').split(',').map(Number); walk.goTo(s, x, y, f); }
if (q.has('room')) api.goToRoom(q.get('room'));
if (q.has('view')) app.view = q.get('view');
if (q.has('flat')) app.flat2d = true;
if (q.has('evening')) api.toggleEvening();
if (q.has('redesign')) { app.redesign = true; app.view = 'plan'; }
if (q.has('select')) app.selectedId = app.design.items[+q.get('select')]?.id ?? null;
if (q.has('present')) app.presenting = true;
app.emit('design'); app.emit('view'); app.emit('room'); app.emit('library');
if (q.has('tab')) ui.setTab(q.get('tab'));
if (q.has('room') && app.view === 'plan') build.recentre();
if (q.has('cam')) {
  const [x, h, y, tx, th, ty] = q.get('cam').split(',').map(Number), ceil = q.get('ceil') === '1';
  app.debugCam = true;
  shell.setView({ storey: +(q.get('storey') ?? 0), ceilings: ceil, wallCut: ceil ? null : +(q.get('cut') ?? 1.2) });
  sceneApi.setPieceView(+(q.get('storey') ?? 0), !ceil);
  walk.avatar.visible = false;
  const c = walk.camera;
  sceneApi.setCamera(c);
  c.position.copy(V(x, y, h));
  if (q.has('fov')) c.fov = +q.get('fov');
  if (Math.abs(x - tx) < 1e-6 && Math.abs(y - ty) < 1e-6) c.up.set(0, 0, -1);   // straight down: back of the house up
  c.lookAt(V(tx, ty, th));
  sceneApi.resize();
  document.body.classList.add('bare');
} else {
  for (const d of [...library.styles, ...library.versions]) {
    try { thumbs.set(d.id, styleThumb(open(library, d.id))); } catch (err) { console.warn('thumbnail failed for', d.name, err); showDesign(app.design); applyView(); }
  }
  app.emit('thumbs');
}

if (q.has('selftest')) import('../browser-checks/selftest.js').then(m => m.run({ app, api, build, walk, sceneApi, library, ui }));

/** ?gallery=1: every catalogue piece on a grid, with a size check written into the page */
function gallery() {
  shell.group.visible = false;
  const pal = D.PALETTES.find(p => p.id === (q.get('palette') ?? 'warm-earth')), bad = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xe9e4da }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(10, 0.001, -8); floor.receiveShadow = true;
  sceneApi.scene.add(floor);
  Object.values(CATALOG).forEach((def, i) => {
    const g = def.build(D.colorsOf({ colors: {} }, def, pal), { id: 'g' + i, type: def.type });
    g.position.set(1 + (i % 9) * 3.1, def.place === 'ceiling' ? 2.4 : def.place === 'wall' ? 0.6 : 0, -1 - Math.floor(i / 9) * 3.2);
    sceneApi.scene.add(g);
    const sz = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()), off = (a, want) => Math.abs(a - want) / want;
    if (off(sz.x, def.w) > 0.12 || off(sz.z, def.d) > (def.place === 'wall' ? 2 : 0.12) || (def.place === 'floor' && off(sz.y, def.h) > 0.15))
      bad.push(`${def.type}: built ${sz.x.toFixed(2)}x${sz.z.toFixed(2)}x${sz.y.toFixed(2)}, meta ${def.w}x${def.d}x${def.h}`);
  });
  const note = document.createElement('pre');
  note.id = 'gallery-result';
  note.style.cssText = 'position:fixed;left:8px;top:8px;margin:0;background:#fff;padding:6px 10px;font-size:12px;z-index:9';
  note.textContent = bad.length ? bad.join('\n') : 'catalog OK';
  document.body.append(note);
  q.set('cam', '13.5,15,-9,13.5,0,9');
}
