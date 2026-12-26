// The people of the outside page: standing visitors from the list of places, those who wait at the stops, sit in the garden or talk at the car park, and those who walk.
import { loadPeople, createCrowd } from '../../people/people.js'; import { FLAT } from './plan.js'; import { createWalkers, waiting } from './folk.js'; import { settle, bodySolid } from './life.js'; import { loadWalk, createWalkCrowd } from './walkers.js';
const ZONES = ['square', 'stairs', 'terrace', 'hall', 'foyer', 'stop', 'bench', 'cars'], INDOOR = { hall: .56, foyer: .8 }; // share of the light of the sky under a roof

// lift: how much higher the main floor is than in the list (outline of 1939). seat: moves the people on the benches of the foyer to its pylons. small: lighter pictures for a phone
export async function addVisitors(square, { city, world, lift = 0, seat, base = '../people/', small = false }) {
  const [data, walk] = await Promise.all([loadPeople(base, { small }), loadWalk(base, { small })]), { suns, lit } = square, info = Object.fromEntries(Object.entries(data.kinds).map(([k, v]) => [k, v.info])); seat?.(data.people);
  for (const q of waiting(square.plan, info)) { const i = info[q.kind]; data.people.push({ ...q, info: i, tint: i.tints[q.tint], height: i.height * q.scale, tall: (i.hi[1] - i.lo[1]) * q.scale, floor: FLAT }); } settle(data.people, { world, lift, suns, lit });
  const standing = createCrowd(data, { zones: ZONES, indoor: INDOOR, sun: true }), moving = createWalkers({ city, looks: walk.kinds, things: [...square.solids, ...data.people.filter(p => p.floor === FLAT && !p.info.sit).map(bodySolid)] });
  for (const w of moving.ways) w.sunny = Object.fromEntries(Object.keys(suns).map(s => [s, Array.from({ length: Math.ceil(w.line.length / 4) }, (_, i) => { const [x, z] = w.line.at(i * 4); return lit(x, FLAT, z, s); })]));
  square.people(standing, moving, createWalkCrowd(walk, moving, square.values)); return { standing, moving };
}
