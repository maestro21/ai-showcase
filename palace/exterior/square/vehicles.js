// Moscow street transport of the late 1930s, own models by the main sizes of the originals. Metres; x to the side (left is +), y up, +z forward; 0, 0, 0 lies on the ground under the middle.
// Documented: length, width, height, wheel base (SPEC). The curves in between are drawn by us from the general look and are simplified. No number plates, no brands.
// Level 0 is for a visitor next to it, 1 for the middle distance, 2 for far away.
import { Shape, look, paint, glow, metal } from './shape.js';
export const SPEC = {
  gazM1: { from: 1936, size: [1.77, 1.78, 4.625], base: 2.845 },
  zis101: { from: 1936, size: [1.892, 1.87, 5.72], base: 3.605 }, // height: 8 cm less than in one of the sources
  gazAA: { from: 1932, size: [2.03, 1.87, 5.335], base: 3.34 },
  yatb1: { from: 1936, size: [2.5, 2.725, 9.32], base: 5.2 }, // height of the roof
  km: { from: 1926, size: [2.14, 3.4, 12.55], base: 6.7 }, // base: distance of the two trucks, assumed
};
export const WIRE = 5.55; // height of the overhead wires
const GLASS = look(0x1b2529, .95), LIT = look(0x1b2529, .95, 'window'), TYRE = look(0x171717, .12), STEEL = metal(), DARK = look(0x1d1c1b, .2), LAMP = glow(0xf6e7bd), RED = glow(0x8c1a14), mix = (a, b, t) => a + (b - a) * t;
// one smooth value between given points [z, v]
const curve = pts => z => { if (z <= pts[0][0]) return pts[0][1]; for (let i = 0; i + 1 < pts.length; i++) { const [a, u] = pts[i], [b, v] = pts[i + 1]; if (z <= b) { const s = (z - a) / (b - a), g = (p, q) => (q[1] - p[1]) / (q[0] - p[0]), m0 = i ? g(pts[i - 1], pts[i + 1]) : (v - u) / (b - a), m1 = pts[i + 2] ? g(pts[i], pts[i + 2]) : (v - u) / (b - a), d = b - a, k = Math.abs(v - u) < 1e-6 ? 0 : 1; return (2 * s ** 3 - 3 * s ** 2 + 1) * u + (s ** 3 - 2 * s ** 2 + s) * d * m0 * k + (3 * s ** 2 - 2 * s ** 3) * v + (s ** 3 - s ** 2) * d * m1 * k; } } return pts.at(-1)[1]; };
const flip = (S, from) => { for (const f of S.faces.slice(from)) [f[0], f[1], f[2]] = [f[0], f[2], f[1]].map(p => [-p[0], p[1], p[2]]); };
function wheel(S, x, r, w, z, rim, level) { // seen from outside: tyre, disc, cap
  const from = S.faces.length, a = Math.abs(x), prof = level ? [[r, -w / 2], [r, w / 2], [r * .64, w / 2], [0, w * .45]] : [[r * .3, -w / 2], [r * .86, -w / 2], [r, -w * .3], [r, w * .3], [r * .9, w / 2], [r * .66, w * .48], [r * .62, w * .3], [r * .3, w * .34], [r * .26, w * .52], [0, w * .58]];
  S.lathe(prof, 'x', [a, r, z], level ? (level > 1 ? 7 : 10) : 18, i => level ? (i < 2 ? TYRE : rim) : (i < 5 ? TYRE : i < 7 ? rim : STEEL)); if (x < 0) flip(S, from);
}
// mudguard: a bent strip along a path of [z, y], its section goes from the body (inner) over the wheel to the outer edge
function wing(S, path, inner, outer, drop, l, level) {
  const w = outer - inner, prof = level ? [[0, 0], [.75, .04], [1, -drop]] : [[0, -.03], [.2, .03], [.52, .055], [.8, .035], [.95, -.03], [1, -drop]], rings = path.map(([z, y], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nz = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d; return prof.map(([u, v]) => [inner + w * u, y + ny * v, z + nz * v]); });
  S.loft(rings, l, { closed: false }); if (!level) S.loft(rings.map(r => r.map(p => [p[0], p[1] - .012, p[2]]).reverse()), DARK, { closed: false });
}
const arc = (z, y, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const q = (a + (b - a) * i / n) * Math.PI / 180; return [z + r * Math.cos(q), y + r * Math.sin(q)]; });
// a closed saloon car of the 1930s: q holds the curves of the body
function car(q, level) {
  const S = new Shape(), [W, , L] = q.size, zf = L / 2 - q.front, zr = zf - q.base, r = q.tyre, body = paint(.95), out = W / 2, rim = look(q.rim, .7);
  if (level > 1) return tinyCar(S, q, zf, zr, body, rim);
  const ring = z => { const w = q.wide(z), t = q.top(z), b = q.bottom(z), belt = Math.min(q.belt(z), t - .05), cab = Math.max(0, Math.min(1, (t - belt - .06) / .35)), wr = mix(w * .93, q.roof, cab), e = Math.min(.13, (t - belt) * .45); return [[w * .8, b], [w, b + .1], [w, belt - .045], [w * .995, belt - .02], [w * .985, belt], [mix(w * .97, wr + .02, .92), t - e], [wr * .86, t - e * .32], [wr * .45, t - .008], [0, t]].map(p => [...p, z]); };
  const both = z => { const h = ring(z); return [...h, ...h.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])]; };
  // sections stand at the edges of the windows and doors, so glass and seams are simply fields of the skin
  const seams = level ? [] : q.doors, zs = [...new Set([...q.cuts, ...q.panes.flat(), ...seams.flatMap(z => [z, z + .014])])].sort((a, b) => a - b), within = (z0, z1, [a, b]) => z0 >= a - 1e-6 && z1 <= b + 1e-6;
  S.loft(zs.map(both), (i, k) => { const m = k < 8 ? k : 15 - k, z0 = zs[i], z1 = zs[i + 1]; if (k === 16) return DARK; if (m === 4 && q.panes.some(p => within(z0, z1, p))) return GLASS; if (m >= 5 && m <= 7 && (within(z0, z1, q.shield) || m > 5 && within(z0, z1, q.rear))) return GLASS; if (m < 4 && seams.some(z => within(z0, z1, [z, z + .014]))) return DARK; if (m === 2 && q.line) return look(q.line, .8); return body; }, { back: body, front: body });
  if (!level) { const g = zs.filter(z => z >= q.shield[0] - 1e-6 && z <= q.shield[1] + 1e-6); for (let i = 0; i + 1 < g.length; i++) S.bar([0, q.top(g[i + 1]) + .004, g[i + 1]], [0, q.top(g[i]) + .004, g[i]], .04, body, .03); } // post of the split windscreen, bent like the glass
  // radiator with upright bars
  const g = q.grille, bars = level ? 0 : 11, on = (u, y) => [u, y, mix(g.z0, g.z1, (y - g.y0) / (g.y1 - g.y0))], at = (u, y, d) => { const p = on(u, y); return [p[0], p[1], p[2] + d]; }, wide = y => mix(g.w * .74, g.w, Math.sqrt((y - g.y0) / (g.y1 - g.y0)));
  S.quad(at(-wide(g.y0), g.y0, .014), at(wide(g.y0), g.y0, .014), at(g.w, g.y1, .014), at(-g.w, g.y1, .014), level ? look(0x6f7273, .6) : DARK); for (let i = 0; i < bars; i++) { const u = (i + .5) / bars * 2 - 1; S.bar(at(u * wide(g.y0) * .97, g.y0 + .02, .024), at(u * g.w * .95, g.y1 - .03, .024), .013, STEEL); }
  if (!level) { for (const s of [-1, 1]) S.bar(at(s * wide(g.y0), g.y0, .022), at(s * g.w, g.y1, .022), .032, STEEL); S.bar(at(-g.w, g.y1, .022), at(g.w, g.y1, .022), .04, STEEL); S.lathe([[.012, -.05], [.02, .02], [.014, .06], [0, .075]], 'y', [0, q.top(g.z1 - .06) + .03, g.z1 - .07], 8, STEEL); }
  const half = S.faces.length, inn = q.track / 2 - .2, R = r + q.gap, step = q.step, n = level ? 5 : 10;
  wing(S, [...arc(zr, r, R + .02, 178, 45, n), [zr + R * .98, step + .17], [zr + R * 1.12, step + .08], [zr + R * 1.3, step + .036]], inn - .04, out, .13, body, level); // rear
  wing(S, [[zf - 1.02, step + .036], [zf - .84, step + .075], [zf - .66, step + .2], [zf - .5, step + .34], ...arc(zf, r, R, 122, -4, n)], q.valance, out, .13, body, level); // front, a long slope down to the running board
  S.box(inn - .06, out - .01, step - .02, step + .035, zr + R * 1.28, zf - 1, DARK);
  if (level) S.box(q.lamp[0] - .11, q.lamp[0] + .11, q.lamp[1] - .11, q.lamp[1] + .11, q.lamp[2] - .15, q.lamp[2] + .04, LAMP);
  else {
    S.lathe([[.02, -.2], [.09, -.14], [.128, -.02], [.128, .03]], 'z', q.lamp, 12, body); S.lathe([[.128, .03], [.12, .045]], 'z', q.lamp, 12, STEEL); S.lathe([[.12, .045], [.08, .06], [0, .068]], 'z', q.lamp, 12, LAMP); S.bar([q.lamp[0], q.lamp[1] - .1, q.lamp[2] - .06], [q.lamp[0] - .04, q.lamp[1] - .3, q.lamp[2] - .1], .035, DARK);
    for (const p of q.handles) S.box(q.wide(p) + .002, q.wide(p) + .03, q.belt(p) - .13, q.belt(p) - .11, p - .06, p + .06, STEEL); for (let i = 0; i < 8; i++) { const z = .84 + i * .075 + (q.long || 0), y = q.belt(z) - .15; S.box(q.wide(z) - .02, q.wide(z) + .004, y - .13, y + .02, z, z + .028, DARK); } // slots in the side of the bonnet
    if (q.spare) S.lathe([[0, -.1], [r * .9, -.1], [r, -.05], [r, .05], [r * .9, .1], [r * .55, .1], [0, .12]].map(([a, b]) => [a * .9, b]), 'x', [q.wide(q.spare) + .1, step + r * .98, q.spare], 16, i => i > 4 ? look(0x2a2a2a, .5) : TYRE); { const a = 2.55, z = zr + (R + .02) * Math.cos(a), y = r + (R + .02) * Math.sin(a); S.box(out - .24, out - .15, y - .01, y + .09, z - .07, z + .02, RED); }
  }
  S.mirror(half); for (const z of [zf, zr]) for (const s of [-1, 1]) wheel(S, s * q.track / 2, r, .17, z, rim, level);
  S.box(-out + .06, out - .06, .43, .51, L / 2 - .045, L / 2, STEEL); S.box(-out + .06, out - .06, .43, .51, -L / 2, -L / 2 + .045, STEEL); if (!level) for (const s of [-1, 1]) for (const e of [-1, 1]) S.box(s * .42 - .03, s * .42 + .03, .44, .49, e > 0 ? L / 2 - .3 : -L / 2 + .04, e > 0 ? L / 2 - .04 : -L / 2 + .3, DARK); return S;
}
function tinyCar(S, q, zf, zr, body, rim) {
  const out = q.size[0] / 2, [a, b] = [q.panes[0][0], q.panes.at(-1)[1]], ring = z => { const w = q.wide(z), t = q.top(z), y = Math.min(q.belt(z), t - .06), c = Math.max(0, Math.min(1, (t - y - .06) / .35)), v = mix(w * .9, q.roof, c); return [[w, q.bottom(z)], [w, y], [v, t], [-v, t], [-w, y], [-w, q.bottom(z)]].map(p => [...p, z]); }, zs = [q.cuts[0], q.rear[0], a, (a + b) / 2, b, q.shield[1], q.cuts.at(-1)];
  S.loft(zs.map(ring), (i, k) => k === 5 ? null : (k === 1 || k === 3) && (i === 2 || i === 3) || k === 2 && i === 4 ? GLASS : body, { back: body, front: look(0x6f7273, .6) });
  for (const s of [-1, 1]) { S.box(s > 0 ? .5 : -out, s > 0 ? out : -.5, .5, .84, zf - .5, zf + .46, body); S.box(s > 0 ? .55 : -out, s > 0 ? out : -.55, .5, .84, zr - .48, zr + .46, body); S.box(s > 0 ? .6 : -out, s > 0 ? out : -.6, .33, .37, zr + .46, zf - .5, DARK); for (const z of [zf, zr]) wheel(S, s * q.track / 2, q.tyre, .17, z, rim, 2); S.box(s * q.lamp[0] - .1, s * q.lamp[0] + .1, q.lamp[1] - .1, q.lamp[1] + .1, q.lamp[2] - .1, q.lamp[2] + .05, LAMP); } return S;
}
const M1 = { ...SPEC.gazM1, front: .73, tyre: .36, gap: .1, track: 1.44, step: .33, line: 0x8f1d18, rim: 0x1c1c1c, lamp: [.52, .92, 1.68], handles: [-.1, -.8], valance: .36, doors: [-.985, -.215, .29],
  wide: curve([[-2.2, .42], [-1.9, .6], [-1.4, .71], [-.6, .765], [.1, .755], [.62, .68], [.8, .61], [1.35, .43], [1.86, .31]]), roof: .585, top: curve([[-2.2, .66], [-1.95, .98], [-1.6, 1.4], [-1.15, 1.69], [-.5, 1.775], [.05, 1.76], [.3, 1.7], [.55, 1.24], [.64, 1.165], [1.35, 1.11], [1.86, 1.05]]), bottom: curve([[-2.2, .5], [-1.8, .42], [.8, .38], [1.86, .52]]), belt: curve([[-2.2, .62], [-1.9, .9], [-1.4, 1.13], [.6, 1.15], [.8, 1.1], [1.86, .98]]),
  cuts: [-2.2, -2.05, -1.88, -1.66, -1.4, -.5, .3, .42, .55, .64, .8, 1.1, 1.45, 1.86], panes: [[-1.32, -1.02], [-.92, -.26], [-.16, .28]], shield: [.3, .55], rear: [-1.66, -1.4], grille: { w: .3, y0: .52, y1: 1.02, z0: 1.98, z1: 1.88 } };
