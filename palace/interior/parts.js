// Everything that stands in the foyer and in the covered front hall, as boxes in the axes of the foyer. No three.js here: the page and the checks use the same list.
import { buildBoxes } from '../exterior/foyer-model.js';
import { buildEntrance } from '../exterior/entrance-model.js';
const SKIN = .3; // granite on the outer face of the foyer wall, metres
// The covered front hall, colonnade and wings of the 1939 plan, moved into the axes of the foyer. They decide how much sun gets in.
function hallParts(D, E) {
  const { boxes: list, columns } = buildEntrance(E), y = E.values.floorY.v, z = E.values.foyerZ.v, part = (id, level, min, max, o) => ({ id: 'front.' + id, key: 'front', level, min, max, solid: min[1] < 1 && id !== 'terrace', look: 'granite', front: true, ...o });
  return [...list.filter(b => !['stairs', 'stairSide', 'sideSlot'].includes(b.id)).map(b => part(b.id, b.level, [b.min[0], b.min[1] - y, b.id === 'terrace' ? D.values.facadeOuterZ.v : b.min[2] - z], [b.max[0], b.max[1] - y - (b.id === 'terrace' ? .01 : 0), b.max[2] - z], b.id === 'terrace' ? { look: 'granitePaving' } : {})),
    ...columns.map(c => part('column', c.level, [c.x - c.r, c.y0 - y, c.z - c.r - z], [c.x + c.r, c.y1 - y, c.z + c.r - z], { look: 'column' }))];
}
// In hall mode the openings have no panes: doors or windows are unknown, and the way to the hall stays free. The outer face of the wall is granite, as outside.
function foyerParts(D, end, front) {
  const list = buildBoxes(D, end); if (front !== 'hall') return list;
  return list.filter(b => b.look !== 'glass').flatMap(b => {
    if (b.id === 'aisleCeiling' && b.max[2] > D.values.facadeInnerZ.v) return [{ ...b, max: [b.max[0], b.max[1], D.values.facadeInnerZ.v + .1] }];
    if (b.id !== 'facadePier') return [b];
    const cut = b.max[2] - SKIN; return [{ ...b, max: [b.max[0], b.max[1], cut] }, { ...b, id: 'front.foyerWall', key: 'front', front: true, look: 'granite', min: [b.min[0], b.min[1], cut] }];
  });
}
export const roomParts = (D, E, { end = 'portal', front = 'hall' } = {}) => [...foyerParts(D, end, front), ...(front === 'hall' ? hallParts(D, E) : [])];
// where the buttons of the page put the visitor: x, z, direction in degrees, look up in degrees. sheet: the place of the artist, see ../nav/editions.js
export const views = sheet => ({ entrance: [0, 13.8, 0, 2], perspective: [...sheet.eye, 90, 0], centre: [-20, 0, 90, 6], aisle: [-33, -13.9, 90, 4], windows: [-8, -7, 155, 5], end: [20, 0, 90, 8], out: [0, 2, 180, 7], hall: [-36, 28, 90, 5], colonnade: [0, 43.5, 0, 9] });
export const SPEEDS = { walk: { steps: [1.4, 2.2, 4, 7], start: 1 }, fly: { steps: [1.5, 3, 6, 12], start: 1 } };
