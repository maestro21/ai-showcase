// Collision world for walking and flying. Metres, y up. No three.js here, so the checks run it without a browser.
// A solid is an upright shape between y0 and y1. Its outline is one of:
//   box: [x0, z0, x1, z1]   turned: [x, z, half length, half width, angle]   round: [x, z, r]   ring: [[x, z], ...] with holes: [ring, ...]
// Optional: foot = stops only people on foot, stand: false = nobody can stand on it, off(x, z) = not there in this place, gone() = switched off now, grow = metres added around a ring.
export const STEP = .45, BODY = 1.85, REACH = .35; // highest step up, height and radius of the visitor
const EPS = 1e-6;
// is the visitor already inside of a body between y0 and y1 that he nearly touches from the side? hull: see controller.js. From above or below he is not: a head is as solid as a shoulder
export const inBody = (hull, d, y0, y1) => !!hull && d < 0 && hull.y0 < y1 - .02 && hull.y1 > y0 + .02;
export const boxSolid = (id, min, max, o) => ({ id, y0: min[1], y1: max[1], box: [min[0], min[2], max[0], max[2]], ...o });

export function inRing(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
function rectangle(x, z, x0, z0, x1, z1) {
  const dx = x < x0 ? x - x0 : x > x1 ? x - x1 : 0, dz = z < z0 ? z - z0 : z > z1 ? z - z1 : 0;
  if (dx || dz) { const d = Math.hypot(dx, dz); return [d, dx / d, dz / d]; }
  const a = x - x0, b = x1 - x, c = z - z0, e = z1 - z, m = Math.min(a, b, c, e);
  return m === a ? [-a, -1, 0] : m === b ? [-b, 1, 0] : m === c ? [-c, 0, -1] : [-e, 0, 1];
}
// distance to the outline, minus = inside, and the direction out of it
export function distance(s, x, z) {
  if (s.box) return rectangle(x, z, ...s.box);
  if (s.round) { const [cx, cz, r] = s.round, d = Math.hypot(x - cx, z - cz); return d < EPS ? [-r, 1, 0] : [d - r, (x - cx) / d, (z - cz) / d]; }
  if (s.turned) { const [cx, cz, l, w, a] = s.turned, c = Math.cos(a), n = Math.sin(a), dx = x - cx, dz = z - cz, [d, u, v] = rectangle(dx * c - dz * n, dx * n + dz * c, -l, -w, l, w); return [d, u * c + v * n, v * c - u * n]; }
  let best = Infinity, bx = 1, bz = 0; const g = s.grow || 0;
  for (const r of s.holes ? [s.ring, ...s.holes] : [s.ring]) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, az] = r[j], ex = r[i][0] - ax, ez = r[i][1] - az, l = ex * ex + ez * ez, k = l ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)) : 0, dx = x - ax - ex * k, dz = z - az - ez * k, d = Math.hypot(dx, dz);
    if (d < best) { best = d; if (d > EPS) { bx = dx / d; bz = dz / d; } else { const e = Math.sqrt(l) || 1; bx = ez / e; bz = -ex / e; } }
  }
  return within(s, x, z) ? [-best - g, -bx, -bz] : [best - g, bx, bz];
}
const within = (s, x, z) => inRing(x, z, s.ring) && !(s.holes || []).some(h => inRing(x, z, h));
function bounds(s) {
  if (s.box) return s.box; if (s.round) { const [x, z, r] = s.round; return [x - r, z - r, x + r, z + r]; }
  if (s.turned) { const [x, z, l, w, a] = s.turned, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)), u = l * c + w * n, v = l * n + w * c; return [x - u, z - v, x + u, z + v]; }
  const X = s.ring.map(p => p[0]), Z = s.ring.map(p => p[1]), g = s.grow || 0; return [Math.min(...X) - g, Math.min(...Z) - g, Math.max(...X) + g, Math.max(...Z) + g];
}
// where a ray enters the solid, or Infinity
const slab = (o, d, lo, hi) => Math.abs(d) < EPS ? (o < lo || o > hi ? [1, 0] : [-Infinity, Infinity]) : d > 0 ? [(lo - o) / d, (hi - o) / d] : [(hi - o) / d, (lo - o) / d];
export function enter(s, o, d) {
  let [t0, t1] = slab(o.y, d.y, s.y0, s.y1); t0 = Math.max(t0, 0); if (t0 > t1) return Infinity;
  const cut = (a, b) => { const p = Math.max(a, t0); return p <= Math.min(b, t1) ? p : Infinity; }, flat = (x, z, u, v, [x0, z0, x1, z1]) => { const a = slab(x, u, x0, x1), b = slab(z, v, z0, z1); return cut(Math.max(a[0], b[0]), Math.min(a[1], b[1])); };
  if (s.box) return flat(o.x, o.z, d.x, d.z, s.box);
  if (s.turned) { const [cx, cz, l, w, a] = s.turned, c = Math.cos(a), n = Math.sin(a), x = o.x - cx, z = o.z - cz; return flat(x * c - z * n, x * n + z * c, d.x * c - d.z * n, d.x * n + d.z * c, [-l, -w, l, w]); }
  if (s.round) { const [cx, cz, r] = s.round, x = o.x - cx, z = o.z - cz, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, c = x * x + z * z - r * r; if (a < EPS) return c <= 0 ? t0 : Infinity; const q = b * b - a * c; return q < 0 ? Infinity : cut((-b - Math.sqrt(q)) / a, (-b + Math.sqrt(q)) / a); }
  const at = []; for (const r of s.holes ? [s.ring, ...s.holes] : [s.ring]) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, az] = r[j], ex = r[i][0] - ax, ez = r[i][1] - az, q = d.x * ez - d.z * ex; if (Math.abs(q) < 1e-12) continue; const t = ((ax - o.x) * ez - (az - o.z) * ex) / q, k = ((ax - o.x) * d.z - (az - o.z) * d.x) / q; if (k >= 0 && k < 1) at.push(t);
  }
  if (!at.length) return within(s, o.x, o.z) ? t0 : Infinity; at.sort((a, b) => a - b); for (let i = 0; i + 1 < at.length; i += 2) { const t = cut(at[i], at[i + 1]); if (t < Infinity) return t; } return Infinity;
}

