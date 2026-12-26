// How the traffic moves: every driver keeps a distance to the one in front (the "intelligent driver model"), slows down in bends, stops at the stops, at the crossing and before the visitor.
// Tram tracks and car lanes run side by side and never cross, so nobody can meet another line. Pure numbers, no three.js: the check runs the same code for hours of traffic.
import { lanes, height, random, STOPS, LINES, SIGNAL, CROSSING, ROAD, FLAT } from './plan.js';
import { SPEC } from './vehicles.js';
// top speed m/s, speeding up, soft braking m/s2, room to the next one m
const TYPE = { km: { lane: 'tram', v: 8.5, a: .8, b: 1.1, gap: 3.5 }, yatb1: { lane: 'car', v: 9, a: .8, b: 1.2, gap: 2.5 }, gazM1: { lane: 'car', v: 11, a: 1.1, b: 1.7, gap: 2.2 }, zis101: { lane: 'car', v: 11, a: 1.2, b: 1.7, gap: 2.4 }, gazAA: { lane: 'car', v: 9, a: .8, b: 1.5, gap: 2.4 } };
export const FLEET = { tram: Array(8).fill('km'), car: ['gazM1', 'gazM1', 'gazAA', 'yatb1', 'gazM1', 'zis101', 'gazM1', 'gazAA', 'gazM1', 'gazM1', 'yatb1', 'zis101', 'gazM1', 'gazAA', 'gazM1', 'gazM1', 'gazAA', 'yatb1', 'gazM1', 'zis101', 'gazM1', 'gazAA', 'gazM1', 'gazAA', 'yatb1', 'gazM1', 'zis101', 'gazM1', 'gazM1', 'gazAA', 'gazM1', 'zis101'] };
const STEP = 1 / 30, HARD = 4.5;
// the highest speed at every metre: slower in bends, and already slowing down before them
function limits(line) { const n = Math.floor(line.length), v = new Float32Array(n); for (let i = 0; i < n; i++) { const a = line.at(i - 5), b = line.at(i + 5), turn = Math.acos(Math.max(-1, Math.min(1, a[2] * b[2] + a[3] * b[3]))); v[i] = Math.max(3.2, Math.min(20, Math.sqrt(1.25 * 10 / Math.max(turn, .001)))); } for (let i = 2 * n; i--;) v[i % n] = Math.min(v[i % n], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * .9)); return v; }
export const walkers = t => { const p = t % SIGNAL.cycle; return p < SIGNAL.walk; }; // people may start to cross
export const lights = t => { const p = t % SIGNAL.cycle; return p < SIGNAL.walk + SIGNAL.clear - 2 ? 'red' : p < SIGNAL.walk + SIGNAL.clear ? 'soon' : p > SIGNAL.cycle - 5 ? 'yellow' : 'green'; }; // for the drivers

// what stops a visitor: the box of a vehicle, moving or parked
export const carSolid = (kind, x, y, z, turn) => { const [w, h, l] = SPEC[kind].size; return { id: 'vehicle', what: 'vehicle', ref: { id: kind, ...SPEC[kind] }, y0: y + .05, y1: y + h, turned: [x, z, w / 2, l / 2, turn], stand: false }; };