const Z101 = { ...SPEC.zis101, front: .86, tyre: .39, gap: .1, track: 1.55, step: .36, line: null, rim: 0x3a1214, lamp: [.55, .98, 2.02], handles: [-.38, -1.16], spare: 1.0, valance: .38, doors: [-1.29, -.51, .09], long: .5,
  wide: curve([[-2.72, .44], [-2.35, .66], [-1.8, .78], [-.9, .82], [0, .81], [.55, .73], [.75, .65], [1.6, .43], [2.28, .31]]), roof: .62, top: curve([[-2.72, .72], [-2.4, 1.12], [-2.05, 1.52], [-1.6, 1.77], [-.9, 1.865], [-.2, 1.855], [.12, 1.79], [.42, 1.3], [.55, 1.22], [1.5, 1.17], [2.28, 1.12]]), bottom: curve([[-2.72, .52], [-2.2, .44], [.7, .4], [2.28, .56]]), belt: curve([[-2.72, .68], [-2.3, 1.02], [-1.8, 1.19], [.45, 1.21], [.75, 1.15], [2.28, 1.04]]),
  cuts: [-2.72, -2.52, -2.3, -2.05, -1.8, -.9, .1, .24, .42, .55, .75, 1.15, 1.7, 2.28], panes: [[-1.72, -1.34], [-1.24, -.56], [-.46, .08]], shield: [.1, .42], rear: [-2.05, -1.8], grille: { w: .3, y0: .56, y1: 1.1, z0: 2.4, z1: 2.3 } };