// ground(x, z) gives { y, why } for a place without solids: y = null means nobody can stand there and `why` tells the reason.
// low(x, z) gives the lowest level for flying. limit(x, y, z) gives a reason when the point is outside of the model.
export function createWorld(solids, { ground = () => ({ y: 0 }), low = null, limit = () => null, cell = 40 } = {}) {
  const grid = new Map(), key = (i, j) => i * 100003 + j, PAD = 1.2; let extra = null, there = null, turn = 0;
  // things that come and go around a point; asked again when the point is more than a metre away, so a jump knows who stands at the new place
  const live = (x, z) => { if (!extra) return []; if (!there || Math.abs(there.x - x) > 1 || Math.abs(there.z - z) > 1) there = { x, z, list: extra({ x, z }) }; return there.list; };
  const add = s => { const [x0, z0, x1, z1] = s.at = bounds(s); for (let i = Math.floor((x0 - PAD) / cell); i <= Math.floor((x1 + PAD) / cell); i++) for (let j = Math.floor((z0 - PAD) / cell); j <= Math.floor((z1 + PAD) / cell); j++) { const k = key(i, j); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(s); } };
  solids.forEach(add);
  function* near(x, z, r, foot) { const l = grid.get(key(Math.floor(x / cell), Math.floor(z / cell))); if (l) for (const s of l) { const a = s.at; if (x > a[0] - r && x < a[2] + r && z > a[1] - r && z < a[3] + r && (foot || !s.foot) && !s.off?.(x, z) && !s.gone?.()) yield s; } for (const s of live(x, z)) yield s; }
  const world = {
    solids, limit, low: low || ((x, z) => ground(x, z).y ?? 0),
    add(list) { for (const s of list) { solids.push(s); add(s); } },
    // things that come and go, like other visitors. find(p): solids within three metres around p, or null. Call it for every picture, the answer is kept until then
    setExtra(find) { extra = find; there = null; },
    // the highest top the feet can stand on: not more than one step above y
    support(x, z, y, step = STEP) {
      let best = null, on = null; const g = ground(x, z); if (g.y !== null && g.y <= y + step + EPS) { best = g.y; on = g; }
      for (const s of near(x, z, 0)) if (s.stand !== false && s.y1 <= y + step + EPS && (best === null || s.y1 > best) && distance(s, x, z)[0] <= 0) { best = s.y1; on = s; }
      return { y: best, on, why: best === null ? g.why || 'edge' : null };
    },
    // the nearest solid that a standing cylinder from y0 to y1 touches
    touch(x, z, y0, y1, r, foot = false) { let hit = null, d = r; for (const s of near(x, z, r, foot)) if (s.y0 < y1 - EPS && s.y1 > y0 + EPS) { const [q, nx, nz] = distance(s, x, z); if (q < d - EPS) { d = q; hit = { solid: s, d: q, nx, nz }; } } return hit; },
    // pushes the cylinder out of everything it touches, so it slides along walls of any direction. Returns null when there is no room.
    settle(x, z, y0, y1, r, foot = false) {
      let first = null; for (let k = 0; k < 6; k++) { const h = world.touch(x, z, y0, y1, r, foot); if (!h) return { x, z, hit: first }; first ??= h.solid; x += h.nx * (r - h.d + 1e-4); z += h.nz * (r - h.d + 1e-4); }
      return world.touch(x, z, y0, y1, r - .02, foot) ? null : { x, z, hit: first };
    },
    // a place where a visitor can stand, as close to x, z as possible; `from` is the height to look down from
    landing(x, z, from) {
      for (let ring = 0; ring <= 60; ring++) for (let i = 0, n = ring ? ring * 6 : 1; i < n; i++) {
        const a = i / n * 2 * Math.PI, d = ring * 4, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, s = world.support(px, pz, from, 0);
        if (s.y !== null && !limit(px, s.y, pz) && !world.touch(px, pz, s.y + STEP, s.y + BODY, ring ? REACH + .05 : REACH - .02, true)) return { x: px, y: s.y, z: pz };
      } return null;
    },
    // a free place for a flying visitor: the same point, else beside, else above
    clear(x, y, z, r = .6, h = .5) { for (let k = 0; k < 400; k++) { const s = world.settle(x, z, y - h, y + h, r); if (s && Math.hypot(s.x - x, s.z - z) < 12) return { x: s.x, y, z: s.z }; y += 2; } return { x, y, z }; },
    // what the line of sight meets first; d is a unit vector. skip(s): looks through this solid
    look(o, d, far = 3000, skip = null) {
      let best = far, hit = null; const q = ++turn, run = Math.hypot(d.x, d.z), n = Math.ceil(far * run / (cell / 2)) || 1;
      for (const s of live(o.x, o.z)) { if (skip?.(s)) continue; const t = enter(s, o, d); if (t < best) { best = t; hit = s; } }
      for (let i = 0; i <= n; i++) { const t = i / n * far; if (t - cell > best) break; const l = grid.get(key(Math.floor((o.x + d.x * t) / cell), Math.floor((o.z + d.z * t) / cell))); if (l) for (const s of l) { if (s.foot || s.look === q) continue; s.look = q; if (s.gone?.() || skip?.(s)) continue; const e = enter(s, o, d); if (e < best) { best = e; hit = s; } } }
      return hit && { solid: hit, t: best };
    },
  };
  return world;
}

