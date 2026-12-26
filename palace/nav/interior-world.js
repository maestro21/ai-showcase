// What stops a visitor in the foyer and in the covered hall. Axes of the foyer: y = 0 is the main floor, z goes to the front. No three.js here.
import { boxSolid, createWorld } from './world.js';
const FLAT = new Set(['floor', 'terrace', 'text', 'mosaic', 'emblem']); // the floor is a plain level, the others are thin plates on walls
export const HALL = { x: 52.7, z: 44.9 }; // where the covered hall opens to the outside: line of the wings and outer line of the colonnade
export function interiorWorld(boxes, D, hall = true, soffit = 20.8) {
  const solids = boxes.filter(b => !FLAT.has(b.id.replace('front.', ''))).map(b => {
    if (b.look === 'column') return { id: 'column', what: b, y0: b.min[1], y1: b.max[1], round: [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, (b.max[0] - b.min[0]) / 2] };
    const seat = b.id === 'bench'; return boxSolid(b.id, b.min, seat ? [b.max[0], b.max[1] + .5, b.max[2]] : b.max, { what: b, stand: seat ? false : undefined }); // nobody climbs on the benches
  });
  const V = D.values, L = V.length.v / 2 + 1, back = V.hallWallZ.v - 1.2, out = V.facadeOuterZ.v, top = V.height.v + V.wellDepth.v;
  // the shell of the model: also closed when walls let a flying visitor through
  const limit = (x, y, z) => (Math.abs(x) <= L && z >= back && z <= out + .3 && y <= top) || (hall && z >= out - 4.9 && z <= HALL.z + 1 && Math.abs(x) <= HALL.x + 1 && y <= soffit) ? null : 'shell';
  return createWorld(solids, { ground: (x, z) => ({ y: 0 }), limit, cell: 8 });
}
// the visitors of the exhibit around any point, for setExtra. hull: the space the guest fills now
export const peopleAround = (crowds, hull) => p => crowds.flatMap(c => c.solidsNear(p, hull).map(b => boxSolid('person', b.min, b.max, { stand: false })));
