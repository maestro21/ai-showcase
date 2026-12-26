// The invented houses of the city: which facade, colour and roof each of them gets, and their shape. No three.js here: the page, the collisions and the checks use the same list.
// Nothing here is a real house. Only the places come from the street plan; types, colours, floors, roofs, balconies and chimneys are ours, after the general look of Moscow in the 1930s.
export const FLOOR = 3.3; // metres: height of a floor and width of a window column on the sheets of build_facades.py
const dice = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, pick = (list, v) => list[Math.min(list.length - 1, Math.floor(v * list.length))];
// over: how far the cornice stands out, edge: its height, sheet: colour of the plaster on the sheet, walls: colours of the houses, bricks: share of houses in bare brick
// extra: share of houses with the additions of house-shader.js: pilasters, strips of stair windows or corner stones
// opening and shop: the window inside of one column and floor of the sheet, metres from the left bottom corner: left, bottom, right, top. door: half width of the frame, its height, half width of the leaves
export const TYPES = {
  classic: { over: .75, edge: .7, sheet: 0xc9b898, trim: 0xd6cbb4, walls: [0xd8cdb4, 0xc4b294, 0xcdc4b6, 0xbcaa96, 0xd2bea0, 0xc9b898, 0xb9b2a6], roofs: [0x6d6a65, 0x5d5c59, 0x77746e], bricks: 0, extra: .6, opening: [.93, .61, 2.37, 2.6], shop: [.88, .58, 2.42, 2.72], door: [1.02, 3, .78] },
  modern: { over: .12, edge: .45, sheet: 0xa8a6a0, trim: 0x9b9891, walls: [0xb0aea8, 0xa09c94, 0xc4bcac, 0x968a7e, 0xb8b4aa, 0xa8a6a0], roofs: [0x77746e, 0x63625f], bricks: 0, extra: .55, opening: [.43, .85, 2.87, 2.47], shop: [.23, .73, 3.07, 2.77], door: [1.5, 2.95, .8] },
  old: { over: .4, edge: .45, sheet: 0xc4a068, trim: 0xd9d2c2, walls: [0xcea86c, 0xd6ba78, 0xaab49c, 0xcca894, 0xd6d0c2, 0xb0b6b8, 0xc4a068, 0xb8a890], roofs: [0x64705f, 0x7e5044, 0x787c7c, 0x565856, 0x5f6b56], bricks: .16, extra: .5, opening: [1.1, .68, 2.2, 2.52], shop: [.98, .68, 2.32, 2.57], door: [.95, 2.75, .7] },
};
const BRICK = [0xa8705c, 0xb27c66, 0x9c6452]; export const RISE = .22, ATTIC = { back: 1.5, high: 1.1 }, BALCONY = { half: 1.7, deep: 1.1, high: .85 }; // roof of the old houses: height as a share of the depth of the house
// class 0: along the avenues of the plan of 1935, 1: along big streets, 2: along small streets
const typeOf = ([, , , , h, , kind], v) => kind === 0 ? (v < .74 ? 'classic' : 'modern') : kind === 1 ? (h <= 20 && v < .3 ? 'old' : v < .72 ? 'classic' : 'modern') : h > 16.6 ? (v < .42 ? 'classic' : v < .78 ? 'modern' : 'old') : v < .86 ? 'old' : 'modern';
export function houses(data) {
  return data.infill.boxes.map((b, i) => { const [x, z, l, d, h, a, kind, given] = b, type = given || typeOf(b, dice(i, 1)), T = TYPES[type], floors = Math.max(2, Math.round(h / FLOOR)), brick = !given && dice(i, 2) < T.bricks;
    const q = { x, z, l, d, h, a, kind, type, floors, brick, seed: Math.floor(dice(i, 3) * 900), extra: dice(i, 13) < T.extra, wall: brick ? pick(BRICK, dice(i, 4)) : pick(T.walls, dice(i, 4)), roof: pick(T.roofs, dice(i, 5)), balconies: [], chimneys: [] };
    // balconies stand between two window columns, on both long sides, from the third floor up; only along the big streets
    const n = Math.round(l / FLOOR); if (kind < 2 && l >= 32 && dice(i, 6) < (type === 'modern' ? .72 : .2)) for (const s of [-1, 1]) for (let k = 2; k < floors - (type === 'classic' ? 1 : 0); k++) q.balconies.push([-l / 2 + Math.round(n / 2) * (l / n), s, k * h / floors + .05]);
    if (type !== 'modern' && dice(i, 7) < .62) for (let k = 0, m = l > 40 ? 2 : 1; k < m; k++) q.chimneys.push([(dice(i, 8 + k) - .5) * (l - d) * .8, (dice(i, 11 + k) < .5 ? -1 : 1) * d * .14]);
    return q; });
}
// place of a point of the house: u along it, v across, both from its middle
export const place = (q, u, v) => { const c = Math.cos(q.a), s = Math.sin(q.a); return [q.x + u * c + v * s, q.z - u * s + v * c]; };
export const slope = q => Math.min(q.l * .49, q.d / 2); // how far the ridge ends move in
export function chimney(q, [u, v]) { const T = TYPES[q.type], up = q.type === 'old' ? RISE * q.d * (1 - Math.abs(v) / (q.d / 2 + T.over)) : ATTIC.high, y = q.h + T.edge + up - .3; return { u, v, y0: y, y1: y + 1.7, wide: 1.1, deep: .6 }; }