// One small move on foot, p.y = feet. Returns the new place and what stopped the visitor.
export function walkStep(world, p, dx, dz, drop = .5) {
  const go = (dx, dz) => {
    const s = world.settle(p.x + dx, p.z + dz, p.y + STEP, p.y + BODY, REACH, true); if (!s) return { hit: { id: 'narrow' } };
    const why = world.limit(s.x, p.y, s.z); if (why) return { hit: { id: why } };
    const f = world.support(s.x, s.z, p.y); if (f.y === null || f.y < p.y - drop) return { hit: { id: f.why || 'edge' } };
    if (f.y > p.y + EPS && world.touch(s.x, s.z, f.y + STEP, f.y + BODY, REACH - .02, true)) return { hit: { id: 'narrow' } }; // no room for the head up there
    return { x: s.x, y: f.y, z: s.z, hit: s.hit };
  };
  const a = go(dx, dz); if (a.x !== undefined) return a;
  for (const [u, v] of [[dx, 0], [0, dz]]) if (u || v) { const b = go(u, v); if (b.x !== undefined) return { ...b, hit: a.hit }; } // slides along the edge
  return { x: p.x, y: p.y, z: p.z, hit: a.hit };
}
// One small move in the air, p.y = eye. ghost = through walls, but not through the ground and not out of the model.
export function flyStep(world, p, dx, dy, dz, { r = .6, h = .5, ghost = false } = {}) {
  let { x, y, z } = p, hit = null;
  for (const [u, v] of [[dx, dz], [dx, 0], [0, dz]]) { if (!u && !v) continue; const why = world.limit(x + u, y, z + v); if (why) { hit ??= { id: why }; continue; }
    const s = ghost ? { x: x + u, z: z + v, hit: null } : world.settle(x + u, z + v, y - h, y + h, r); if (!s) { hit ??= { id: 'narrow' }; break; }
    const low = world.low(s.x, s.z) + h; if (low > y + .6) { y = Math.min(low, y + Math.hypot(u, v) + .02); hit ??= { id: 'bank' }; break; } // climbs out of the river along its wall
    x = s.x; z = s.z; hit ??= s.hit; y = Math.max(y, low); break; }
  if (dy) {
    let to = y + dy; const low = world.low(x, z) + h, why = world.limit(x, to, z); if (why) { hit ??= { id: why }; to = y; } if (to < low) { to = low; hit ??= { id: 'floor' }; }
    const t = ghost ? null : world.touch(x, z, to - h, to + h, r - .02);
    if (t) { hit = t.solid; to = dy < 0 ? Math.min(y, t.solid.y1 + h) : Math.max(y, t.solid.y0 - h); if (Math.abs(to - y) > Math.abs(dy) + .01 || world.touch(x, z, to - h, to + h, r - .02)) to = y; }
    y = to;
  }
  return { x, y, z, hit };
}
