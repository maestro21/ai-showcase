// Rebuilds the outline of the Palace by the drawings of 1939 (?massing=1939). A study of the volumes: the facades repeat the pattern of our model, they are not a copy of the drawings.
// Round parts and the statue are moved and resized, the rectangular steps and the missing parts are built from massing.js.
// Call right after the model is loaded: new parts have the names and materials of the old ones, so stone, ribs and windows come from the same code.
import * as THREE from 'three';
import { MASSING } from './massing.js';
const M = MASSING[1939], OUT = 2.15, PITCH = 8.1; // how far the piers stand out, distance between them, as in our model
const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// moves every side of a convex outline outwards by d metres
function grow(r, d) { const n = r.length, side = i => { const a = r[i], b = r[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; return [a[0] + nx * d, a[1] + nz * d, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; return r.map((_, i) => { const [ax, az, au, av] = side((i + n - 1) % n), [bx, bz, bu, bv] = side(i), c = au * bv - av * bu; if (Math.abs(c) < 1e-6) return [bx, bz]; const t = ((bx - ax) * bv - (bz - az) * bu) / c; return [ax + au * t, az + av * t]; }); }
class Part {
  constructor() { this.p = []; this.n = []; }
  quad(a, b, c, d, n) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), turn = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0; for (const v of turn ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { this.p.push(...v); this.n.push(...n); } }
  prism(r, y0, y1, bottom = false) { r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]); }); for (let i = 1; i + 1 < r.length; i += 2) { const q = [r[0], r[i], r[i + 1], r[(i + 2) % r.length]]; this.quad(...q.map(v => [v[0], y1, v[1]]), [0, 1, 0]); if (bottom) this.quad(...q.map(v => [v[0], y0, v[1]]), [0, -1, 0]); } }
  mesh(name, material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: material })); m.name = name + material; return m; }
}
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// a block with piers and windows between them. hidden(x, z): places covered by another part, nothing is spent there
function block(P, ring, y0, y1, hidden, { rows = y1 - y0 > 26 ? 2 : 1, tall = false } = {}) {
  const r = area(ring) > 0 ? ring : [...ring].reverse(), core = grow(r, -OUT), h = y1 - y0; P.limestone.prism(core, y0, y1 - .2); P.pilaster.prism(grow(core, .8), y0, y0 + 1.5); P.pilaster.prism(grow(core, 1.1), y1 - 2.4, y1, true); P.roof.prism(grow(core, .45), y1 - .2, y1 + .3);
  core.forEach((a, i) => {
    const b = core[(i + 1) % core.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = uz, nz = -ux, n = Math.max(1, Math.round((l - 5) / PITCH)), first = l < 20 ? 0 : 2.5, step = (l - 2 * first) / n;
    const box = (part, at, wide, out0, out1, lo, hi) => { const c = (u, o) => [a[0] + ux * u + nx * o, a[1] + uz * u + nz * o], q = [c(at - wide / 2, out0), c(at + wide / 2, out0), c(at + wide / 2, out1), c(at - wide / 2, out1)]; if (hidden(...c(at, 1.5), lo, hi)) return; part.prism(q, lo, hi, true); };
    for (let k = 0; k <= n; k++) if (first || k < n) box(P.pilaster, first + k * step, 2.07, -.15, OUT, y0 + 2, y1 - 2);
    for (let k = 0; k < n; k++) for (let j = 0; j < rows; j++) { const high = h * (tall ? .62 : rows > 1 ? .18 : .36), mid = y0 + h * (tall ? .45 : rows > 1 ? .37 + .24 * j : .49), at = first + (k + .5) * step, wide = Math.min(3.6, step - 2.6); box(P.window, at, wide, 0, .37, mid - high / 2, mid + high / 2); box(P['bronze-frame'], at, wide + .16, 0, .5, mid - high / 2 + .1, mid - high / 2 + .55); }
  });
}
// Parts are drawn a little inside their lines, because the piers stand out to the line. One that leans on another part is drawn on into it, otherwise a slot stays open between them.
// The corner blocks go on into the solid wall between the entrance and the body (link in entrance-model.js), under the front step.
const inset = id => id === 'stylobate' ? .5 : id === 'emblem' || id === 'stage' ? 0 : OUT;
function lean(b) {
  const to = (side, back, from, till) => { const c = M.boxes.find(c => c !== b && (c[0] === 'stylobate') === (b[0] === 'stylobate') && c[back] === b[side] && c[from] <= b[from] && c[till] >= b[till] && Math.min(c[4], b[4]) - Math.max(c[3], b[3]) > (b[0] === 'corner' ? 0 : 1)); return c ? inset(b[0]) + inset(c[0]) + .3 : 0; };
  const [id, x0, x1, y0, y1, z0, z1] = b; return [id, x0 - to(1, 2, 5, 6), x1 + to(2, 1, 5, 6), y0, y1, z0 - to(5, 6, 1, 2), z1 + to(6, 5, 1, 2)];
}
export function massing1939(model) {
  model.updateMatrixWorld(true); const drop = [], ours = MASSING.current.rounds, S = M.statue;
  model.traverse(o => {
    if (!o.isMesh) return; const drum = o.name.match(/^drum-(\d)/), g = o.geometry; if (/^(podium|stylobate)/.test(o.name)) { drop.push(o); return; } if (!drum && !/^statue/.test(o.name)) return;
    const p = g.attributes.position, e = o.matrixWorld.elements; // the parts have no turns, only places
    if (drum) { const i = +drum[1] - 1, [, r, y0, y1] = ours[i], [, R, Y0, Y1] = M.rounds[i], k = R / r, s = (Y1 - Y0) / (y1 - y0); for (let j = 0; j < p.count; j++) { const y = p.getY(j) + e[13]; p.setXYZ(j, (p.getX(j) + e[12]) * k - e[12], (y > y1 ? Y1 + y - y1 : Y0 + (y - y0) * s) - e[13], (p.getZ(j) + e[14]) * k - e[14]); } }
    else { const k = /pedestal/.test(o.name) ? 1 : S.height / (o.name.startsWith('statue-v6-') ? 100 : 93); for (let j = 0; j < p.count; j++) p.setXYZ(j, (p.getX(j) + e[12]) * k - e[12], S.base + (p.getY(j) + e[13] - 315) * k - e[13], (p.getZ(j) + e[14]) * k - e[14]); }
    p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  });
  for (const o of drop) o.removeFromParent();
  const P = Object.fromEntries(['limestone', 'pilaster', 'window', 'bronze-frame', 'roof'].map(k => [k, new Part()])), plinth = new Part(), paving = new Part(), boxes = M.boxes.map(lean), rings = M.rings.map(([id, y0, y1, r]) => [id, y0, y1, r.map(([x, z]) => [x, z === -82 ? z + 2 * OUT + .3 : z])]), covers = [...boxes, ...rings.map(([id, y0, y1, r]) => [id, ...[0, 1].flatMap(k => [Math.min, Math.max].map(f => f(...r.map(p => p[k]))))].toSpliced(3, 0, y0, y1))];
  const box = covers.filter(c => c[0] !== 'smallHall'), room = (x, z, hi) => Math.abs(x) < 75 && z > 79 && z < 113 && hi < 37, // the foyer stands here with its own back wall
    hidden = own => (x, z, lo, hi) => room(x, z, hi) || box.some(c => c !== own && c[0] !== 'stylobate' && x > c[1] + OUT && x < c[2] - OUT && z > c[5] + OUT && z < c[6] - OUT && lo > c[3] - 3 && hi < c[4] + .5);
  for (const b of box) { const [id, x0, x1, y0, y1, z0, z1] = b, r = rect(x0, x1, z0, z1); if (id === 'stylobate') { plinth.prism(r, y0, y1 - .15); paving.prism(grow(r, -.5), y1 - .15, y1); } else if (id === 'emblem' || id === 'stage') { P.limestone.prism(r, y0, y1); P.pilaster.prism(grow(r, .5), y1 - 2, y1 + .4, true); } else block(P, r, y0, y1, hidden(b), { tall: id === 'corner' }); }
  for (const [id, y0, y1, r] of rings) { const q = area(r) > 0 ? r : [...r].reverse(); if (id === 'stylobate') { plinth.prism(q, y0, y1 - .15); paving.prism(q, y1 - .15, y1); } else block(P, q, y0, y1, hidden(null)); }
  { const [, x0, x1, y0, y1, z0, z1] = boxes.find(b => b[0] === 'smallHall'); block(P, rect(x0, x1, z0, z1), y0, y1, hidden(null)); }
  for (const [k, part] of Object.entries(P)) model.add(part.mesh('podium-1939:', k)); model.add(plinth.mesh('stylobate:', 'granite'), paving.mesh('stylobate:', 'limestone')); return model;
}
// the narrow corner towers of the round parts stay smooth, as in applyFlutes(): 2 m wide before the resize
export const ribbed = (face, name) => { const i = name.match(/^drum-(\d)/)?.[1] - 1; return !(i >= 0) || Math.abs(Math.hypot(face.max.x - face.min.x, face.max.z - face.min.z) - 2 * M.rounds[i][1] / MASSING.current.rounds[i][1]) > .03; };
