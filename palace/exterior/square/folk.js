// Who walks, waits and sits on the square. Pure numbers, no three.js: the check runs the same code.
// Everybody here is our invention, like the other visitors of the exhibit.
import { FLAT, ROAD, CROSSING, SIGNAL, bend, track, middle, beside, random, bankX } from './plan.js'; import { distance, inBody } from '../../nav/world.js';
export const BODY = .24; // half width of a person
const ROOM = 1.3; // metres between two groups that wait one behind the other
const PAIR = .5; // two people of different groups: both bodies and a little air
const apart = guest => BODY + (guest.wide ?? .35) + .05; // nobody steps closer than this to the visitor: both bodies and five centimetres

// Closed ways, people keep to the right. Corners: [x, z, radius]. room: how far somebody may step aside there.
// gates: places where people wait. road: for the green light. free: until the next group has left the way of the others.
export function ways(city) {
  const make = (name, corners, o) => ({ name, line: track(bend(corners, .5), true), room: 1.5, gates: [], ...o }), k0 = CROSSING.z - ROAD.half - 1.4, k1 = CROSSING.z + ROAD.half + 1.4, list = [];
  // from the stairs over the light alley and the crossing to the basin in the garden, and back
  list.push(make('garden', [[-2, 300], [-2, 379, 4], [-1.1, 385, 4], [-1.1, 408, 4], [-2.4, 415, 4], [-2.4, 466, 4], [-12.7, 474.5, 4], [-12.7, 529.5, 4], [-2.4, 538, 4], [-2.4, 583, 2.2], [2.4, 583, 2.2], [2.4, 538, 4], [12.7, 529.5, 4], [12.7, 474.5, 4], [2.4, 466, 4], [2.4, 415, 4], [1.1, 408, 4], [1.1, 385, 3], [8, 378, 4], [8, 248, 2.5], [-2, 248, 2.5], [-2, 299.5]], { speed: 1.28, groups: 23, road: [[-1.1, k0, k1], [1.1, k1, k0]], over: [[-2, 377.6, 384.2]] }));
  // past the flags, over the crossing and round the lawns. Behind the crossing it keeps to the right of the way to the garden, so both can leave the road at once
  list.push(make('lawns', [[-20, 300], [-20, 370, 5], [-3.2, 380, 4], [-3.2, 409, 4], [-10, 416, 4], [-75, 416, 4], [-75, 587.6, 4], [75, 587.6, 4], [75, 416, 4], [10, 416, 4], [3.2, 409, 4], [3.2, 384.6, 3], [11.5, 379, 4], [16.5, 370, 5], [16.5, 245.2, 2.5], [-20, 245.2, 2.5], [-20, 299.5]], { speed: 1.2, groups: 17, room: 1.3, road: [[-3.2, k0, k1], [3.2, k1, k0]], over: [[-3.2, 377.6, 384.2]] }));
  list.push(make('front', [[60, 382.6], [198, 382.6, 1.5], [198, 379.4, 1.5], [-112, 379.4, 1.5], [-112, 382.6, 1.5], [59.5, 382.6]], { speed: 1.34, groups: 13 }));
  const bank = [], steps = 22; for (let i = 0; i <= steps; i++) { const z = 254 + i * 126 / steps; bank.push([bankX(city.water.rings, z), z]); } const river = o => bank.map(([x, z]) => [x + o, z, 6]);
  list.push(make('river', [[bank[9][0] + 5.2, bank[9][1]], ...river(5.2).slice(10, -1), [bank.at(-1)[0] + 5.2, 380, 1.1], [bank.at(-1)[0] + 7.6, 380, 1.1], ...river(7.6).slice(1, -1).reverse(), [bank[0][0] + 7.6, 254, 1.1], [bank[0][0] + 5.2, 254, 1.1], ...river(5.2).slice(1, 9), [(bank[8][0] + bank[9][0]) / 2 + 5.2, (bank[8][1] + bank[9][1]) / 2]], { speed: 1.02, groups: 7 }));
  // both pavements of the avenue
  const end = middle.near(444, 115)[0] - 12, from = 78, side = o => { const l = []; for (let s = from; s < end; s += 8) l.push([...beside(middle, s, o), 5]); l.push([...beside(middle, end, o), 0]); return l; };
  for (const e of [1, -1]) { const out = side(e * 13), inn = side(e * 11.3), a = e > 0 ? out : inn, b = (e > 0 ? inn : out).slice().reverse(), m = [(a[4][0] + a[5][0]) / 2, (a[4][1] + a[5][1]) / 2]; for (const q of [a[0], a.at(-1), b[0], b.at(-1)]) q[2] = .8; list.push(make(e > 0 ? 'avenueRight' : 'avenueLeft', [m, ...a.slice(5), ...b, ...a.slice(0, 5)], { speed: 1.25, groups: 5, room: .7, single: true })); }
  for (const w of list) for (const [kind, spots] of [['road', w.road ?? []], ['free', w.over ?? []]]) for (const [x, a, b] of spots) w.gates.push({ kind, at: w.line.near(x, a)[0], end: w.line.near(kind === 'free' ? x * .55 - .5 : x, b)[0] });
  // places where two ways cross. The later one in the list waits before them; places close to each other count as one
  list.forEach((w, j) => { const found = []; for (const o of list.slice(0, j)) { const P = w.line.points, Q = o.line.points; let s = 0; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], ux = P[i + 1][0] - ax, uz = P[i + 1][1] - az, l = Math.hypot(ux, uz); let r = 0; for (let k = 0; k + 1 < Q.length; k++) { const [bx, bz] = Q[k], vx = Q[k + 1][0] - bx, vz = Q[k + 1][1] - bz, m = Math.hypot(vx, vz), d = ux * vz - uz * vx; if (Math.abs(d) > 1e-9) { const a = ((bx - ax) * vz - (bz - az) * vx) / d, b = ((bx - ax) * uz - (bz - az) * ux) / d; if (a >= 0 && a < 1 && b >= 0 && b < 1) found.push({ at: s + a * l, way: o, there: r + b * m, sin: Math.max(.35, Math.abs(d) / (l * m)) }); } r += m; } s += l; } }
    found.sort((a, b) => a.at - b.at); w.zones = []; for (const q of found) { const z = w.zones.at(-1); if (z && q.at - z.at(-1).at < 5.4) z.push(q); else w.zones.push([q]); } });
  return list;
}
const SHARE = [['suit_walk', 4], ['fedora', 3], ['worker', 3], ['sailor', 1.4], ['beret_walk', 4], ['print_bag', 4]];

