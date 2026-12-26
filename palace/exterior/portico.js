// Tall openings between the piers of the two porticos. The shape is approximate, see PORTICO-SOURCES.md.
// Call after beautify(), before applyStone(). Address: ?portico=wide (default), narrow or closed.
// The front wall of each portico is a plain box face; it is replaced by the same face with openings, reveals and glass.
import * as THREE from 'three';
const INSET = .12; // the piers go a little into the wall, so the reveals must not lie in the plane of their sides
export const PORTICO = {
  centres: [-46, -40, -34, -28, 28, 34, 40, 46], // middle of the gaps between the piers of our model
  width: 2.2,   // the whole gap: pier pitch 6 minus pier width 3.8, both from our model
  bottom: 11.6, // top of the stone strip under the piers in our model; the 1939 photos show no sill
  top: 33.5,    // top of the old hidden windows of our model; 0.69 of the portico height, about 0.65 on the 1939 photo
  depth: 2.2,   // assumed: as deep as it is wide. The photos show deep openings, but no figure
};
// The 1939 photos show fewer piers and wider openings: width to height is about 0.42. Taking out every second pier of our
// own grid gives 0.36 without inventing a new spacing.
export const WIDE = { ...PORTICO, centres: [-43, -31, 31, 43], width: 8.2, dropPiers: [-43, -31, 31, 43] };
function dropPiers(model, centres) {
  model.traverse(m => {
    if (!m.isMesh || !/^main-portico:?(pilaster|granite)/.test(m.name)) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 6) {
      let x0 = 1e9, x1 = -1e9; for (let k = i; k < i + 6; k++) { x0 = Math.min(x0, p.getX(k)); x1 = Math.max(x1, p.getX(k)); }
      if (!centres.some(c => x0 > c - 2.5 && x1 < c + 2.5)) for (let k = i; k < i + 6; k++) keep.push(k);
    }
    const out = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap(k => Array.from({ length: a.itemSize }, (_, j) => a.getComponent(k, j))), a.itemSize));
    m.geometry = out;
  });
}
export function applyPortico(model, windowMaterial, variant = 'wide') {
  return variant === 'closed' ? 0 : openPortico(model, windowMaterial, variant === 'narrow' ? PORTICO : WIDE);
}
export function openPortico(model, windowMaterial, o = PORTICO) {
  model.traverse(m => { if (/^main-portico:?window/.test(m.name)) m.visible = false; }); // old windows, hidden inside the wall
  if (o.dropPiers) dropPiers(model, o.dropPiers);
  let wall; model.traverse(m => { if (m.isMesh && /^main-portico:?limestone/.test(m.name)) wall = m; }); if (!wall) throw Error('portico wall not found');
  const g = wall.geometry.index ? wall.geometry.toNonIndexed() : wall.geometry, p = g.attributes.position, n = g.attributes.normal, pos = [], nor = [], glass = [];
  const quad = (out, a, b, c, d, m) => { for (const v of [a, b, c, a, c, d]) out.push(...v); if (m) for (let i = 0; i < 6; i++) nor.push(...m); };
  let cut = 0;
  for (let i = 0; i < p.count; i += 6) {
    if (n.getZ(i) < .9) { for (let k = i; k < i + 6; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); } continue; }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const z = p.getZ(i), back = z - o.depth;
    for (let k = i; k < i + 6; k++) { x0 = Math.min(x0, p.getX(k)); x1 = Math.max(x1, p.getX(k)); y0 = Math.min(y0, p.getY(k)); y1 = Math.max(y1, p.getY(k)); }
    const front = (a, b, c, d) => quad(pos, [a, c, z], [b, c, z], [b, d, z], [a, d, z], [0, 0, 1]); let from = x0;
    for (const c of o.centres.filter(c => c > x0 && c < x1)) {
      const l = c - o.width / 2 + INSET, r = c + o.width / 2 - INSET, b = o.bottom, t = o.top; cut++;
      front(from, l, y0, y1); front(l, r, y0, b); front(l, r, t, y1); from = r;
      quad(pos, [l, b, z], [l, b, back], [l, t, back], [l, t, z], [1, 0, 0]); quad(pos, [r, b, back], [r, b, z], [r, t, z], [r, t, back], [-1, 0, 0]);
      quad(pos, [l, b, z], [r, b, z], [r, b, back], [l, b, back], [0, 1, 0]); quad(pos, [l, t, back], [r, t, back], [r, t, z], [l, t, z], [0, -1, 0]);
      quad(glass, [l, b, back], [r, b, back], [r, t, back], [l, t, back]);
    }
    front(from, x1, y0, y1);
  }
  const make = (a, m) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(m || a.flatMap((_, i) => i % 3 ? [] : [0, 0, 1]), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(a.length / 3 * 2), 2)); return q; };
  wall.geometry = make(pos, nor);
  const panes = new THREE.Mesh(make(glass), windowMaterial); panes.name = 'portico-openings:window'; panes.receiveShadow = true; wall.parent.add(panes); return cut;
}
