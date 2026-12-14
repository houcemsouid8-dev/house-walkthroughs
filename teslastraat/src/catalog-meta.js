// What the furniture pieces are: names, sizes, where they go, colour slots.
// No three.js here, so tests and design.js can use it. Builders are in catalog.js.

const META = {};
const def = (category, type, name, place, w, d, h, slots, surfaceH) => {
  META[type] = {
    type, name, category, place, w, d, h, slots,
    blocks: place === 'floor' && h > 0.1,
    ...(surfaceH != null ? { surfaceH } : {}),
  };
};

// Seating
def('Seating', 'sofa-tufted', 'Tufted sofa', 'floor', 2.4, 1.0, 0.7, { seat: 'main' }, 0.42);
def('Seating', 'sofa-tufted-corner', 'Tufted corner', 'floor', 2.0, 2.0, 0.7, { seat: 'main' }, 0.42);
def('Seating', 'sofa-tufted-chaise', 'Tufted chaise', 'floor', 1.0, 1.7, 0.7, { seat: 'main' }, 0.42);
def('Seating', 'sofa-plain', 'Sofa', 'floor', 2.2, 0.95, 0.8, { seat: 'main', legs: 'wood' }, 0.44);
def('Seating', 'sofa-plain-chaise', 'Sofa chaise', 'floor', 1.0, 1.6, 0.8, { seat: 'main', legs: 'wood' }, 0.44);
def('Seating', 'armchair', 'Armchair', 'floor', 0.85, 0.85, 0.8, { seat: 'second', legs: 'wood' }, 0.42);
def('Seating', 'lounge-chair', 'Lounge chair', 'floor', 0.8, 0.9, 0.75, { seat: 'second' }, 0.38);
def('Seating', 'pouf', 'Pouf', 'floor', 0.6, 0.6, 0.4, { seat: 'textile' }, 0.4);
def('Seating', 'chair-upholstered', 'Upholstered chair', 'floor', 0.6, 0.58, 0.8, { seat: 'second', legs: 'wood' });
def('Seating', 'chair-wood', 'Wooden chair', 'floor', 0.45, 0.48, 0.82, { frame: 'wood' });
def('Seating', 'stool-bar', 'Bar stool', 'floor', 0.42, 0.36, 0.68, { frame: 'wood' });
def('Seating', 'bench', 'Bench', 'floor', 1.4, 0.4, 0.45, { frame: 'wood' }, 0.45);
// Tables
def('Tables', 'table-freeform', 'Freeform dining table', 'floor', 2.8, 1.15, 0.76, { top: 'textile', base: 'textile' }, 0.76);
def('Tables', 'table-rect', 'Dining table', 'floor', 2.2, 1.0, 0.76, { top: 'wood', legs: 'wood' }, 0.76);
def('Tables', 'table-round', 'Round table', 'floor', 1.3, 1.3, 0.76, { top: 'wood', base: 'metal' }, 0.76);
def('Tables', 'coffee-slab', 'Low slab table', 'floor', 1.6, 0.8, 0.3, { top: 'wood' }, 0.3);
def('Tables', 'coffee-round', 'Round coffee table', 'floor', 0.9, 0.9, 0.38, { top: 'wood', legs: 'metal' }, 0.38);
def('Tables', 'side-table', 'Side table', 'floor', 0.45, 0.45, 0.5, { top: 'wood' }, 0.5);
def('Tables', 'console', 'Console', 'floor', 1.6, 0.4, 0.8, { frame: 'wood' }, 0.8);
def('Tables', 'desk', 'Desk', 'floor', 1.8, 0.9, 0.75, { top: 'textile', legs: 'textile' }, 0.75);
def('Tables', 'desk-small', 'Small desk', 'floor', 1.0, 0.5, 0.75, { top: 'textile', legs: 'textile' }, 0.75);
// Storage
def('Storage', 'sideboard', 'Sideboard', 'floor', 2.4, 0.45, 0.6, { body: 'textile' }, 0.6);
def('Storage', 'shelving-open', 'Open shelving', 'floor', 1.6, 0.35, 1.9, { frame: 'wood' }, 0.95);
def('Storage', 'bookcase', 'Bookcase', 'floor', 1.0, 0.32, 2.0, { body: 'wood' });
def('Storage', 'wardrobe', 'Wardrobe', 'floor', 1.2, 0.6, 2.2, { body: 'textile' });
def('Storage', 'wall-shelf', 'Wall shelf', 'wall', 1.6, 0.25, 0.05, { shelf: 'wood' }, 0.05);
// Beds
def('Beds', 'bed-double', 'Double bed', 'floor', 1.8, 2.1, 0.9, { frame: 'wood', bedding: 'textile', cover: 'second' }, 0.55);
def('Beds', 'bed-single', 'Single bed', 'floor', 0.9, 2.1, 0.9, { frame: 'wood', bedding: 'textile', cover: 'second' }, 0.55);
def('Beds', 'bedside', 'Bedside table', 'floor', 0.45, 0.4, 0.5, { body: 'wood' }, 0.5);
def('Beds', 'bathtub', 'Freestanding bath', 'floor', 1.8, 0.8, 0.9, { body: 'textile' });
// Lighting
def('Lighting', 'pendant-lantern', 'Paper lantern', 'ceiling', 0.8, 0.8, 0.75, { shade: 'textile' });
def('Lighting', 'pendant-rattan', 'Rattan pendant', 'ceiling', 0.7, 0.7, 0.45, { shade: 'wood' });
def('Lighting', 'pendant-cluster', 'Cluster pendant', 'ceiling', 0.7, 0.7, 0.9, { shade: 'second' });
def('Lighting', 'lamp-floor', 'Floor lamp', 'floor', 0.45, 0.45, 1.5, { shade: 'textile', stand: 'metal' });
def('Lighting', 'lamp-table', 'Table lamp', 'surface', 0.3, 0.3, 0.5, { shade: 'textile', base: 'accent' });
def('Lighting', 'sconce', 'Wall light', 'wall', 0.12, 0.15, 0.22, { body: 'metal' });
// Soft and decor
def('Decor', 'rug-rect', 'Rug', 'floor', 3.0, 2.0, 0.02, { field: 'textile', border: 'second' });
def('Decor', 'rug-round', 'Round rug', 'floor', 2.0, 2.0, 0.02, { field: 'textile', border: 'second' });
def('Decor', 'rug-hide', 'Shaggy hide', 'floor', 1.6, 1.1, 0.04, { pile: 'main' });
def('Decor', 'cushion', 'Cushion', 'surface', 0.45, 0.45, 0.15, { cover: 'accent' });
def('Decor', 'throw', 'Throw', 'surface', 0.9, 0.6, 0.06, { cover: 'second' });
def('Decor', 'basket', 'Basket', 'floor', 0.5, 0.5, 0.45, { weave: 'wood' });
def('Decor', 'vase', 'Vase', 'surface', 0.25, 0.25, 0.4, { body: 'accent' });
def('Decor', 'vase-branch', 'Vase with branch', 'surface', 0.7, 0.7, 1.3, { body: 'accent', branch: 'main' });
def('Decor', 'plant-small', 'Small plant', 'surface', 0.3, 0.3, 0.4, { pot: 'textile' });
def('Decor', 'plant-tall', 'Tall plant', 'floor', 0.75, 0.75, 1.9, { pot: 'textile' });
def('Decor', 'bowl', 'Bowl', 'surface', 0.35, 0.35, 0.12, { body: 'second' });
def('Decor', 'candles', 'Candle holder', 'surface', 0.25, 0.1, 0.35, { body: 'metal' });
// Wall
def('Wall', 'art', 'Artwork', 'wall', 1.0, 0.04, 1.0, { frame: 'wood', a: 'main', b: 'second', c: 'accent', ground: 'textile' });
def('Wall', 'mirror', 'Mirror', 'wall', 0.8, 0.04, 1.2, { frame: 'wood' });
def('Wall', 'tv', 'TV', 'wall', 1.2, 0.05, 0.7, { body: 'metal' });
def('Wall', 'curtain', 'Curtain', 'wall', 1.6, 0.12, 2.4, { cloth: 'textile' });
def('Wall', 'blind-roman', 'Roman blind', 'wall', 1.6, 0.06, 0.6, { cloth: 'textile' });

