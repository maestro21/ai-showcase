// What stops a visitor outside: the palace, its entrance with the foyer, houses, the Kremlin, bridges and the river.
// Axes of the exhibit in metres: 0, 0 is the centre of the Great Hall, +z goes out of the main front, y = 0 is the square. No three.js here.
import { boxSolid, createWorld, inRing } from './world.js';
import { buildBoxes } from '../exterior/foyer-model.js';
import { buildEntrance } from '../exterior/entrance-model.js';
import { TYPES, houses, place, slope, chimney, ATTIC, RISE, BALCONY } from '../exterior/city/houses.js';
import { MERLON, THICK, WALL, wallSides, crowned } from '../exterior/city/kremlin.js';
import { MASSING } from '../exterior/massing.js';
export { MASSING };
export const GROUND = -.1, EDGE = 2600, SKY = 1500; // level of the streets, where the model ends

export function palaceSolids({ boxes, rounds, rings }) {
  return [...boxes.map(([id, x0, x1, y0, y1, z0, z1]) => ({ id, what: 'palace', y0, y1, box: [x0, z0, x1, z1] })), ...rounds.map(([id, r, y0, y1]) => ({ id, what: 'palace', y0, y1, round: [0, 0, r] })), ...rings.map(([id, y0, y1, ring]) => ({ id, what: 'palace', y0, y1, ring }))];
}
// D: dimensions.json, E: entrance-dimensions.json. The doors or windows of the foyer front are unknown, so its openings stay free.
export function entranceSolids(D, E) {
  const { boxes, columns } = buildEntrance(E), F = E.values.floorY.v, Z = E.values.foyerZ.v, flat = new Set(['text', 'mosaic', 'emblem', 'floor']);
  return [...boxes.map(b => boxSolid(b.id, b.min, b.max, { what: /^stair/.test(b.id) ? 'stairs' : 'entrance' })), ...columns.map(c => ({ id: 'column', what: 'entrance', y0: c.y0, y1: c.y1, round: [c.x, c.z, c.r] })),
    ...buildBoxes(D, 'portal').filter(b => b.look !== 'glass' && !flat.has(b.id)).map(b => boxSolid(b.id, [b.min[0], b.min[1] + F, b.min[2] + Z], [b.max[0], b.max[1] + F, b.max[2] + Z], { what: 'foyer' })),
    { id: 'floor', what: 'foyer', y0: F - .4, y1: F, box: [-38.5, D.values.hallWallZ.v - 1.2 + Z, 38.5, D.values.facadeOuterZ.v + Z] }];
}
// Boxes around a fine mesh, here the statue: the cells its triangles pass, joined upwards. tri: nine numbers for each triangle.
export function shellSolids(tri, cell, o) {
  const columns = new Map(), at = v => Math.floor(v / cell);
  for (let i = 0; i < tri.length; i += 9) {
    const e = (a, b) => Math.hypot(tri[i + a] - tri[i + b], tri[i + a + 1] - tri[i + b + 1], tri[i + a + 2] - tri[i + b + 2]), n = Math.max(1, Math.ceil(Math.max(e(0, 3), e(3, 6), e(6, 0)) / cell * 2));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const [x, y, z] = [0, 1, 2].map(k => (tri[i + k] * (n - u - v) + tri[i + 3 + k] * u + tri[i + 6 + k] * v) / n), k = at(x) + ',' + at(z); let c = columns.get(k); if (!c) columns.set(k, c = new Set()); c.add(at(y)); }
  }
  const list = []; for (const [k, set] of columns) { const [i, j] = k.split(',').map(Number), ys = [...set].sort((a, b) => a - b); let from = ys[0]; ys.forEach((y, n) => { if (ys[n + 1] <= y + 2) return; list.push({ ...o, y0: from * cell, y1: (y + 1) * cell, box: [i * cell, j * cell, (i + 1) * cell, (j + 1) * cell] }); from = ys[n + 1]; }); } return list;
}

export const statueSolids = tri => shellSolids(tri, 2.5, { id: 'statue', what: 'statue' });