// for every half metre of a way: how far the middle of a person may be to the left (minus) and to the right of the line without touching a thing
function spans(list, things) {
  const cells = new Map(), key = (i, j) => i * 4099 + j; for (const q of things) { const [x0, z0, x1, z1] = q.box ?? (q.round ? [q.round[0] - q.round[2], q.round[1] - q.round[2], q.round[0] + q.round[2], q.round[1] + q.round[2]] : (r => [q.turned[0] - r, q.turned[1] - r, q.turned[0] + r, q.turned[1] + r])(Math.hypot(q.turned[2], q.turned[3]))); for (let i = Math.floor((x0 - .4) / 4); i <= Math.floor((x1 + .4) / 4); i++) for (let j = Math.floor((z0 - .4) / 4); j <= Math.floor((z1 + .4) / 4); j++) { const k = key(i, j); cells.get(k)?.push(q) ?? cells.set(k, [q]); } }
  for (const w of list) { const far = w.room + 1.1; w.span = Array.from({ length: Math.ceil(w.line.length * 2) }, (_, i) => { const [x, z, tx, tz] = w.line.at(i / 2), side = e => { for (let o = .1; o < far; o += .1) { const px = x - tz * o * e, pz = z + tx * o * e; if (cells.get(key(Math.floor(px / 4), Math.floor(pz / 4)))?.some(q => distance(q, px, pz)[0] < BODY + .05)) return o - .1; } return far; }; return [-side(-1), side(1)]; }); }
}

