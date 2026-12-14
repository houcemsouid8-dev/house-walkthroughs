// DOM: top bar, style strip, Redesign panel, floor-plan tools, messages.
import * as THREE from 'three';
import { ROOMS, HOUSE } from './house.js';
import { CATALOG, disposePiece } from './catalog.js';
import { CATEGORIES, ARTWORKS } from './catalog-meta.js';
import * as D from './design.js';

/** true when a key event is aimed at a text field, so shortcuts must not fire */
export function isTyping(e) {
  const t = e.target;
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

/** an uploaded picture as a JPEG data URL, longest side at most 1024 px; rejects anything that is not an image */
export function downscale(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('That file is not a picture.'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That picture could not be read.')); };
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve({ image: c.toDataURL('image/jpeg', 0.85), aspect: c.width / c.height });
    };
    img.src = url;
  });
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
  return e;
}
const svg = (d, fill) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  camera: svg('<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'),
  bookmark: svg('<path d="M7 4h10v16l-5-4-5 4z"/>'),
  dots: svg('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', true),
  undo: svg('<path d="M9 7 4 12l5 5"/><path d="M4 12h10a5 5 0 0 1 0 10h-2"/>'),
  redo: svg('<path d="m15 7 5 5-5 5"/><path d="M20 12H10a5 5 0 0 0 0 10h2"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  trash: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  sun: svg('<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'),
  target: svg('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'),
  palette: svg('<path d="M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2.2-.6-1.4.3-2.8 1.8-2.8H17a3 3 0 0 0 3-3c0-4.4-3.6-8-8-8z"/><circle cx="8.5" cy="11" r=".8"/><circle cx="11" cy="8" r=".8"/><circle cx="15" cy="8.5" r=".8"/>'),
  compare: svg('<rect x="3" y="6" width="7" height="12" rx="1.5"/><rect x="14" y="6" width="7" height="12" rx="1.5"/><path d="M12 3v18"/>'),
  reset: svg('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 5v4h4"/>'),
  eye: svg('<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.5"/>'),
  person: svg('<circle cx="12" cy="5" r="2"/><path d="M12 7v7M8 10l4-1 4 1M12 14l-3 6M12 14l3 6"/>'),
  plan: svg('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z"/><path d="M9 4v14M15 6v14"/>'),
  rotate: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 5v4h-4"/>'),
  copy: svg('<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>'),
  up: svg('<path d="m6 14 6-6 6 6"/>'), down: svg('<path d="m6 10 6 6 6-6"/>'),
  pencil: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
};
const STOREY_NAMES = HOUSE.storeyNames;
const ROLE_NAMES = { main: 'Main', second: 'Second', accent: 'Accent', wood: 'Wood', metal: 'Metal', textile: 'Textile', wall: 'Walls', floor0: 'Ground floor', floor1: 'Upper floors', trim: 'Doors & trim', kitchenFront: 'Kitchen fronts', worktop: 'Worktop', stair: 'Stairs' };