const small = (r, k) => { const c = r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]); return r.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); };
// walls up to the eaves; a sloped roof is a full block for its lower half and a half-size one above
function roofed(ring, holes, y0, eave, top, o) { const list = [{ ...o, y0, y1: eave + (top - eave) / 2, ring, holes: holes.length ? holes : undefined }]; if (top - eave > .5) list.push({ ...o, y0: eave + (top - eave) / 2, y1: top, ring: small(ring, .5) }); return list; }
const parts = (list, o) => list.flatMap(q => q.o.flatMap(r => roofed(r, (q.i || []).filter(h => inRing(...h[0], r)), GROUND + (q.m || 0), GROUND + q.h - (q.r ? q.rh : 0), GROUND + q.h, o)));
export function citySolids(C) {
  const list = [], turned = (x, z, l, w, a, y0, y1, o) => list.push({ ...o, y0, y1, turned: [x, z, l / 2, w / 2, a] });
  for (const q of houses(C)) { // walls, cornice, roof in steps, balconies, chimneys: the same numbers as the picture
    const o = { id: 'house', what: 'infill' }, T = TYPES[q.type], e = T.over, top = GROUND + q.h, roof = top + T.edge; turned(q.x, q.z, q.l, q.d, q.a, GROUND, top, o); turned(q.x, q.z, q.l + e * 2, q.d + e * 2, q.a, top, roof, o);
    if (q.type === 'classic') turned(q.x, q.z, q.l - ATTIC.back * 2, q.d - ATTIC.back * 2, q.a, roof, roof + ATTIC.high, o);
    if (q.type === 'old') for (let k = 0; k < 4; k++) turned(q.x, q.z, q.l + e * 2 - (slope(q) + e) * k / 2, (q.d + e * 2) * (1 - k / 4), q.a, roof + RISE * q.d * k / 4, roof + RISE * q.d * (k + 1) / 4, o);
    for (const [u, side, y] of q.balconies) turned(...place(q, u, side * (q.d + BALCONY.deep) / 2), BALCONY.half * 2, BALCONY.deep, q.a, GROUND + y, GROUND + y + BALCONY.high, o);
    for (const p of q.chimneys) { const k = chimney(q, p); turned(...place(q, k.u, k.v), k.wide, k.deep, q.a, GROUND + k.y0, GROUND + k.y1, o); }
  }
  for (const b of C.realBuildings.items) {
    if (!b.drawn) continue; const o = { id: b.id, what: 'real', ref: b };
    if (b.parts.length) list.push(...parts(b.parts, o)); else if (b.roof === 'gable') list.push(...roofed(b.outer[0], [], GROUND, GROUND + b.eaves, GROUND + b.height, o));
    else for (const r of b.outer) list.push({ ...o, y0: GROUND, y1: GROUND + b.height, ring: r, holes: b.inner.filter(h => inRing(...h[0], r)) });
  }
  // the merlons are one strip: the gaps between them are too narrow for a visitor
  for (const { x, z, l, a, out } of wallSides(C.kremlin)) { const o = { id: 'kremlinWall', what: 'kremlin' }, top = GROUND + C.kremlin.wallHeight, v = out * MERLON.out; turned(x, z, l, WALL, a, GROUND, top, o); turned(x + v * Math.sin(a), z + v * Math.cos(a), l, MERLON.deep, a, top, top + MERLON.high, o); }
  for (const q of C.kremlin.towers) { const o = { id: q.id, what: 'kremlin' }; const { parts: own, star } = crowned(q); if (star) { const { x, z, y, foot, span, radius } = star; turned(x, z, span, THICK, Math.atan2(x, z), GROUND + y - radius * .81, GROUND + y + radius, o); turned(x, z, .18, .18, 0, GROUND + foot, GROUND + y, o); } if (q.parts.length > 2) { list.push(...parts(own, o)); continue; } turned(q.x, q.z, q.w, q.w, q.a || 0, GROUND, GROUND + q.h * .81, o); turned(q.x, q.z, q.w / 2, q.w / 2, q.a || 0, GROUND + q.h * .81, GROUND + q.h, o); }
  const level = C.water.level, D = C.bridges.items, deck = (x, z, b, side) => { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) < b.length / 2 && Math.abs(dx * s + dz * c) < b.width / 2 + side; };
  for (const b of D) {
    const o = { id: 'bridge', what: 'bridge', ref: b }, c = Math.cos(b.angle), s = Math.sin(b.angle), at = (u, v) => [b.x + u * c + v * s, b.z - u * s + v * c]; turned(b.x, b.z, b.length, b.width, b.angle, -1.2, .2, o);
    for (const e of [-1, 1]) { turned(...at(0, e * (b.width / 2 - .3)), b.length, .6, b.angle, .2, 1.2, { ...o, stand: false }); turned(...at(e * b.length / 6, 0), 4, b.width - 4, b.angle, level - 1.2, 0, o); }
  }
  // a parapet on the banks keeps people on foot out of the river, except on the bridges
  const onDeck = (x, z) => D.some(b => deck(x, z, b, 0)); for (const r of C.water.rings) list.push({ id: 'river', what: 'river', foot: true, y0: level - 2, y1: 1, ring: r, grow: .6, off: onDeck });
  return list;
}
export const inWater = (C, x, z) => C.water.rings.some(r => inRing(x, z, r));

export function exteriorWorld({ D, E, city = null, massing = MASSING.current, statue = null, entrance = true }) {
  const list = [...palaceSolids(massing), ...(entrance ? entranceSolids(D, E) : [{ id: 'tier', what: 'entrance', y0: 0, y1: 45, box: [-55, 82, 55, 112.5] }]), ...(statue ? statueSolids(statue) : []), ...(city ? citySolids(city) : [])];
  const box = city && city.water.rings.map(r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))]), wet = (x, z) => city && box.some(([a, b, c, d], i) => x > a && x < c && z > b && z < d && inRing(x, z, city.water.rings[i]));
  return createWorld(list, { ground: (x, z) => wet(x, z) ? { y: null, why: 'river' } : { y: GROUND }, low: (x, z) => wet(x, z) ? city.water.level : GROUND, limit: (x, y, z) => x * x + z * z > EDGE * EDGE || y > SKY ? 'border' : null });
}

// what lies on the ground at a point: for the label under the middle of the picture
export function groundAt(C, x, z) {
  if (!C) return 'square'; if (inWater(C, x, z)) return 'river'; if (inRing(x, z, C.kremlin.wall)) return 'yard';
  const on = items => items.some(({ p, w }) => p.some((a, i) => { const b = p[i + 1]; if (!b) return false; const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z) < w / 2; }));
  return on(C.streets1935.items) ? 'newStreet' : inRing(x, z, C.square.p) ? 'square' : on(C.streetsToday.items) ? 'street' : 'ground';
}
