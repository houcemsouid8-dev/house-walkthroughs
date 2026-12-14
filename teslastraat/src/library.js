// The owner's library: shipped styles (never changed), edits to them, and saved versions.
// Pure: storage and fetch are passed in.
import { parse } from './design.js';
import { HOUSE } from './house.js';

export const KEY = `${HOUSE.id}.library.v1`;                                // one saved library per house
const clone = (o) => JSON.parse(JSON.stringify(o));

/** never throws; anything unreadable is skipped and named in `messages` */
export async function loadAll(storage, fetchJson, catalog) {
  const library = { styles: [], edits: {}, versions: [] }, messages = [];
  const take = (raw, what) => {
    const { design, skipped } = parse(raw, catalog);
    if (!design) messages.push(`${what}: ${skipped[0]}`); else messages.push(...skipped);
    return design;
  };

  let index = [];
  try { index = await fetchJson('designs/index.json'); } catch { messages.push('The shipped styles could not be loaded.'); }
  for (const id of Array.isArray(index) ? index : []) {
    try {
      const d = take(await fetchJson(`designs/${id}.json`), `Style "${id}"`);
      if (d) library.styles.push({ ...d, id });
    } catch { messages.push(`Style "${id}" could not be loaded.`); }
  }

  let saved = null;
  try {
    const text = storage.getItem(KEY);
    if (text) saved = JSON.parse(text);
  } catch { messages.push('Your saved designs could not be read; starting from the shipped styles.'); }
  if (saved && typeof saved === 'object') {
    for (const v of Array.isArray(saved.versions) ? saved.versions : []) {
      const d = take(v, 'A saved version');
      if (d) library.versions.push(d);
    }
    for (const [id, e] of Object.entries(saved.edits ?? {})) {
      const d = take(e, `Edits to "${id}"`);
      if (!d) continue;
      if (library.styles.some(s => s.id === id)) library.edits[id] = { ...d, id };
      else library.versions.push(d);                                   // its style no longer ships: keep the work
    }
  }
  return { library, messages };
}

/** writes the owner's work only; a full or blocked storage is reported, not thrown */
export function saveAll(storage, library) {
  try {
    storage.setItem(KEY, JSON.stringify({ edits: library.edits, versions: library.versions }));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Could not save in this browser (storage is full or blocked). Use Export to keep this design as a file.' };
  }
}

/** the design to work on: a style's edit, else a fresh copy of the style, else the saved version itself */
export function open(library, id) {
  if (library.edits[id]) return library.edits[id];
  const style = library.styles.find(s => s.id === id);
  if (style) return clone(style);
  return library.versions.find(v => v.id === id) ?? null;
}