// ── small furniture thumbnails, rendered once per type and palette ──
let thumbR, thumbScene, thumbCam;
const thumbCache = new Map();
export function pieceThumb(type, palette, extra = {}) {
  const key = `${type}|${extra.art ?? ''}|${JSON.stringify(palette.colors)}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    thumbR.setSize(128, 128);
    thumbScene = new THREE.Scene();
    const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(2, 4, 3);
    thumbScene.add(new THREE.HemisphereLight(0xffffff, 0xb8a890, 1.7), sun);
    thumbCam = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
  }
  const def = CATALOG[type], g = def.build(D.colorsOf({ colors: {} }, def, palette), { id: 'thumb', type, ...extra });
  thumbScene.add(g);
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
  const dir = def.place === 'wall' ? new THREE.Vector3(0.25, 0.1, 1) : new THREE.Vector3(0.8, 0.62, 1);
  thumbCam.position.copy(c).add(dir.normalize().multiplyScalar((r / Math.sin(0.244)) * 1.02));
  thumbCam.lookAt(c);
  thumbR.render(thumbScene, thumbCam);
  const url = thumbR.domElement.toDataURL();
  thumbScene.remove(g); disposePiece(g);
  thumbCache.set(key, url);
  return url;
}

export function createUI(app, api) {
  const root = document.getElementById('ui');
  document.title = `${HOUSE.address} — walkthrough`;
  let tab = 'room';
  const itemOf = (id) => app.design.items.find(i => i.id === id);
  const roomOf = (it) => api.roomOf(it);
  const btn = (icon, title, onclick, cls = '') => el('button', { class: `icon ${cls}`, title, html: icon, onclick });

  // ── skeleton ──
  const roomSel = el('select', { class: 'room-select', onchange: (e) => { e.target.blur(); api.goToRoom(e.target.value); } },
    STOREY_NAMES.map((n, s) => el('optgroup', { label: n }, ROOMS.filter(r => r.storey === s).map(r => el('option', { value: r.id }, r.name)))));
  const address = el('div', { class: 'card address' }, el('div', { class: 'mark' }, HOUSE.mark),
    el('div', {}, el('div', { class: 'addr' }, HOUSE.address), roomSel));

  const views = el('div', { class: 'card seg' }, [['first', I.eye, 'First person'], ['third', I.person, 'Third person'], ['plan', I.plan, 'Floor plan']]
    .map(([v, ic, label]) => el('button', { 'data-v': v, html: `${ic}<span>${label}</span>`, onclick: () => api.setView(v) })));
  const storeyLabel = el('span', { class: 'storey-name' });
  const storeys = el('div', { class: 'card storeys' }, btn(I.down, 'Down a floor', () => api.setStorey(-1)), storeyLabel, btn(I.up, 'Up a floor', () => api.setStorey(1)));

  const versionsPop = el('div', { class: 'pop card', hidden: true });
  const menuPop = el('div', { class: 'pop card', hidden: true });
  const fileIn = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: (e) => { if (e.target.files[0]) api.importFile(e.target.files[0]); e.target.value = ''; } });
  const redesignBtn = el('button', { class: 'primary edit-only', onclick: () => api.toggleRedesign() }, 'Redesign');
  const tools = el('div', { class: 'card tools' },
    btn(I.camera, 'Save a picture (K)', () => api.screenshot()),
    btn(I.bookmark, 'Saved versions', () => { menuPop.hidden = true; versionsPop.hidden = !versionsPop.hidden; }, 'edit-only'),
    btn(I.dots, 'More', () => { versionsPop.hidden = true; menuPop.hidden = !menuPop.hidden; }));
  const topRight = el('div', { class: 'top-right' }, redesignBtn, tools, versionsPop, menuPop, fileIn);

  const planTools = el('div', { class: 'card plan-tools' },
    el('button', { class: 'icon txt', title: 'Flat 2D view', onclick: () => api.toggle2d() }, '2D'),
    btn(I.sun, 'Day / evening light', () => api.toggleEvening()),
    btn(I.plus, 'Zoom in', () => api.zoom(1.25)), btn(I.minus, 'Zoom out', () => api.zoom(0.8)),
    btn(I.target, 'Centre on this room', () => api.recentre()));

  const strip = el('div', { class: 'card strip' });
  const panel = el('aside', { class: 'panel', hidden: true });
  const banner = el('div', { class: 'banner', hidden: true });
  const hint = el('div', { class: 'hint' });
  root.append(el('div', { class: 'top-left' }, address), el('div', { class: 'top-center' }, views, storeys), topRight, planTools, strip, panel, banner, hint);
  addEventListener('pointerdown', (e) => { if (!topRight.contains(e.target)) versionsPop.hidden = menuPop.hidden = true; });

  // ── messages ──
  function message(text) {
    banner.replaceChildren(el('span', {}, text), btn(I.close, 'Dismiss', () => { banner.hidden = true; }));
    banner.hidden = false;
  }

  // ── top bar ──
  function renderTop() {
    roomSel.value = app.room;
    for (const b of views.children) b.classList.toggle('on', b.dataset.v === app.view);
    storeyLabel.textContent = STOREY_NAMES[app.storey];
    planTools.hidden = app.view !== 'plan';
    planTools.children[0].classList.toggle('on', app.flat2d);
    planTools.children[1].classList.toggle('on', app.evening);
    redesignBtn.hidden = app.redesign;
    document.body.classList.toggle('presenting', app.presenting);
    document.body.classList.toggle('panel-open', app.redesign && !app.presenting);
    hint.textContent = app.presenting ? 'P to leave presentation mode'
      : app.view === 'plan' ? 'Drag to turn the house · scroll to zoom · WASD moves the person'
        : app.view === 'first' ? 'Click to look around · WASD to walk · Shift to hurry · Esc frees the mouse'
          : 'WASD to walk · drag to look · scroll to zoom';
    menuPop.replaceChildren(
      el('button', { onclick: () => fileIn.click(), class: 'edit-only' }, 'Import a design…'),
      el('button', { onclick: () => api.exportDesign() }, 'Export this design'),
      el('button', { onclick: () => { menuPop.hidden = true; api.togglePresenting(); } }, app.presenting ? 'Leave presentation mode' : 'Presentation mode (P)'));
    versionsPop.replaceChildren(el('h4', {}, 'Saved versions'),
      ...(api.library.versions.length ? api.library.versions.map(v => el('div', { class: 'vrow' },
        el('button', { class: 'vname', onclick: () => { versionsPop.hidden = true; api.openDesign(v.id); } }, v.name),
        btn(I.pencil, 'Rename', () => api.renameVersion(v.id)), btn(I.trash, 'Delete', () => api.deleteVersion(v.id))))
        : [el('p', { class: 'muted' }, 'None yet. Change a style, then "Save version".')]));
  }

  // ── style strip ──
  function renderStrip() {
    const chip = (d, i, isVersion) => el('button', {
      class: `style ${d.id === app.designId ? 'on' : ''}`, title: i < 9 ? `Key ${i + 1}` : '', onclick: () => api.openDesign(d.id),
    }, el('span', { class: 'thumb', style: api.thumbs.get(d.id) ? `background-image:url(${api.thumbs.get(d.id)})` : '' },
      !isVersion && api.library.edits[d.id] ? el('span', { class: 'badge', html: `${I.pencil} Edited` }) : null),
    el('span', { class: 'name' }, d.name));
    const all = [...api.library.styles, ...api.library.versions];
    strip.replaceChildren(el('div', { class: 'styles' }, all.map((d, i) => chip(d, i, i >= api.library.styles.length))),
      el('div', { class: 'strip-tools' },
        btn(I.palette, 'Colours', () => { tab = 'colors'; api.toggleRedesign(true); renderPanel(); }, 'edit-only'),
        el('button', {
          class: 'icon', title: 'Hold to see the Original (C)', html: I.compare,
          onpointerdown: () => api.compare(true), onpointerup: () => api.compare(false), onpointerleave: () => api.compare(false),
        })));
  }

  // ── Redesign panel ──
  const colorChip = (label, value, isSet, pick, clear) => el('label', { class: `chip ${isSet ? 'set' : ''}`, title: label },
    el('input', { type: 'color', value, list: 'palette-colors', onchange: (e) => pick(e.target.value) }),
    el('span', {}, label),
    isSet ? el('button', { class: 'clear', title: 'Back to the palette colour', html: I.reset, onclick: (e) => { e.preventDefault(); clear(); } }) : null);

  function inspector(it) {
    const def = CATALOG[it.type], colors = D.colorsOf(it, def, app.design.palette);
    const same = Object.values(CATALOG).filter(d => d.category === def.category && d.place === def.place && d.type !== it.type);
    const range = (label, key, min, max, fallback) => el('label', { class: 'range' }, label, el('input', {
      type: 'range', min, max, step: 0.05, value: it[key] ?? fallback,
      oninput: (e) => api.live(() => { it[key] = +e.target.value; }), onchange: () => api.commit(),
    }));
    return el('div', { class: 'inspector' },
      el('div', { class: 'chips' }, Object.keys(def.slots).map(s => colorChip(s, colors[s], it.colors[s] != null,
        (v) => api.edit(() => { it.colors[s] = v; }), () => api.edit(() => { delete it.colors[s]; })))),
      it.type === 'art' ? el('div', { class: 'row' }, 'Size', ['s', 'm', 'l'].map(z => el('button', {
        class: `pill ${(it.size ?? 'm') === z ? 'on' : ''}`, onclick: () => api.edit(() => { it.size = z; }),
      }, z.toUpperCase()))) : null,
      def.place === 'wall' && !it.parent ? range('Height on the wall', 'z', 0, 2.2, 0) : null,
      def.place === 'ceiling' ? range('Hangs down', 'drop', 0.1, 1.3, 0.5) : null,
      el('div', { class: 'row' },
        def.place !== 'wall' ? btn(I.rotate, 'Rotate (R)', () => api.rotateSelected(15)) : null,
        btn(I.copy, 'Duplicate (⌘D)', () => api.duplicateSelected()),
        same.length ? el('select', { onchange: (e) => { if (e.target.value) api.edit(d => D.swap(d, it.id, e.target.value, CATALOG)); } },
          el('option', { value: '' }, 'Swap for…'), same.map(d => el('option', { value: d.type }, d.name))) : null));
  }

  function itemRow(it) {
    const def = CATALOG[it.type], on = it.id === app.selectedId, hostIt = it.parent && itemOf(it.parent);
    const label = it.type === 'art' ? (it.image ? 'My picture' : ARTWORKS.find(a => a.id === it.art)?.name ?? 'Artwork') : def.name;
    return el('div', { class: `item ${on ? 'on' : ''}` },
      el('div', { class: 'item-head', onclick: () => api.select(on ? null : it.id) },
        el('img', { src: it.image ?? pieceThumb(it.type, app.design.palette, { art: it.art }), alt: '' }),
        el('div', { class: 'item-name' }, label, hostIt ? el('small', {}, `on the ${CATALOG[hostIt.type].name.toLowerCase()}`) : null),
        btn(I.trash, 'Remove', (e) => { e.stopPropagation(); if (on) api.select(null); api.edit(d => D.remove(d, it.id)); })),
      on ? inspector(it) : null);
  }

  function renderPanel() {
    panel.hidden = !app.redesign || app.presenting;
    if (panel.hidden) return;
    const d = app.design, room = ROOMS.find(r => r.id === app.room), inRoom = d.items.filter(i => roomOf(i) === app.room);
    const removeAll = (list) => el('button', { class: 'link', onclick: () => { api.select(null); api.edit(dd => { for (const i of list) if (dd.items.includes(i)) D.remove(dd, i.id); }); } }, 'Remove all');
    let body;
    if (tab === 'room') {
      const list = inRoom.filter(i => i.type !== 'art');
      body = [el('div', { class: 'sub' }, el('h3', {}, `In the ${room.name.toLowerCase()}`), list.length ? removeAll(list) : null),
        list.length ? list.map(itemRow) : el('p', { class: 'muted' }, 'Nothing here yet. Add pieces from the Furniture tab.')];
    } else if (tab === 'furniture') {
      body = CATEGORIES.map(cat => [el('h3', {}, cat === 'Wall' ? 'On the wall' : cat),
        el('div', { class: 'grid' }, Object.values(CATALOG).filter(p => p.category === cat && p.type !== 'art').map(p =>
          el('button', { class: 'tile', title: `Add to the ${room.name.toLowerCase()}`, onclick: () => { api.addPiece(p.type); tab = 'room'; renderPanel(); } },
            el('img', { src: pieceThumb(p.type, d.palette), alt: '' }), el('span', {}, p.name))))]);
    } else if (tab === 'art') {
      const hung = inRoom.filter(i => i.type === 'art');
      const upload = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        try { api.addPiece('art', await downscale(f)); } catch (err) { message(err.message); }
      } });
      body = [el('div', { class: 'sub' }, el('h3', {}, 'On the walls'), hung.length ? removeAll(hung) : null),
        hung.length ? hung.map(itemRow) : el('p', { class: 'muted' }, 'No art in this room yet.'),
        el('h3', {}, 'Add art'),
        el('div', { class: 'grid' },
          el('button', { class: 'tile upload', onclick: () => upload.click() }, el('span', { class: 'plus', html: I.plus }), el('span', {}, 'My own picture')), upload,
          ARTWORKS.map(a => el('button', { class: 'tile', onclick: () => api.addPiece('art', { art: a.id }) },
            el('img', { src: pieceThumb('art', d.palette, { art: a.id }), alt: '' }), el('span', {}, a.name))))];
    } else {
      const custom = !D.PALETTES.some(p => p.id === d.palette.id);
      const setColor = (k, v) => api.edit(dd => { dd.palette = { id: 'custom', name: 'Custom', colors: { ...dd.palette.colors, [k]: v } }; });
      body = [el('h3', {}, 'Palette'),
        [...D.PALETTES, ...(custom ? [d.palette] : [])].map(p => el('button', { class: `pal ${p.id === d.palette.id ? 'on' : ''}`, onclick: () => api.edit(dd => D.setPalette(dd, p)) },
          el('span', { class: 'swatches' }, [...D.ROLES, 'wall', 'floor0'].map(k => el('i', { style: `background:${p.colors[k]}` }))), el('span', {}, p.name))),
        el('details', {}, el('summary', {}, 'Edit this palette’s colours'),
          el('div', { class: 'chips' }, D.ROLES.map(k => colorChip(ROLE_NAMES[k], d.palette.colors[k], false, v => setColor(k, v))))),
        el('h3', {}, 'House finishes'),
        el('div', { class: 'chips' }, D.FINISH_KEYS.map(k => colorChip(ROLE_NAMES[k], D.finishOf(d, k), d.finishes[k] != null,
          v => api.edit(dd => { dd.finishes[k] = v; }), () => api.edit(dd => { delete dd.finishes[k]; }))))];
    }
    const isStyle = api.library.styles.some(s => s.id === app.designId);
    const scroll = panel.querySelector('.body')?.scrollTop ?? 0;
    panel.replaceChildren(...[
      el('datalist', { id: 'palette-colors' }, [...new Set(Object.values(d.palette.colors))].map(c => el('option', { value: c }))),
      el('header', {}, el('h2', {}, 'Redesign'), btn(I.undo, 'Undo (⌘Z)', api.undo), btn(I.redo, 'Redo (⇧⌘Z)', api.redo), btn(I.close, 'Close (B)', () => api.toggleRedesign(false), 'x')),
      el('nav', { class: 'tabs' }, [['room', 'In room'], ['furniture', 'Furniture'], ['art', 'Art'], ['colors', 'Colors']].map(([t, label]) =>
        el('button', { class: t === tab ? 'on' : '', onclick: () => { tab = t; renderPanel(); } }, label))),
      tab !== 'colors' ? el('div', { class: 'room-row' },
        el('select', { onchange: (e) => { e.target.blur(); api.goToRoom(e.target.value); } }, STOREY_NAMES.map((n, s) => el('optgroup', { label: n },
          ROOMS.filter(r => r.storey === s).map(r => el('option', { value: r.id, selected: r.id === app.room }, r.name))))),
        btn(I.target, 'Show this room', () => { api.setView('plan'); api.recentre(); })) : null,
      el('div', { class: 'body' }, body),
      el('footer', {},
        isStyle ? btn(I.reset, 'Throw away the changes to this style', api.resetStyle, api.library.edits[app.designId] ? '' : 'dim') : null,
        el('button', { class: 'primary', onclick: api.saveVersion, html: `${I.bookmark} Save version` }))].filter(Boolean));
    panel.querySelector('.body').scrollTop = scroll;
    if (app.selectedId) panel.querySelector('.item.on')?.scrollIntoView({ block: 'nearest' });
  }

  for (const e of ['design', 'select', 'room', 'library', 'view']) app.on(e, renderPanel);
  for (const e of ['room', 'view', 'storey', 'library', 'mode']) app.on(e, renderTop);
  for (const e of ['library', 'thumbs', 'design']) app.on(e, renderStrip);

  return { message, setTab(t) { tab = t; renderPanel(); }, refresh() { renderTop(); renderStrip(); renderPanel(); } };
}