function lorry(level) { // Ford AA type: square cab, wooden platform
  const S = new Shape(), { size: [W, H, L], base } = SPEC.gazAA, zf = L / 2 - .72, zr = zf - base, r = .4, body = paint(.45), wood = look(0x8b7350, .1), plank = look(0x76613f, .1), black = look(0x1d1d1c, .6), rim = look(0x2b3a2c, .4), z0 = .02, z1 = 1.02, w = W / 2, p0 = -L / 2, p1 = -.06;
  // cab and bonnet by rings of eight points
  const ring = (w, wt, b, m, t, z) => { const h = [[w, b], [w, m], [wt, t - .06], [wt * .8, t]].map(p => [...p, z]); return [...h, ...h.slice().reverse().map(p => [-p[0], p[1], p[2]])]; };
  S.loft([ring(.7, .68, .62, 1.2, H, z0), ring(.7, .68, .62, 1.2, H, z0 + .14), ring(.7, .68, .62, 1.2, H, z1 - .28), ring(.68, .66, .62, 1.2, H, z1 - .2), ring(.62, .64, .62, 1.16, H - .02, z1 - .12)], (i, k) => (k === 1 || k === 5) && i === 1 ? GLASS : k === 7 ? DARK : body, { back: body });
  S.quad([-.62, 1.24, z1 - .115], [.62, 1.24, z1 - .115], [.6, H - .12, z1 - .11], [-.6, H - .12, z1 - .11], GLASS).box(-.62, .62, H - .12, H - .03, z1 - .2, z1 - .02, body).box(-.6, .6, .62, 1.24, z1 - .25, z1 - .12, body); S.quad([.45, 1.35, z0 - .004], [-.45, 1.35, z0 - .004], [-.45, 1.68, z0 - .004], [.45, 1.68, z0 - .004], GLASS);
  S.loft([ring(.56, .5, .62, 1.05, 1.2, z1 - .14), ring(.42, .36, .62, .98, 1.15, 1.6), ring(.33, .3, .62, .95, 1.12, L / 2 - .5)], body, { front: DARK }).box(-.33, .33, .56, 1.12, L / 2 - .5, L / 2 - .46, look(0x3b3d3c, .5)); if (!level) for (let i = 0; i < 7; i++) S.box(-.26 + i * .085, -.24 + i * .085, .62, 1.04, L / 2 - .46, L / 2 - .445, STEEL);
  if (level < 2) { const half = S.faces.length; wing(S, [[zf - .95, .44], [zf - .72, .5], ...arc(zf, r, r + .09, 135, 6, level ? 4 : 8)], .42, .92, .1, black, level); S.box(.62, .92, .4, .44, .02, zf - .9, DARK).lathe([[.02, -.14], [.1, -.08], [.12, 0]], 'z', [.5, .98, L / 2 - .44], level ? 6 : 12, black).lathe([[.12, 0], [0, .03]], 'z', [.5, .98, L / 2 - .44], level ? 6 : 12, LAMP).mirror(half); }
  else for (const s of [-1, 1]) S.box(s > 0 ? .42 : -.92, s > 0 ? .92 : -.42, .5, .9, zf - .5, zf + .5, black).box(s * .5 - .1, s * .5 + .1, .88, 1.08, L / 2 - .5, L / 2 - .42, LAMP);
  S.box(-.72, .72, .4, .47, L / 2 - .06, L / 2, black).box(-.36, .36, .5, .62, -L / 2 + .1, L / 2 - .4, DARK).box(-w, w, .86, .95, p0, p1, plank).box(-w, w, .95, 1.4, p0, p0 + .035, wood).box(-w, w, .95, 1.5, p1 - .035, p1, wood); for (const s of [-1, 1]) S.box(s > 0 ? w - .035 : -w, s > 0 ? w : -w + .035, .95, 1.4, p0, p1, wood);
  if (!level) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = p0 + .1 + i * (p1 - p0 - .2) / 3; S.box(s * (w - .004) - .012, s * (w - .004) + .012, .84, 1.42, z - .03, z + .03, look(0x2a2a28, .3)); }
  for (const s of [-1, 1]) { wheel(S, s * .72, r, .17, zf, rim, level); wheel(S, s * .8, r, .34, zr, rim, level); } return S;
}
// long bodies: the section is the same nearly everywhere, the windows stand between posts
function coach(S, { w, foot, sill, head, roof, L, nose, posts, skin, caps }) {
  const at = z => { const e = Math.max(0, (Math.abs(z) - (L / 2 - nose)) / nose), k = 1 - .42 * e ** 2.2, d = .3 * e ** 2, h = [[w * .97 * k, foot], [w * k, foot + .12], [w * k, sill], [w * k, sill + .05], [w * .985 * k, head], [w * .93 * k, head + (roof - head) * .5 - d * .2], [w * .62 * k, roof - .06 - d * .4], [0, roof - d * .5]].map(p => [...p, z]); return [...h, ...h.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])]; };
  const zs = [...new Set(posts)].sort((a, b) => a - b); return S.loft(zs.map(at), (i, k) => k === 14 ? DARK : skin((zs[i] + zs[i + 1]) / 2, k < 7 ? k : 13 - k, k < 7 ? 1 : -1, zs[i + 1] - zs[i]), { front: caps, back: caps });
}
function trolley(level) {
  const S = new Shape(), { size: [W, H, L], base } = SPEC.yatb1, low = paint(.8), top = look(0xe9dcae, .75), roofC = look(0xc9c2a4, .4), w = W / 2, panes = [], posts = [-L / 2, -L / 2 + .3, -L / 2 + .7, L / 2 - .3, L / 2 - .7, ...(level ? [] : [-L / 2 + .1, L / 2 - .1])], n = 7, from = -L / 2 + .95, step = (L - 1.95) / n;
  if (level > 1) { panes.push([from, from + n * step]); posts.push(...panes[0]); } else for (let i = 0; i < n; i++) { const a = from + i * step + .07, b = a + step - .14; panes.push([a, b]); posts.push(a, b); }
  const doors = [0, n - 1], glass = z => panes.findIndex(([a, b]) => z > a && z < b); // doors on the right side only, in front and at the back
  coach(S, { w, foot: .36, sill: 1.32, head: 2.12, roof: H, L, nose: .95, posts, caps: low, skin: (z, m, s, d) => { const i = glass(z); if (m === 3 && i >= 0) return LIT; if (level < 2 && s < 0 && doors.includes(i) && m === 1 && d > .5) return look(0x31454f, .8); return m <= 1 ? low : m === 2 ? look(0x8c2a20, .7) : m <= 4 ? top : roofC; } });
  for (const e of [-1, 1]) { const z = e * (L / 2 + .004); S.quad(...[[-.71, 1.3], [.71, 1.3], [.71, 2.2], [-.71, 2.2]].map(([x, y]) => [x * e, y, z - e * .002]), top).quad(...[[-.62, 1.38], [.62, 1.38], [.62, 2.02], [-.62, 2.02]].map(([x, y]) => [x * e, y, z]), LIT); if (!level) S.box(-.02, .02, 1.38, 2.02, Math.min(z, z + e * .012), Math.max(z, z + e * .012), top); }
  for (const x of [-.55, .55]) { if (level > 1) S.box(x - .12, x + .12, .7, .94, L / 2, L / 2 + .04, LAMP); else S.lathe([[.13, 0], [.11, .04], [0, .06]], 'z', [x, .82, L / 2 - .005], level ? 6 : 12, LAMP); S.box(x - .06, x + .06, .7, .8, -L / 2 - .03, -L / 2 + .01, RED); }
  S.box(-.75, .75, H - .04, H + .2, -1.6, .9, roofC); if (level < 2) for (const s of [-1, 1]) S.bar([s * .28, H + .3, -.4], [s * .3, WIRE, -L / 2 - 1.2], .05, DARK).box(s * .28 - .1, s * .28 + .1, H + .15, H + .34, -.55, -.2, DARK);
  const zf = L / 2 - 2.05; for (const s of [-1, 1]) for (const z of [zf, zf - base]) wheel(S, s * (w - .15), .5, .28, z, look(0x35424a, .5), level); return S;
}
function tram(level) {
  const S = new Shape(), { size: [W, , L] } = SPEC.km, w = W / 2, low = look(0x7c1f1b, .6), top = look(0xdccb98, .55), roofC = look(0x77736a, .2), line = look(0xe8dcae, .5), n = 10, ends = 1.45, from = -L / 2 + ends + .12, step = (L - 2 * ends - .24) / n, panes = [], posts = [-L / 2, -L / 2 + .25, L / 2 - .25, ...(level ? [] : [-L / 2 + .1, L / 2 - .1])], span = (a, b) => { panes.push([Math.min(a, b), Math.max(a, b)]); posts.push(a, b); };
  if (level > 1) span(from, -from); else for (let i = 0; i < n; i++) span(from + i * step + .06, from + (i + 1) * step - .06); for (const e of [-1, 1]) span(e * (L / 2 - .42), e * (L / 2 - ends - .02));
  const glass = z => panes.findIndex(([a, b]) => z > a && z < b), door = z => Math.abs(z) > L / 2 - ends && Math.abs(z) < L / 2 - .4;
  coach(S, { w, foot: .72, sill: 1.58, head: 2.5, roof: 3.02, L, nose: .5, posts, caps: low, skin: (z, m) => { if (m === 3 && glass(z) >= 0) return LIT; if (door(z) && m === 1) return look(0x591411, .6); return m <= 1 ? low : m === 2 ? line : m <= 4 ? top : roofC; } }); // the last fields at both ends are the doors, on both sides
  S.loft([-L / 2 + 1.7, L / 2 - 1.7].map(z => [[.62, 2.96], [.6, 3.24], [.4, 3.38], [-.4, 3.38], [-.6, 3.24], [-.62, 2.96]].map(p => [...p, z])), (i, k) => k === 5 ? null : k === 0 || k === 4 ? look(0x3b423f, .7) : roofC, { front: roofC, back: roofC }); // raised middle of the roof with small panes
  for (const e of [-1, 1]) {
    const z = e * (L / 2 + .004), q = (x0, x1) => S.quad(...[[x0, 1.62], [x1, 1.62], [x1, 2.44], [x0, 2.44]].map(([x, y]) => [x * e, y, z]), LIT), out = (x0, x1, y0, y1, d, l) => S.box(x0, x1, y0, y1, Math.min(z, z + e * d), Math.max(z, z + e * d), l); { const g = z - e * .002; S.quad(...[[-.6, 1.5], [.6, 1.5], [.6, 2.62], [-.6, 2.62]].map(([x, y]) => [x * e, y, g]), top); } if (level > 1) q(-.52, .52); else { q(-.52, -.2); q(-.16, .16); q(.2, .52); }
    if (level || e < 0) out(-.13, .13, 1.15, 1.41, .05, e > 0 ? LAMP : RED); else S.lathe([[.16, -.01], [.165, .05], [.13, .075]], 'z', [0, 1.28, z], 16, STEEL).lathe([[.13, .075], [.08, .1], [0, .11]], 'z', [0, 1.28, z], 16, LAMP); out(-.24, .24, 2.62, 2.9, .03, look(0xe9e2cc, .3)); if (!level) { const g = z + e * .036, p = (x, y) => [x * e, y, g]; S.bar(p(-.075, 2.66), p(0, 2.86), .026, look(0x8a1512, .4), .006).bar(p(.075, 2.66), p(0, 2.86), .026, look(0x8a1512, .4), .006).bar(p(-.045, 2.73), p(.045, 2.73), .022, look(0x8a1512, .4), .006); } // the letter of the line
    out(-.8, .8, .66, .8, .12, DARK); out(-.09, .09, .55, .72, .26, DARK);
  }
  if (!level) for (const s of [-1, 1]) { // joints of the side sheets, gutter, doors with handrails and steps: simplified, ours
    const side = (d0, d1, y0, y1, z0, z1, l) => S.box(Math.min(s * (w + d0), s * (w + d1)), Math.max(s * (w + d0), s * (w + d1)), y0, y1, z0, z1, l); for (let i = 1; i < n; i++) side(-.01, .005, .86, 1.52, from + i * step - .006, from + i * step + .006, DARK); side(-.05, .035, 2.58, 2.615, -L / 2 + .7, L / 2 - .7, roofC); side(-.01, .012, 2.52, 2.575, -1.5, 1.5, look(0xe9e2cc, .3));
    for (const e of [-1, 1]) { const m = e * (L / 2 - ends + .5); side(-.01, .006, .84, 1.54, m - .008, m + .008, DARK); side(-.28, .03, .46, .5, m - .46, m + .46, DARK); for (const d of [-.53, .53]) S.bar([s * (w + .045), .98, m + d], [s * (w + .045), 1.78, m + d], .028, STEEL); }
  }
  for (const c of [-3.35, 3.35]) { S.box(-.95, .95, .34, .62, c - 1.25, c + 1.25, DARK); if (level < 2) for (const z of [c - .75, c + .75]) for (const s of [-1, 1]) { const f = S.faces.length; S.lathe([[.41, -.07], [.41, .05], [.36, .06], [0, .03]], 'x', [.762, .41, z], level ? 8 : 16, look(0x4a4744, .5)); if (s < 0) flip(S, f); } else S.box(-.8, .8, 0, .5, c - 1.1, c + 1.1, DARK); }
  S.box(-.75, .75, .42, .72, -1.6, 1.6, DARK); for (const s of [-1, 1]) S.bar([s * .5, 3.38, .55], [s * .62, WIRE - .03, -.62], .035, DARK); S.bar([-.72, WIRE, -.62], [.72, WIRE, -.62], .05, look(0x9a7a4a, .6)).box(-.6, .6, 3.36, 3.44, .3, .8, DARK); return S; // the bow leans back on the wire
}
const MAKE = { gazM1: l => car(M1, l), zis101: l => car(Z101, l), gazAA: lorry, yatb1: trolley, km: tram };
export const vehicle = (kind, level = 0) => MAKE[kind](level);