// looks: { kind: { stride, tints } } from the pictures of the walkers. things: solids that stand on the square, people who stand there too
export function createWalkers({ city, looks, seed = 1937, things = [] }) {
  const rnd = random(seed), kinds = SHARE.filter(([k]) => looks[k]), sum = kinds.reduce((s, [, n]) => s + n, 0), draw = () => { let q = rnd() * sum; return kinds.find(([, n]) => (q -= n) <= 0)?.[0] ?? kinds[0][0]; }, list = ways(city), all = []; spans(list, things);
  list.forEach((w, order) => { const L = w.line.length; w.order = order; w.people = Array.from({ length: w.groups }, (_, i) => {
    const q = rnd(), n = w.single || q < .5 ? 1 : q < .9 ? 2 : 3, g = { way: w, s: (i + (rnd() - .5) * .55) / w.groups * L, v: w.speed, side: w.single ? 0 : (rnd() - .5) * .3, shift: 0, aim: 0, jam: 0, out: null, long: n > 2 ? .9 : 0, half: n > 1 ? .38 : 0, x: 0, z: 0, tx: 0, tz: 1, want: 1, wait: 0, members: [] };
    for (let k = 0; k < n; k++) { let kind = draw(); if (k && g.members.some(m => m.kind === kind)) kind = draw(); g.members.push({ kind, tint: Math.floor(rnd() * looks[kind].tints.length), scale: .97 + rnd() * .06, stride: looks[kind].stride, side: n === 1 ? 0 : k === 2 ? 0 : k ? .38 : -.38, back: k === 2 ? .9 : k ? .06 : 0, phase: rnd(), stand: 0, x: 0, z: 0, turn: 0 }); } all.push(...g.members.map(m => Object.assign(m, { group: g }))); return g; }).sort((a, b) => a.s - b.s); });
  const groups = list.flatMap(w => w.people), onRoad = []; groups.forEach((g, i) => { g.id = i; });
  // where a member of the group stands when the group is s metres along its way and has stepped aside by shift
  function spot(g, m, s, shift) { const l = g.way.line, at = s - m.back, [x, z] = l.at(at), c = l.at(at - .45), e = l.at(at + .45), k = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, tx = (e[0] - c[0]) / k, tz = (e[1] - c[1]) / k, q = g.side + shift + m.side; return [x - tz * q, z + tx * q, tx, tz]; }
  // things stand beside the way: is there room for all members? Who stands too far out may only come back
  const span = (w, s) => { const n = w.span.length; return w.span[((Math.round(s * 2) % n) + n) % n]; }, roomy = (g, s, shift) => g.members.every(m => { const q = g.side + shift + m.side, [lo, hi] = span(g.way, s - m.back); return q >= lo && q <= hi || Math.abs(q) < Math.abs(g.side + g.shift + m.side); });
  // the same for the next metres: from where to where may the group step aside
  function limits(g, far = 2.6) { let lo = -9, hi = 9; for (const m of g.members) for (let a = 0; a <= far; a += .5) { const [l, h] = span(g.way, g.s - m.back + a), o = g.side + m.side; lo = Math.max(lo, l - o); hi = Math.min(hi, h - o); } return [Math.min(0, lo), Math.max(0, hi)]; }
  // a free line beside those who stand in the way, the nearest one first
  function detour(g, guest) {
    const [lo, hi] = limits(g), close = groups.filter(o => o !== g && Math.abs(o.x - g.x) < 5.5 && Math.abs(o.z - g.z) < 5.5), S = .1, more = .03; // more: planned with three centimetres more than the last word asks for, or the walk ends after the first step
    for (let k = 0; k <= 36; k++) for (const e of k ? [1, -1] : [1]) { const to = g.shift + e * k * S; if (to < lo || to > hi) continue; let ok = true; for (let i = 1; ok && i <= k; i++) ok = free(g, g.s, g.shift + e * i * S, guest, close, more); for (let a = .1; ok && a <= 2.4; a += .1) ok = free(g, g.s + a, to, guest, close, more); if (ok) return { shift: to, to: g.s + 2.4 }; }
    return null;
  }
  // the last word before every step: nobody comes closer to the visitor than apart() and to people of other groups than PAIR. Who is closer already may only go away
  const free = (g, s, shift, guest, close, more = 0) => g.members.every(m => { const [x, z] = spot(g, m, s, shift), ok = (q, room) => { const d = Math.hypot(x - q.x, z - q.z); return d >= room + more || d >= Math.hypot(m.x - q.x, m.z - q.z) + more / 4; }; return (!guest || ok(guest, apart(guest))) && close.every(o => o.members.every(n => ok(n, PAIR))); }) && roomy(g, s, shift);
  function pose(g) {
    const l = g.way.line, [x, z] = l.at(g.s), a = l.at(g.s - .45), b = l.at(g.s + .45), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; g.tx = (b[0] - a[0]) / d; g.tz = (b[1] - a[1]) / d; const o = g.side + g.shift; g.x = x - g.tz * o; g.z = z + g.tx * o;
    for (const m of g.members) { const [mx, mz, tx, tz] = spot(g, m, g.s, g.shift); m.x = mx; m.z = mz; m.turn = Math.atan2(tx, tz) + g.lean; }
  }
  for (const g of groups) { g.lean = 0; pose(g); }
  const inside = (s, a, b, L) => (((s - a) % L) + L) % L < (((b - a) % L) + L) % L;
  for (const g of groups) for (const q of g.way.gates) if (q.kind === 'road' && inside(g.s, q.at - .5, q.end + 1, g.way.line.length)) { g.s = q.at - 1; pose(g); } // nobody starts on the road
  for (const w of list) w.people.sort((a, b) => a.s - b.s);
  // will somebody be on the crossing place at the same time?
  function taken(g, zone, L, until) {
    for (const q of zone) { const d = (((q.at - g.s) % L) + L) % L, v = g.way.speed, H = q.way.line.length; for (const h of q.way.people) {
      const c = (.62 + g.half + h.half) / q.sin; let e = (((q.there - h.s) % H) + H) % H; if (e > H - 8) e -= H; if (e < -(c + h.long) || e > 14) continue; const t0 = (d - c) / v - .7, t1 = (d + c + g.long) / v + .9; if (h.want < .1 && h.v < .3) { if (e < c) return true; if (until > t1) continue; } // who waits for the light doesn't start before it
      const u = Math.max(.7, h.v); if ((e - c) / u < t1 && (e + c + h.long) / u > t0) return true; } } return false;
  }
  // signal: { walk, left, until } - may people start to cross, for how many seconds more, and in how many seconds again. guest: feet of the visitor or null. cars: vehicles, nobody walks into them
  function step(dt, signal, guest, cars) {
    onRoad.length = 0;
    for (const w of list) { const L = w.line.length, n = w.people.length; for (let i = 0; i < n; i++) {
      const g = w.people[i], lead = w.people[(i + 1) % n], gap = n > 1 ? (((lead.s - g.s) % L) + L) % L - lead.long : 99; let want = w.speed, crossing = false;
      if (gap < ROOM + 1.8) want = Math.min(want, Math.max(0, gap - ROOM) / 1.8 * w.speed);
      const halt = to => { if (to < 2.2) want = Math.min(want, to < .06 ? 0 : Math.max(.12, to / 2.2 * w.speed)); };
      for (const q of w.gates) { const to = (((q.at - g.s) % L) + L) % L; if (q.kind === 'road' && inside(g.s - g.long, q.at + .02, q.end, L)) { crossing = true; onRoad.push(g); }
        if (to < 2.2 && !(q.kind === 'road' ? signal.walk && signal.left + SIGNAL.clear > (ROAD.half * 2 + 3 + g.long) / w.speed + 1 : (((lead.s - lead.long - g.s) % L) + L) % L > (((q.end - g.s) % L) + L) % L + .8)) halt(to); }
      for (const z of w.zones) { const c = (1.05 + g.half) / z[0].sin, to = (((z[0].at - c - g.s) % L) + L) % L; if (to < 2.2 && (gap < (((z.at(-1).at - g.s) % L) + L) % L + c + ROOM + g.long || taken(g, z, L, signal.until))) halt(to); }
      // somebody of another way right in front: wait, and walk around when it takes long
      const lawful = want < .1, go = want, L2 = L / 2; if (g.out && ((((g.out.to - g.s) % L) + L) % L > L2)) g.out = null; let block = null; const close = []; const by = guest && Math.hypot(g.x - guest.x, g.z - guest.z) < 4 ? guest : null; for (const o of groups) { if (o === g) continue; const rx = o.x - g.x, rz = o.z - g.z; if (rx * rx + rz * rz > 9) continue; close.push(o); if (o.way === w && g.tx * o.tx + g.tz * o.tz > -.2) continue; const on = rx * g.tx + rz * g.tz, lat = -rx * g.tz + rz * g.tx, wide = .56 + g.half + o.half; if (on > 0 && on < 1.25 + o.half && Math.abs(lat) < wide) { if (g.out && o.v < .1) continue; if (o.want < .1 && o.v < .1 && (g.wait > 1.5 || g.shift) && (o.way === w ? g.id < o.id : w.order < o.way.order)) block = { x: o.x, z: o.z, more: o.half }; else want = 0; } }
      if (crossing) for (const c of cars) { if (Math.abs(c.x - g.x) > 16 || Math.abs(c.z - g.z) > 12) continue; const co = Math.cos(c.turn), si = Math.sin(c.turn); for (const k of [.7, 1.3]) { const dx = g.x + g.tx * k - c.x, dz = g.z + g.tz * k - c.z; if (Math.abs(dx * co - dz * si) < c.wide / 2 + .3 + g.half && Math.abs(dx * si + dz * co) < c.long / 2 + .3 + g.half) { want = 0; break; } } }
      // the visitor: a step aside, or a stop when there is no room. After some seconds people squeeze through.
      g.aim = 0; const q = block ?? guest; if (q) { const [cx, cz] = w.line.at(g.s), ax = q.x - cx, az = q.z - cz, on = ax * g.tx + az * g.tz, lat = -ax * g.tz + az * g.tx, need = .62 + BODY + g.half + (q.more ?? 0); if (on > -.7 - g.long && on < 6 && Math.abs(lat - g.side) < need) { const l = lat - need - g.side, r = lat + need - g.side, side = Math.abs(g.shift) > .1 ? Math.sign(g.shift) : Math.abs(l) < Math.abs(r) - .5 ? -1 : 1, [lo, hi] = limits(g), fits = p => p >= lo && p <= hi && (Math.abs(p) <= w.room || g.wait > 4 || Math.abs(g.shift) > w.room + .05), pick = [side < 0 ? l : r, side < 0 ? r : l].find(fits); if (pick !== undefined) g.aim = pick; if (on > 0 && on < 1 && Math.abs(lat - g.side - g.shift) < BODY + .3 + g.half) want = 0; } }
      if (g.out) { g.aim = g.out.shift; want = Math.min(go, w.speed * .6); if (Math.abs(g.aim - g.shift) > .3) want = Math.min(want, .3); }
      const slide = (g.aim || g.jam > 1 ? Math.max(.45, Math.min(.7, g.v)) : Math.min(.7, g.v * 1.2)) * dt, was = g.shift; let move = Math.max(-slide, Math.min(slide, g.aim - g.shift)); // who stands and waits doesn't slide back to the line
      const lean = Math.atan2(-move / dt * .6, Math.max(.6, g.v)); g.lean += (lean - g.lean) * Math.min(1, dt * 5);
      g.v += Math.max(-3.2 * dt, Math.min(1.6 * dt, want - g.v)); if (g.v < .02 && !want) g.v = 0;
      if ((by || close.length || g.shift || move) && (move || g.v) && !free(g, g.s + g.v * dt, was + move, by, close)) { if (move && free(g, g.s + g.v * dt, was, by, close)) move = 0; else { g.v = 0; if (!free(g, g.s, was + move, by, close)) move = 0; } }
      g.shift = was + move; g.pace = Math.hypot(g.v, move / dt); g.want = want; g.next = g.s + g.v * dt; g.wait = g.v < .05 ? g.wait + dt : 0;
      // stands without a red light or a queue as the reason: after some seconds the group looks for a way around, one group after the other
      g.jam = !lawful && g.v < .15 ? g.jam + dt : Math.max(0, g.jam - 2 * dt); if (g.jam > 3 + g.id % 4 * .6) { g.out = detour(g, by); g.jam = 1.5; }
    } }
    for (const w of list) { const L = w.line.length; for (const g of w.people) { g.s = g.next % L; for (const m of g.members) { m.phase = (m.phase + g.pace * dt / (m.stride * m.scale)) % 1; m.stand += Math.max(-3 * dt, Math.min(3 * dt, (g.pace < .22 ? 1 : 0) - m.stand)); } } w.people.sort((a, b) => a.s - b.s); }
    for (const g of groups) pose(g);
  }
  let rest = 0; const api = {
    ways: list, groups, all, onRoad, // onRoad: groups that are on the crossing now
    update(dt, signal, guest = null, cars = []) { rest = Math.min(rest + dt, .25); const near = guest && guest.y < FLAT + 2.2 && guest.y > FLAT - 1 ? guest : null; while (rest >= 1 / 30) { step(1 / 30, signal, near, cars); rest -= 1 / 30; } },
    solidsNear(p, self = null, far = 5) { const out = []; for (const m of all) if (Math.abs(m.x - p.x) < far && Math.abs(m.z - p.z) < far && !inBody(self, self && Math.hypot(m.x - self.x, m.z - self.z) - BODY - .32, FLAT, FLAT + 1.7)) out.push({ id: 'person', what: 'person', y0: FLAT, y1: FLAT + 1.7, round: [m.x, m.z, BODY], stand: false }); return out; },
    hit(o, d, far = 200) { let best = null, near = far; const q = d.x * d.x + d.z * d.z; for (const m of all) { const x = m.x - o.x, z = m.z - o.z, t = (x * d.x + z * d.z) / (q || 1e-9); if (t < 0 || t > near || Math.hypot(x - d.x * t, z - d.z * t) > .26) continue; const y = o.y + d.y * t - FLAT; if (y > 0 && y < 1.8) { near = t; best = m; } } return best && { t: near, who: best }; },
  }; return api;
}

