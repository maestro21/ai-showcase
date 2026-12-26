// Everything on the square that can stand in the way of a visitor, and what takes notice of him. No three.js here: the page and checks/street.mjs run the same code.
import { FLAT, ROAD, EAST, LAWNS, GROVES, FORECOURT, middle, squareSolids } from './plan.js'; import { SPEC } from './vehicles.js'; import { createTraffic, carSolid } from './drive.js'; import { enter, inBody, REACH } from '../../nav/world.js';
const BIG = new Set(['palace', 'entrance', 'foyer', 'statue', 'infill', 'real', 'kremlin']); // what is big enough to put a whole car in the shade
const inside = ([a, b, c, d], x, z) => x > a && x < c && z > b && z < d;
const WIDE = .22; // half width of a standing person
export const bodySolid = p => ({ id: 'person', what: 'person', y0: p.floor ?? p.y, y1: (p.floor ?? p.y) + p.tall, round: [p.x, p.z, WIDE], stand: false });
// does the sun reach a place? suns: { day, dusk }, unit vectors to the sun
export const sunlight = (world, suns) => (x, y, z, name) => !world.look({ x, y: y + .5, z }, suns[name], 900, s => !BIG.has(s.what));

// Puts the people of the list on the floor of this outline. lift: how much higher the main floor is than in the list. A shadow is pressed flat, so the ground under all of it must be flat and sunny.
export function settle(people, { world, lift = 0, suns, lit }) {
  for (const p of people) { p.floor ??= p.y + (p.info.sit ? p.info.lo[1] * p.scale : 0); const old = p.sun && (!lift || p.zone === 'square'); if (lift && !['square', 'stop', 'bench', 'cars'].includes(p.zone)) { const y = p.zone === 'stairs' ? world.support(p.x, p.z, p.floor + lift + .3, 0).y : p.floor + lift; p.y += y - p.floor; p.floor = y; } if (old) continue;
    p.sun = Object.fromEntries(Object.entries(suns).map(([s, d]) => { if (!lit(p.x, p.floor, p.z, s)) return [s, 0]; for (let t = .1; t < 1.01; t += .15) { const k = p.height * t / d.y, y = world.support(p.x - d.x * k, p.z - d.z * k, p.floor + .3, 0).y; if (y === null || Math.abs(y - p.floor) > .004) return [s, 0]; } return [s, 1]; })); } return people;
}

export function createLife({ plan, shown = () => true }) {
  const traffic = createTraffic(), gone = () => !shown(), solids = [...squareSolids(plan), ...plan.cars.map(c => carSolid(c.kind, c.x, FLAT, c.z, c.turn))].map(s => Object.assign(s, { gone })); let standing = [], walkers = null;
  return { traffic, solids, get walkers() { return walkers; }, get standing() { return standing; },
    people(list, moving) { standing = list; walkers = moving; },
    // guest: feet of the visitor { x, y, z, wide }, or null when nobody is there. wide: half of his width, more in the air
    update(dt, guest) { if (!shown()) return; traffic.update(dt, guest, walkers?.onRoad ?? []); walkers?.update(dt, traffic, guest, traffic.all); },
    // bodies and vehicles around a point p. self: hull of the visitor now; if he is already inside of a body he can step out of it, all others are walls
    solidsNear(p, self = null) { return shown() ? [...traffic.solidsNear(p), ...(walkers?.solidsNear(p, self) ?? []), ...standing.filter(q => Math.abs(q.x - p.x) < 4 && Math.abs(q.z - p.z) < 4 && !inBody(self, self && Math.hypot(q.x - self.x, q.z - self.z) - REACH - WIDE + .03, q.floor, q.floor + q.tall)).map(bodySolid)] : []; },
    // name of the ground at a point, for the label
    under(x, z) { if (!shown()) return null; const [s, d] = middle.near(x, z); if (d < ROAD.half && s > 1 && s < middle.length - 1 || Math.abs(x - EAST.x) < EAST.half && z > EAST.z0 && z < EAST.z1) return 'roadway'; if (LAWNS.some(q => inside(q, x, z)) || GROVES.some(q => inside(q, x, z)) || inside([-100, 412.5, 100, 591], x, z)) return 'garden'; return inside(FORECOURT.field, x, z) ? 'forecourt' : null; },
    // what moves under the middle of the picture: { t, what, ref }. hitStanding: see people.js
    hit(o, d, far, hitStanding) { if (!shown()) return null; let t = far, best = null; for (const s of traffic.solidsNear(o, 900)) { const e = enter(s, o, d); if (e < t) { t = e; best = { t, what: 'vehicle', ref: s.ref }; } } const w = walkers?.hit(o, d, Math.min(t, 160)); if (w) { t = w.t; best = { t, what: 'person' }; } const c = hitStanding?.(o, d, Math.min(t, 160)); if (c) best = { t: Math.hypot(c.x - o.x, c.z - o.z) / (Math.hypot(d.x, d.z) || 1), what: 'person' }; return best; },
  };
}
