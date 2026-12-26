// A small kit for own low-poly models: rings joined to a skin, turned profiles, boxes. No three.js here, so the checks can use it too.
// Every corner has a look: red, green, blue (sRGB 0-1) and a code = kind + gloss. Kinds: plain, dye (the colour of the vehicle is laid over it), metal, glow (shines at dusk), window (glass, light behind it at dusk).
export const KIND = { plain: 0, dye: 1, metal: 2, glow: 3, window: 4 };
export const look = (hex, gloss = .1, kind = 'plain') => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255, KIND[kind] + .05 + Math.min(1, Math.max(0, gloss)) * .9];
export const paint = (gloss = .9) => look(0xffffff, gloss, 'dye'), glow = hex => look(hex, .5, 'glow'), metal = (hex = 0xc9cccd, gloss = .8) => look(hex, gloss, 'metal');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a);
export class Shape {
  faces = []; // [a, b, c, look]
  tri(a, b, c, l) { const n = cross(sub(b, a), sub(c, a)); if (len(n) > 1e-9) this.faces.push([a, b, c, l]); return this; }
  quad(a, b, c, d, l) { return this.tri(a, b, c, l).tri(a, c, d, l); }
  // rings with the same number of points, seen from outside against the clock when they go forward (+z); skin(i, k): look of the field between ring i and i + 1, point k and k + 1
  loft(rings, skin, { closed = true, front = null, back = null } = {}) {
    const n = rings[0].length; rings.forEach((r, i) => { const s = rings[i + 1]; if (s) for (let k = 0; k < (closed ? n : n - 1); k++) { const j = (k + 1) % n, l = typeof skin === 'function' ? skin(i, k) : skin; if (l) this.quad(r[k], r[j], s[j], s[k], l); } });
    const cap = (r, l, turn) => { const m = r.reduce((q, p) => q.map((v, i) => v + p[i] / n), [0, 0, 0]); for (let k = 0; k < n; k++) turn ? this.tri(m, r[(k + 1) % n], r[k], l) : this.tri(m, r[k], r[(k + 1) % n], l); };
    if (back) cap(rings[0], back, true); if (front) cap(rings.at(-1), front, false); return this;
  }
  box(x0, x1, y0, y1, z0, z1, l) { const p = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0]; return this.quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), l).quad(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), l).quad(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), l).quad(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0), l).quad(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0), l).quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), l); }
  // a bar between two points, square in section
  bar(a, b, w, l, h = w) { const d = sub(b, a), n = len(d), z = d.map(v => v / n), s = Math.abs(z[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let x = cross(s, z); x = x.map(v => v / len(x)); const y = cross(z, x), at = (p, u, v) => p.map((q, i) => q + x[i] * u + y[i] * v), ring = p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => at(p, u * w / 2, v * h / 2)); return this.loft([ring(a), ring(b)], l, { front: l, back: l }); }
  // a profile [radius, along] turned round an axis through c; axis: 'x', 'y' or 'z'
  lathe(profile, axis, c, n, skin) { const put = { x: (r, t, a) => [c[0] + t, c[1] + r * Math.cos(a), c[2] + r * Math.sin(a)], y: (r, t, a) => [c[0] + r * Math.sin(a), c[1] + t, c[2] + r * Math.cos(a)], z: (r, t, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2] + t] }[axis]; return this.loft(profile.map(([r, t]) => Array.from({ length: n }, (_, k) => put(Math.max(r, 1e-5), t, k / n * 2 * Math.PI))), typeof skin === 'function' ? i => skin(i) : skin); }
  // the other half of a vehicle: x turned round
  mirror(from = 0) { for (const [a, b, c, l] of this.faces.slice(from)) { const m = p => [-p[0], p[1], p[2]]; this.faces.push([m(a), m(c), m(b), l]); } return this; }
  move(x, y, z, from = 0) { const done = new Set(); for (const f of this.faces.slice(from)) for (let i = 0; i < 3; i++) if (!done.has(f[i])) { f[i] = [f[i][0] + x, f[i][1] + y, f[i][2] + z]; done.add(f[i]); } return this; }
  join(other, x = 0, y = 0, z = 0) { for (const [a, b, c, l] of other.faces) { const m = p => [p[0] + x, p[1] + y, p[2] + z]; this.faces.push([m(a), m(b), m(c), l]); } return this; }
  get size() { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const f of this.faces) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], f[i][k]); hi[k] = Math.max(hi[k], f[i][k]); } return { lo, hi }; }
  // corners that meet under a small angle share a soft normal, sharper edges stay sharp
  mesh(crease = 38) {
    const key = p => p.map(v => Math.round(v * 2000)).join(), at = new Map(), N = this.faces.map(([a, b, c]) => { const n = cross(sub(b, a), sub(c, a)), l = len(n); return { n: n.map(v => v / l), w: l }; }), cos = Math.cos(crease * Math.PI / 180);
    this.faces.forEach((f, i) => { for (let k = 0; k < 3; k++) { const q = key(f[k]); at.has(q) ? at.get(q).push(i) : at.set(q, [i]); } });
    const position = [], normal = [], looks = [], index = [], seen = new Map();
    this.faces.forEach((f, i) => { for (let k = 0; k < 3; k++) {
      const q = key(f[k]), s = [0, 0, 0]; for (const j of new Set(at.get(q))) { const m = N[j]; if (m.n[0] * N[i].n[0] + m.n[1] * N[i].n[1] + m.n[2] * N[i].n[2] >= cos) for (let a = 0; a < 3; a++) s[a] += m.n[a] * m.w; }
      const l = len(s) || 1, n = s.map(v => v / l), id = q + '|' + n.map(v => Math.round(v * 50)).join() + '|' + f[3].join(); let v = seen.get(id); if (v === undefined) { v = position.length / 3; seen.set(id, v); position.push(...f[k]); normal.push(...n); looks.push(...f[3]); } index.push(v);
    } }); return { position, normal, look: looks, index };
  }
}