// People who wait at the stops, sit in the garden and talk at the car park. info: what is known about the standing types (see people.js)
const STANDING = ['suit_look', 'shirt', 'worker', 'officer', 'elder', 'print_bag', 'costume', 'headscarf', 'ikat', 'uzbek', 'sailor'], SITTING = ['suit_sit', 'sit_blouse'];
export function waiting(plan, info, seed = 1938) {
  const rnd = random(seed), out = [], put = (kind, x, z, turn, zone, y = FLAT) => out.push({ kind, x, y, z, turn, zone, scale: .97 + rnd() * .05, tint: Math.floor(rnd() * info[kind].tints.length) }), full = (x, z, r) => plan.posts.concat(plan.stops, plan.signals, plan.lamps).some(p => Math.hypot(p.x - x, p.z - z) < r) || out.some(p => Math.hypot(p.x - x, p.z - z) < r - .08);
  for (const q of plan.stops) { const north = q.z < CROSSING.z, n = q.what === 'tram' ? 6 : 4; let k = 0; for (let i = 0; i < 200 && k < n; i++) { const x = q.x + (rnd() - .5) * 11 + (q.x < 0 ? 1.5 : -1.5), z = north ? 384.4 + rnd() * 1.4 : 406.1 + rnd() * 1.3; if (full(x, z, .78)) continue; const turn = north ? .3 + rnd() * .95 : Math.PI + .3 + rnd() * .95; put(STANDING[Math.floor(rnd() * STANDING.length)], x, z, turn, 'stop'); k++; } }
  for (const b of plan.benches) { const n = rnd() < .42 ? 0 : rnd() < .5 ? 1 : 2, from = n === 1 ? (rnd() - .5) * 1 : -.44; for (let i = 0; i < n; i++) { const kind = SITTING[(i + Math.floor(rnd() * 2)) % 2], q = info[kind], u = from + i * .88, w = -.05, c = Math.cos(b.turn), s = Math.sin(b.turn); put(kind, b.x + u * c + w * s, b.z - u * s + w * c, b.turn, 'bench'); const p = out.at(-1); p.y = FLAT - q.lo[1] * p.scale; } }
  for (const [x, z] of [[161.5, 131], [186, 204], [162.5, 188]]) for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) { const a = i * 2.2 + rnd() * .5, r = .62; put(STANDING[Math.floor(rnd() * STANDING.length)], x + Math.sin(a) * r, z + Math.cos(a) * r, a + Math.PI + (rnd() - .5) * .5, 'cars'); } return out;
}