// small things block nothing even when they sit on the floor
for (const t of ['basket']) META[t].blocks = false;

export const CATALOG_META = META;
export const CATEGORIES = ['Seating', 'Tables', 'Storage', 'Beds', 'Lighting', 'Decor', 'Wall'];
export const ART_SIZES = { s: 0.5, m: 1.0, l: 1.5 };

/** Built-in artworks: generated abstracts. Names are our own. */
export const ARTWORKS = [
  ['dune', 'Dune', 'arches'], ['harbour', 'Harbour', 'bands'], ['still-noon', 'Still Noon', 'circles'],
  ['orchard', 'Orchard', 'leaves'], ['ember', 'Ember', 'blocks'], ['tide', 'Tide', 'bands'],
  ['meridian', 'Meridian', 'circles'], ['loam', 'Loam', 'blocks'], ['quiet-hour', 'Quiet Hour', 'arches'],
  ['kiln', 'Kiln', 'arches'], ['field-notes', 'Field Notes', 'leaves'], ['low-sun', 'Low Sun', 'bands'],
].map(([id, name, style], i) => ({ id, name, style, seed: 1000 + i * 97 }));

/** footprint size of an item (art has sizes) */
export function sizeOf(item) {
  const m = META[item.type];
  if (item.type !== 'art') return { w: m.w, d: m.d, h: m.h };
  const s = ART_SIZES[item.size ?? 'm'], aspect = item.aspect ?? 1;
  return aspect >= 1 ? { w: s, d: m.d, h: s / aspect } : { w: s * aspect, d: m.d, h: s };
}
