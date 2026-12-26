// Plan of the square before the main entrance, in the axes of the exhibit: metres, 0, 0 is the centre of the Great Hall, +z goes out of the main front.
// The layout is ours. What the authors of 1939 wrote: an open square with monuments and greenery before the entrance, a wide avenue that runs into it from the Kremlin side,
// stairs down to the river, trolleybuses and car parks. Tram "A" really ran past this place (Volkhonka, Bolshoy Kamenny bridge), here its line is moved to the edge of the new square.
// No three.js here: the page, the collisions and the checks read the same lists.
export const FLAT = -.1, DECK = .2; // level of the streets and of the bridges
export const ROAD = { half: 9, tram: 1.65, lane: 5.1, park: 7.95, turn: 16.35 }; // from the middle line: kerb, tram track, driving lane, parked cars; how much wider the loops at both ends are
const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, lerp = (a, b, k) => a + (b - a) * k, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
export function random(seed) { let s = seed; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// corners [x, z, radius] to a line of close points with round bends
export function bend(corners, step = 1) {
  const out = [], put = p => { const q = out.at(-1); if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-6) out.push(p); };
  corners.forEach(([x, z, r], i) => {
    const a = corners[i - 1], b = corners[i + 1]; if (!a || !b || !r) return put([x, z]);
    const u = unit(x - a[0], z - a[1]), v = unit(b[0] - x, b[1] - z), turn = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), side = Math.sign(u[0] * v[1] - u[1] * v[0]) || 1, t = r * Math.tan(turn / 2), sx = x - u[0] * t, sz = z - u[1] * t, cx = sx - side * u[1] * r, cz = sz + side * u[0] * r, n = Math.max(1, Math.ceil(r * turn / step));
    for (let k = 0; k <= n; k++) { const q = side * turn * k / n, c = Math.cos(q), s = Math.sin(q); put([cx + (sx - cx) * c - (sz - cz) * s, cz + (sx - cx) * s + (sz - cz) * c]); }
  }); return out;
}
// a line that can be asked for the place and the direction at s metres from its start; right hand of the direction (tx, tz) is (-tz, tx)
export function track(points, closed = false) {
  const p = closed ? [...points, points[0]] : points, at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const length = at.at(-1);
  const parts = []; for (let i = 0; i + 1 < p.length; i += 48) { const q = p.slice(i, i + 49), X = q.map(v => v[0]), Z = q.map(v => v[1]); parts.push([i, Math.min(i + 48, p.length - 1), Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]); } // boxes around pieces of the line, for a quick search
  const find = s => { let a = 0, b = p.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (at[m] <= s) a = m; else b = m - 1; } return a; }, wrap = s => closed ? ((s % length) + length) % length : Math.max(0, Math.min(length, s));
  return { length, closed, points: p,
    at(s) { s = wrap(s); const i = find(s), a = p[i], b = p[i + 1], l = at[i + 1] - at[i] || 1, k = (s - at[i]) / l; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), (b[0] - a[0]) / l, (b[1] - a[1]) / l]; },
    // the nearest place on the line: [s, distance, side], side > 0 = on the right hand
    near(x, z) { let best = [0, Infinity, 1]; const order = parts.map(q => [Math.hypot(Math.max(q[2] - x, 0, x - q[4]), Math.max(q[3] - z, 0, z - q[5])), q]).sort((a, b) => a[0] - b[0]); for (const [far, q] of order) { if (far >= best[1]) break; for (let i = q[0]; i < q[1]; i++) { const [ax, az] = p[i], ex = p[i + 1][0] - ax, ez = p[i + 1][1] - az, l = ex * ex + ez * ez; if (!l) continue; const k = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)), d = Math.hypot(x - ax - ex * k, z - az - ez * k); if (d < best[1]) best = [at[i] + k * Math.sqrt(l), d, Math.sign(ex * (z - az) - ez * (x - ax)) || 1]; } } return best; } };
}
export const beside = (line, s, o) => { const [x, z, tx, tz] = line.at(s); return [x - tz * o, z + tx * o]; };