// One house of a type as a list of corners. at: corner of a box of one metre, 0 or 1 upwards; grow: metres added after the box got its size;
// face: how far along the wall, number of the wall (0, 1 long, 2, 3 short), part (0 wall, 1 cornice, 2 roof), 1 = end of the ridge, moves in and up
export function shape(type) {
  const T = TYPES[type], at = [], normal = [], grow = [], face = [], index = [], e = T.over, t = T.edge;
  const quad = (points, n, part, wall = 0) => { const o = at.length / 3; points.forEach(([p, g = [0, 0, 0], ridge = 0], i) => { at.push(...p); grow.push(...g); normal.push(...n); face.push(i === 1 || i === 2 ? 1 : 0, wall, part, ridge); }); index.push(o, o + 1, o + 2); if (points.length > 3) index.push(o, o + 2, o + 3); };
  // the four sides of a block, seen from outside from left to right. out: metres it stands out, y0 and y1: metres over the top of the walls, or null for the walls themselves
  const sides = (out, y0, y1, part) => [[[-1, 1], [1, 1], [0, 0, 1]], [[1, -1], [-1, -1], [0, 0, -1]], [[1, 1], [1, -1], [1, 0, 0]], [[-1, -1], [-1, 1], [-1, 0, 0]]].forEach(([a, b, n], i) => { const p = ([x, z], up) => y0 === null ? [[x / 2, up ? 1 : 0, z / 2]] : [[x / 2, 1, z / 2], [x * out, up ? y1 : y0, z * out]]; quad([p(a, 0), p(b, 0), p(b, 1), p(a, 1)], n, part, i); });
  const flat = (out, y, up, part) => quad([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => [[x / 2, 1, z / 2], [x * out, y, z * out]])[up ? 'slice' : 'reverse'](), [0, up ? 1 : -1, 0], part);
  sides(0, null, null, 0); sides(e, 0, t, 1); flat(e, 0, false, 1);
  if (type === 'old') { const l = Math.hypot(.5, RISE), k = [RISE / l, .5 / l], low = (x, z) => [[x / 2, 1, z / 2], [x * e, t, z * e]], top = x => [[x / 2, 1, 0], [0, t, 0], 1];
    quad([low(-1, 1), low(1, 1), top(1), top(-1)], [0, k[1], k[0]], 2); quad([low(1, -1), low(-1, -1), top(-1), top(1)], [0, k[1], -k[0]], 2); quad([low(1, 1), low(1, -1), top(1)], [k[0], k[1], 0], 2); quad([low(-1, -1), low(-1, 1), top(-1)], [-k[0], k[1], 0], 2);
  } else { flat(e, t, true, 2); if (type === 'classic') { sides(-ATTIC.back, t, t + ATTIC.high, 1); flat(-ATTIC.back, t + ATTIC.high, true, 2); } }
  return { at, normal, grow, face, index };
}