export function createTraffic({ seed = 1935, fleet = FLEET } = {}) {
  const rnd = random(seed), groups = Object.entries(fleet).map(([name, kinds]) => {
    const line = lanes[name], L = line.length, limit = limits(line), n = kinds.length, list = kinds.map((kind, i) => ({ kind, type: TYPE[kind], long: SPEC[kind].size[2], wide: SPEC[kind].size[0], base: SPEC[kind].base, s: (i + (name === 'car' ? (rnd() - .5) * .5 : 0)) / n * L, v: 0, wait: 0, tone: rnd(), next: 0, x: 0, y: 0, z: 0, turn: 0, tilt: 0, still: 0 }));
    return { name, line, L, limit, list, halts: name === 'tram' ? STOPS.tram : STOPS.trolleybus, lines: LINES[name] };
  }), all = groups.flatMap(g => g.list), ahead = (g, a, b) => (((b - a) % g.L) + g.L) % g.L; let time = 0, rest = 0;
  for (const g of groups) for (const c of g.list) if (c.kind === 'km' || c.kind === 'yatb1') c.next = g.halts.map((h, i) => [ahead(g, c.s, h.s), i]).sort((a, b) => a[0] - b[0])[0][1];
  // metres between a visitor and the box of a vehicle that is s metres along its lane, 0 = inside
  function apart(g, c, s, p) { const [fx, fz] = g.line.at(s + c.base / 2), [rx, rz] = g.line.at(s - c.base / 2), l = Math.hypot(fx - rx, fz - rz) || 1, u = (fx - rx) / l, v = (fz - rz) / l, dx = p.x - (fx + rx) / 2, dz = p.z - (fz + rz) / 2; return Math.hypot(Math.max(0, Math.abs(dx * v - dz * u) - c.wide / 2), Math.max(0, Math.abs(dx * u + dz * v) - c.long / 2)); }
  function pose(g, c) { const [fx, fz] = g.line.at(c.s + c.base / 2), [rx, rz] = g.line.at(c.s - c.base / 2), a = height(fx, fz), b = height(rx, rz); c.x = (fx + rx) / 2; c.z = (fz + rz) / 2; c.y = (a + b) / 2; c.turn = Math.atan2(fx - rx, fz - rz); c.tilt = Math.atan2(b - a, c.base); }
  function step(dt, guest, people) {
    time += dt; const light = lights(time), here = guest && Math.abs(guest.x) < CROSSING.half + 1 && Math.abs(guest.z - CROSSING.z) < ROAD.half + .5, stop = light !== 'green' || people.length > 0 || here;
    for (const g of groups) {
      const n = g.list.length, spot = guest && g.line.near(guest.x, guest.z), inWay = spot && spot[1] < 2.1;
      for (let i = 0; i < n; i++) {
        const c = g.list[i], q = c.type, lead = g.list[(i + 1) % n], nose = c.s + c.long / 2, v0 = Math.min(q.v, g.limit[Math.floor(((c.s % g.L) + g.L) % g.L) % g.limit.length]); let press = 0;
        const see = (gap, v, room = q.gap) => { const want = room + Math.max(0, c.v * 1.25 + c.v * (c.v - v) / (2 * Math.sqrt(q.a * q.b))); press = Math.max(press, gap > .05 ? (want / gap) ** 2 : 1e3); };
        if (n > 1) see(ahead(g, c.s, lead.s) - (c.long + lead.long) / 2, lead.v);
        for (const l of g.lines) { const d = ahead(g, nose, l); if (d > 60) continue; const free = ahead(g, l, lead.s - lead.long / 2), full = free + lead.v * lead.v / 5 < 10 + c.long + q.gap; if (full || stop && d > (light === 'yellow' ? c.v * c.v / (2 * 2.2) : 0)) see(d + .8, 0, 1); } // nobody drives on the crossing when there is no room behind it
        if (inWay) { const d = ahead(g, nose, spot[0]); if (d < 60) see(Math.max(.01, d - .8), 0, 1.6); else if (d > g.L - c.long - .6) press = Math.max(press, spot[1] < 1.2 ? 1e3 : 0); } // somebody stands before the car, or under it
        // a vehicle that already stands on the crossing lets the people pass first
        if (people.length && Math.abs(c.x) < 22 && Math.abs(c.z - CROSSING.z) < ROAD.half) { const way = Math.sign(Math.sin(c.turn)); for (const p of people) if (Math.abs(p.z - c.z) < c.wide / 2 + .7 + p.half) { const d = (p.x - c.x) * way - c.long / 2 - .3 - p.half; if (d > -.6 && d < 14) see(Math.max(.02, d), 0, .9); } }
        if (q.lane === 'tram' || c.kind === 'yatb1') { const h = g.halts[c.next], d = ahead(g, c.s, h.s); if (c.wait > 0) { c.wait -= dt; press = 1e3; if (c.wait <= 0) c.next = (c.next + 1) % g.halts.length; } else if (d < 70) { see(d + 1, 0, 1); if (d < .45 && c.v < .12) c.wait = h.time; } else if (d > g.L - 6) c.next = (c.next + 1) % g.halts.length; }
        const acc = Math.max(-HARD, q.a * (1 - Math.min(4, c.v / v0) ** 4 - press)); c.v = Math.max(0, c.v + acc * dt); if (press >= 1e3 && c.v < 1.5) c.v = 0;
        // the last word before every step: no vehicle comes closer to the visitor than his own width, whatever the brakes can do
        if (guest && c.v && Math.abs(c.x - guest.x) < 9 && Math.abs(c.z - guest.z) < 9) { const next = apart(g, c, c.s + c.v * dt, guest); if (next < (guest.wide ?? .35) + .1 && next <= apart(g, c, c.s, guest)) c.v = 0; }
      }
      for (const c of g.list) { c.s = (c.s + c.v * dt) % g.L; c.still = c.v < .05 ? c.still + dt : 0; }
    }
  }
  const api = {
    groups, all, get time() { return time; }, get light() { return lights(time); }, get walk() { return walkers(time); }, get left() { return SIGNAL.walk - time % SIGNAL.cycle; }, get until() { const p = time % SIGNAL.cycle; return p < SIGNAL.walk ? 0 : SIGNAL.cycle - p; },
    // guest: feet of the visitor { x, y, z }, or null when nobody stands near the ground. people: groups that are still on the crossing
    update(dt, guest = null, people = []) { rest = Math.min(rest + dt, .25); const near = guest && guest.y < FLAT + 2.6 ? guest : null; while (rest >= STEP) { step(STEP, near, people); rest -= STEP; } for (const g of groups) for (const c of g.list) pose(g, c); },
    // for the collisions: what is near the visitor
    solidsNear(p, far = 30) { const out = []; for (const c of all) if (Math.abs(c.x - p.x) < far && Math.abs(c.z - p.z) < far) out.push(carSolid(c.kind, c.x, c.y, c.z, c.turn)); return out; },
  }; for (let i = 0; i < 3600; i++) step(STEP, null, []); api.update(0); return api; // two minutes before the visitor comes, so everybody is on the way
}