// ---- the one road with traffic: boulevard - side of the square - before the forecourt - Bolshoy Kamenny bridge - the other bank. It ends in a loop on both sides, far behind the houses.
const BRIDGE = { x: -227.6, z: 452.5, length: 131, width: 30, angle: 2.545 }; // bridge-kamenny in city.json
export const CORNERS = [[596, 550], [536.8, 380.1, 400], [431.4, 78, 55], [222, 78, 32], [222, 396, 32], [-112, 396, 26], [-112, 531, 26], [-281.8, 415.8, 160], [-425, 290]];
export const middle = track(bend(CORNERS));
// Vehicles drive on the right. A lane goes there on one side, turns at the end and comes back on the other side.
export function lane(o, { ends = true } = {}) {
  const L = middle.length, wide = s => o + (ends ? ROAD.turn * (ease((s - L + 62) / 58) + ease((62 - s) / 58)) : 0), out = [], n = Math.ceil(L), R = wide(L);
  const arc = (s, sign) => { const [x, z, tx, tz] = middle.at(s), m = Math.ceil(Math.PI * R); for (let k = 1; k < m; k++) { const a = Math.PI * k / m, c = Math.cos(a) * R * sign, f = Math.sin(a) * R * sign; out.push([x - tz * c + tx * f, z + tx * c + tz * f]); } };
  for (let i = 0; i <= n; i++) out.push(beside(middle, L * i / n, wide(L * i / n))); arc(L, 1); for (let i = n; i >= 0; i--) out.push(beside(middle, L * i / n, -wide(L * i / n))); arc(0, -1); return track(out, true);
}
export const lanes = { tram: lane(ROAD.tram), car: lane(ROAD.lane) };
// height of the road: flat, a ramp of 8 m, the bridge
export function height(x, z) { const c = Math.cos(BRIDGE.angle), s = Math.sin(BRIDGE.angle), dx = x - BRIDGE.x, dz = z - BRIDGE.z, u = Math.abs(dx * c - dz * s) - BRIDGE.length / 2, v = Math.abs(dx * s + dz * c); return v > BRIDGE.width / 2 || u > 8 ? FLAT : u < 0 ? DECK + .015 : lerp(DECK + .015, FLAT, u / 8); }
export const onBridge = (x, z, more = 0) => { const c = Math.cos(BRIDGE.angle), s = Math.sin(BRIDGE.angle), dx = x - BRIDGE.x, dz = z - BRIDGE.z; return Math.abs(dx * c - dz * s) < BRIDGE.length / 2 + more && Math.abs(dx * s + dz * c) < BRIDGE.width / 2; };

// ---- places along the road, found by a point near them
const s0 = (x, z) => middle.near(x, z)[0], laneAt = (l, x, z) => lanes[l].near(x, z)[0];
export const CROSSING = { x: 0, z: 396, half: 4 }; // people cross here, from the forecourt to the garden
export const SIGNAL = { cycle: 80, walk: 22, clear: 9 }; // seconds: whole turn, green for people, time to leave the road
export const STOPS = { // the middle of the vehicle stands here; seconds: how long
  tram: [{ s: laneAt('tram', -27, 396 - ROAD.tram), time: 18 }, { s: laneAt('tram', 27, 396 + ROAD.tram), time: 18 }, { s: laneAt('tram', 480, 215), time: 12 }, { s: laneAt('tram', 500, 260), time: 12 }],
  trolleybus: [{ s: laneAt('car', -42, 396 - ROAD.lane), time: 13 }, { s: laneAt('car', 42, 396 + ROAD.lane), time: 13 }],
};
export const LINES = { // where the front of a vehicle waits when people cross
  tram: [laneAt('tram', 5.4, 396 - ROAD.tram), laneAt('tram', -5.4, 396 + ROAD.tram)], car: [laneAt('car', 5.4, 396 - ROAD.lane), laneAt('car', -5.4, 396 + ROAD.lane)] };

// ---- flat areas: [x0, z0, x1, z1]
export const EAST = { x: 112, half: 6, z0: 396 + ROAD.half, z1: 604 }; // a quiet road from the avenue
export const FORECOURT = { alley: [-50, 242.5, 50, 386], field: [-116, 242.5, 212, 386] }; // the light middle and the whole paved field
export const BASIN = { box: [-9, 478, 9, 526], rim: .45 };
export const LAWNS = [-1, 1].flatMap(s => [[8.5, 420, 72, 466], [17.5, 474, 72, 530], [8.5, 538, 72, 584]].map(([a, b, c, d]) => s > 0 ? [a, b, c, d] : [-c, b, -a, d]));
export const GROVES = [[128, 420, 238, 500], [128, 508, 238, 578], [152, 256, 200, 372]];
export const BEDS = LAWNS.map(([a, b, c, d]) => a > 0 ? [a + 1, b + 1, a + 4, d - 1] : [c - 4, b + 1, c - 1, d - 1]); // flowers along the middle path
export const CARPARK = { box: [138, 112, 206, 232], rows: [147, 153.8, 171, 177.8, 195, 201.8] };

// ---- things that stand on the square. Every list: [x, z, ...]
const cut = (from, to, step, skip = () => false) => { const out = [], n = Math.round((to - from) / step); for (let i = 0; i <= n; i++) { const v = lerp(from, to, n ? i / n : 0); if (!skip(v)) out.push(v); } return out; };
export function bankX(rings, z) { let best = -1e9; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z)) { const x = r[j][0] + (r[i][0] - r[j][0]) * (z - r[j][1]) / (r[i][1] - r[j][1]); if (x < -60 && x > best) best = x; } return best; }
// city: city.json. floor: level of the main floor, the stairs and the terrace depend on it
export function buildPlan(city, floor = 7) {
  const rnd = random(1939), L = middle.length, near = (x, z) => middle.near(x, z), free = (x, z, r) => { const [s, d] = near(x, z); return d > ROAD.half + r || (s < 1 || s > L - 1) && d > ROAD.half + r; };
  // flags: two rows beside the alley, three on each side block of the stairs, long cloths on the front of both wings
  const flags = []; for (const s of [-1, 1]) { cut(262, 370, 18).forEach((z, i) => flags.push({ x: s * 58, z, y: FLAT, pole: 12, size: [4, 2], state: (i + (s > 0 ? 1 : 0)) % 2 === 0 })); [56, 65, 74].forEach((x, i) => flags.push({ x: s * x, z: 236.5, y: floor, pole: 10, size: [3.6, 1.8], state: i === 1 })); }
  const banners = []; for (const s of [-1, 1]) for (const x of [57.4, 73.25]) banners.push({ x: s * x, z: 174.4 + .32, top: floor + 19.2, size: [3, 15] });
  // lamps: posts along the road carry the wires too, higher ones with globes stand on the forecourt
  const gap = (x, z) => Math.abs(x) < 9 && Math.abs(z - 396) < 14 || Math.abs(x - EAST.x) < 9 && z > 396, posts = [];
  for (const side of [-1, 1]) for (const s of cut(72, L - 72, 32)) { const [x, z] = beside(middle, s, side * (ROAD.half + .9)), [, , tx, tz] = middle.at(s); posts.push({ side, x, z, y: onBridge(x, z) ? DECK : FLAT, turn: Math.atan2(side * tz, -side * tx) }); }
  for (const e of [0, L]) { const [x, z, tx, tz] = middle.at(e), k = e ? 1 : -1, R = ROAD.lane + ROAD.turn + 4; for (const a of [-1.45, -.75, 0, .75, 1.45]) { const u = Math.cos(a) * k, v = Math.sin(a), nx = tx * u - tz * v, nz = tz * u + tx * v; posts.push({ side: 0, x: x + nx * R, z: z + nz * R, y: FLAT, turn: Math.atan2(-nx, -nz) }); } } // around the loops
  for (const p of posts) if (gap(p.x, p.z)) { const d = p.x < 60 ? (p.x < 0 ? -10 : 10) : p.x < EAST.x ? EAST.x - 10 : EAST.x + 10; p.x = d; }
  const lamps = []; for (const s of [-1, 1]) for (const z of cut(271, 361, 18)) lamps.push({ x: s * 58, z }); for (const z of cut(256, 376, 24)) lamps.push({ x: 128, z }, { x: 206, z }); for (const z of cut(424, 580, 26)) for (const s of [-1, 1]) lamps.push({ x: s * 78, z }); for (const x of [150.4, 174.4, 198.4]) for (const z of cut(114.5, 231.5, 39)) lamps.push({ x, z });
  const low = []; for (const z of [429, 441.8, 453.8, 466, 479.5, 491.8, 503.8, 515.8, 528, 541, 553.8, 565.8, 577.5]) for (const s of [-1, 1]) low.push({ x: s * (z > 470 && z < 534 ? 16.2 : 7.2), z }); // small lamps of the garden
  // trees
  const trees = [], tree = (x, z, size = 1) => trees.push({ x: x + (rnd() - .5) * .5, z: z + (rnd() - .5) * .5, size: size * (.88 + rnd() * .24), turn: rnd() * 6.28, tone: rnd() });
  for (const z of cut(252, 380, 8)) tree(bankX(city.water.rings, z) + 10.5, z, .95);
  for (const z of cut(112, 372, 9)) { tree(222 - 13.6, z); tree(222 + 13.6, z); }
  for (const x of cut(-84, 200, 9.2, x => Math.abs(x) < 13 || Math.abs(x - EAST.x) < 13)) tree(x, 396 + 13.8);
  for (const z of cut(427, 583, 9)) for (const s of [-1, 1]) for (const x of [84, 94]) tree(s * x, z);
  for (const [a, b, c, d] of GROVES) for (const x of cut(a + 5, c - 5, 12)) for (const z of cut(b + 5, d - 5, 12)) tree(x + (rnd() - .5) * 5, z + (rnd() - .5) * 5, 1.05);
  const end = s0(444, 115); for (const o of [-26, -16.5, 16.5, 26]) for (const s of cut(76, end - 6, 9)) tree(...beside(middle, s, o), 1.1);
  // benches of the garden look at the middle path; people sit on some of them
  const benches = []; for (const z of [434, 446, 458, 484, 496, 508, 520, 546, 558, 570]) for (const s of [-1, 1]) benches.push({ x: s * (z > 470 && z < 534 ? 16.3 : 7.3), z: z + 1.8, turn: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  // traffic lights and signs of the stops
  const signals = []; for (const s of [-1, 1]) for (const e of [-1, 1]) signals.push({ x: s * 5.6, z: 396 + e * (ROAD.half + .55), turn: s < 0 ? Math.PI / 2 : -Math.PI / 2, faces: s * e }); // the head looks at the drivers who come from outside
  const stops = [{ x: -33.5, z: 396 - ROAD.half - .7, what: 'tram' }, { x: 33.5, z: 396 + ROAD.half + .7, what: 'tram' }, { x: -47, z: 396 - ROAD.half - .7, what: 'trolleybus' }, { x: 47, z: 396 + ROAD.half + .7, what: 'trolleybus' }];
  // standing cars: along the road, on the quiet road, in the car park
  const cars = [], kinds = ['gazM1', 'gazM1', 'gazM1', 'zis101', 'gazAA'], put = (x, z, turn, kind = kinds[Math.floor(rnd() * 4.35)]) => cars.push({ kind, x: x + (rnd() - .5) * .16, z: z + (rnd() - .5) * .3, turn: turn + (rnd() - .5) * .03, tone: rnd() });
  for (const x of [62, 69, 76.2, 84, 98]) put(x, 396 - ROAD.park, -Math.PI / 2); for (const x of [-66, -73.4, 71, 79]) put(x, 396 + ROAD.park, Math.PI / 2); for (const z of cut(432, 592, 7.6)) { if (rnd() < .5) put(EAST.x + 4.9, z, 0); if (rnd() < .4) put(EAST.x - 4.9, z, Math.PI); }
  CARPARK.rows.forEach((x, i) => { for (const z of cut(116, 228, 3)) if (rnd() < .42 && ![114.5, 153.5, 192.5, 231.5].some(q => Math.abs(q - z) < 1.6)) put(x, z, i % 2 ? -Math.PI / 2 : Math.PI / 2, kinds[Math.floor(rnd() * 4)]); });
  return { flags, banners, posts, lamps, low, trees: trees.filter(t => free(t.x, t.z, 2.2)), benches, signals, stops, cars };
}
// kerbs: lines of points along the edges of the roads, open at the crossing and where the quiet road begins
export function kerbs() {
  const from = s0(392, 78), to = s0(-165, 495), out = [], run = (side, a, b) => { const l = []; for (const s of cut(a, b, 2)) l.push(beside(middle, s, side * ROAD.half)); out.push(l); }, mid = s0(0, 396), east = s0(EAST.x, 396);
  run(1, from, mid - 5); run(1, mid + 5, to); run(-1, from, east - EAST.half - 2); run(-1, east + EAST.half + 2, mid - 5); run(-1, mid + 5, to);
  for (const s of [-1, 1]) out.push([[EAST.x + s * EAST.half, EAST.z0 + 2], [EAST.x + s * EAST.half, EAST.z1]]); return out;
}

// ---- what stops a visitor. what: the name for the label
export function squareSolids(plan) {
  const list = [], round = (what, q, r, h, y = FLAT, o = {}) => list.push({ id: what, what, y0: y, y1: y + h, round: [q.x, q.z, r], stand: false, ...o }), box = (what, x0, z0, x1, z1, h, y = FLAT, o = {}) => list.push({ id: what, what, y0: y, y1: y + h, box: [x0, z0, x1, z1], ...o });
  for (const f of plan.flags) round('flag', f, .16, f.pole, f.y, { ref: { state: f.state } }); for (const p of plan.posts) round('lamp', p, .16, 8, p.y); for (const p of plan.lamps) round('lamp', p, .22, 6.2); for (const p of plan.low) round('lamp', p, .12, 3.4); for (const t of plan.trees) round('tree', t, .2 * t.size, 3 * t.size); for (const q of plan.signals) round('signal', q, .1, 3.2); for (const q of plan.stops) round('stop', q, .07, 3);
  for (const b of plan.benches) box('bench', b.x - .3, b.z - .95, b.x + .3, b.z + .95, .5); const [a, b, c, d] = BASIN.box, e = .5; for (const [x0, z0, x1, z1] of [[a - e, b - e, a, d + e], [c, b - e, c + e, d + e], [a, b - e, c, b], [a, d, c, d + e]]) box('basin', x0, z0, x1, z1, BASIN.rim); box('basin', a, b, c, d, .12, FLAT, { stand: false }); return list;
}
