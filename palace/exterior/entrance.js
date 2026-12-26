// The 1939 entrance in stone. Parts are merged by material, so the whole front is a few draw calls.
// Sizes and how sure they are: entrance-dimensions.json. Call after applyStone(), applyFacade() and applyFlutes().
import * as THREE from 'three';
import { buildBoxes } from './foyer-model.js';
import { buildEntrance } from './entrance-model.js';
export const SKIN = .3; // granite on the outer face of the foyer wall, metres, assumed
const LEVEL = { documented: 0x4f86c6, derived: 0x5fa777, assumed: 0xe08a3c, uncertain: 0xb05fc4 }; // same colours as on the interior page
const SIDES = 24, DARK = new Set(['stairs', 'stairSide', 'terrace']);
const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]; // axis, direction
class Merged {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.color = []; this.groove = []; this.grooveStyle = []; }
  vertex(p, n, uv, g = [0, 0, 0, 0], s = [0, 0, 0, 0], c) { this.position.push(...p); this.normal.push(...n); this.uv.push(...uv); this.groove.push(...g); this.grooveStyle.push(...s); if (c) this.color.push(c.r, c.g, c.b); }
  box({ min, max }, c, skip = []) {
    for (const [a, d] of FACES) {
      if (skip.some(([x, y]) => x === a && y === d)) continue;
      const u = (a + 1) % 3, v = (a + 2) % 3, n = [0, 0, 0], q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; n[a] = d;
      for (const [i, j] of d > 0 ? q : q.map(([i, j]) => [j, i])) {
        const p = []; p[a] = d > 0 ? max[a] : min[a]; p[u] = i ? max[u] : min[u]; p[v] = j ? max[v] : min[v];
        this.vertex(p, n, a === 1 ? [p[0], p[2]] : [p[0] * n[2] - p[2] * n[0], p[1]], undefined, undefined, c); // metres, as in metreUV()
      }
    }
  }
  // shaft with stepped ribs from the groove texture: no triangles are spent on the ribs
  column({ x, z, r, y0, y1 }, ribs) {
    const spacing = 2 * Math.PI * r / ribs, mid = (y0 + y1) / 2, half = (y1 - y0) / 2, style = [spacing, .9, 0, 0];
    for (let i = 0; i < SIDES; i++) {
      const at = [i, i + 1].map(k => { const a = k / SIDES * 2 * Math.PI; return { n: [Math.sin(a), 0, Math.cos(a)], arc: a * r }; });
      for (const [k, y] of [[0, y0], [1, y0], [1, y1], [0, y0], [1, y1], [0, y1]]) { const { n, arc } = at[k]; this.vertex([x + n[0] * r, y, z + n[2] * r], n, [arc + x * 3.7 + z, y], [arc, 99, y - mid, half - .6], style); }
    }
  }
  mesh(name, material) {
    const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['groove', 4], ['grooveStyle', 4]]) if (this[k].length) g.setAttribute(k, new THREE.Float32BufferAttribute(this[k], n));
    const m = new THREE.Mesh(g, material); m.name = name; m.castShadow = m.receiveShadow = true; return m;
  }
}
// Under a roof only part of the sky is seen. Estimated from the depth behind the opening and the height below its top edge.
function roofed(source, E, glow = 0) {
  // Limits stay 5-10 cm off the wall faces: a limit exactly on a face gives speckles.
  const V = E.values, f = x => Number(x).toFixed(3), m = source.clone(), before = source.onBeforeCompile, key = source.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(source, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPlace;
      float skyPart() {
        float side = abs(vPlace.x), below = ${f(V.floorY.v + V.soffit.v)} - vPlace.y, deep = 0.;
        if (below < -.01 || side > ${f(V.wingOuterX.v - 1.9)} || vPlace.y < ${f(V.floorY.v - .05)}) return 1.;
        if (side > 77.6 && vPlace.z > ${f(V.wingRoomFrontZ.v - .01)}) return 1.; // outside, beside the front pier
        if (side > ${f(V.linkX.v - .05)} && vPlace.z < ${f(V.backWallZ.v[0] + .01)}) return 1.; // outer side of the block beside the foyer
        deep = side < ${f(V.wingInnerX.v)} ? ${f(V.pierZ.v[1])} - vPlace.z : min(side - ${f(V.wingInnerX.v)}, ${f(V.wingFrontZ.v)} - vPlace.z);
        if (deep <= 0.) return 1.; below = max(below, .5);
        return mix(.34, 1., 1. - deep / sqrt(deep * deep + below * below));
      }`).replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float part = skyPart(); reflectedLight.indirectDiffuse *= part; reflectedLight.indirectSpecular *= part; ${glow ? `totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .9, .74) * ${f(glow)};` : ''} }`);
  };
  m.customProgramCacheKey = () => key + '-roofed-' + glow; m.needsUpdate = true; return m;
}
// flat colours close to the marbles of the interior page
const INSIDE = { stone: 0xb3a596, pylon: 0xd2ab70, floor: 0x6b4d36, light: 0xd4cdbf, ceiling: 0xcfc8bc, dark: 0x3b3a3c, metal: 0x5a4630, mosaic: 0xa9a294, glow: 0xfff2dc };
export async function stoneEntrance(model, scene, materials, sizes, foyer) {
  const load = f => fetch(f).then(r => r.json()), [D, E] = await Promise.all([foyer || load('../dimensions.json'), sizes || load('../entrance-dimensions.json')]);
  const { boxes: all, columns } = buildEntrance(E), V = E.values, F = V.floorY.v, Z = V.foyerZ.v, stone = new Merged(), dark = new Merged(), inside = new Merged(), DOWN = [[1, -1]];
  // Near parts go first: seen from the square, the hidden ones are then skipped by the depth test.
  const near = (a, b) => b.max[2] - a.max[2], boxes = all.filter(b => b.id !== 'stairs').sort(near), steps = all.filter(b => b.id === 'stairs').sort(near);
  // Only the visible part of each step. Whole boxes would paint 43 hidden fronts over each other.
  steps.forEach((b, i) => dark.box({ min: [b.min[0], i ? steps[i - 1].max[1] : 0, b.min[2]], max: b.max }, null, [...DOWN, [0, 1], [0, -1], [2, -1]]));
  for (const b of boxes) {
    if (b.id === 'sideSlot') { inside.box(b, new THREE.Color(0x141a20)); continue; } // window or opening: unknown
    if (!DARK.has(b.id)) { stone.box(b, null, b.min[1] <= F + .01 ? DOWN : []); continue; }
    dark.box(b, null, b.id === 'terrace' ? [...DOWN, [1, 1]] : DOWN);
    if (b.id === 'terrace') stone.box({ min: [b.min[0], F, b.min[2]], max: [b.max[0], F, b.max[2]] }, null, [...DOWN, [0, 1], [0, -1], [2, 1], [2, -1]]); // paving
  }
  for (const c of [...columns].sort((a, b) => b.z - a.z)) stone.column(c, V.columnRibs.v);
  for (const b of buildBoxes(D, 'portal')) {
    if (b.look === 'glass') continue; // doors or windows: unknown, so the gaps stay open
    const at = { min: [b.min[0], b.min[1] + F, b.min[2] + Z], max: [b.max[0], b.max[1] + F, b.max[2] + Z] };
    if (b.id === 'facadePier') { const cut = at.max[2] - SKIN; stone.box({ min: [at.min[0], at.min[1], cut], max: at.max }, null, DOWN); at.max[2] = cut; } // granite on the side of the front hall
    if (b.id === 'floor') at.max[1] += .02; if (b.id === 'passage' || b.id === 'aisleCeiling') at.max[2] = Math.min(at.max[2], D.values.facadeInnerZ.v + Z);
    inside.box(at, new THREE.Color(INSIDE[b.look] ?? INSIDE.stone));
  }
  let labradorite; model.traverse(m => { if (m.isMesh && m.material.name === 'labradorite') labradorite = m.material; });
  const group = new THREE.Group(); group.name = 'entrance-1939';
  group.add(stone.mesh('entrance-1939:granite', roofed(materials.pilaster, E)), dark.mesh('entrance-1939:plinth', labradorite || materials.granite),
    inside.mesh('entrance-1939:foyer', roofed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), E, .22)));
  for (const m of group.children) m.renderOrder = -1; // the front hides much of the building behind it
  model.traverse(m => { if (m.isMesh && /^(main-portico|portico-openings|entrance|entrance-frieze|front-stairs|facade-ornaments|entry-relief)/.test(m.name)) m.visible = false; });
  // the same shapes coloured by how sure they are, made on the first request
  let levels; const showLevels = on => {
    if (on && !levels) {
      const g = new Merged(), c = l => new THREE.Color(LEVEL[l]);
      for (const b of all) g.box(b, c(b.level), DOWN);
      for (const b of columns) g.box({ min: [b.x - b.r * .8, b.y0, b.z - b.r * .8], max: [b.x + b.r * .8, b.y1, b.z + b.r * .8] }, c(b.level), DOWN);
      for (const b of buildBoxes(D, 'portal')) if (b.look !== 'glass') g.box({ min: [b.min[0], b.min[1] + F + (b.id === 'floor' ? .02 : 0), b.min[2] + Z], max: [b.max[0], b.max[1] + F + (b.id === 'floor' ? .02 : 0), b.max[2] + Z] }, c(b.level));
      levels = g.mesh('entrance-1939:levels', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); scene.add(levels);
    }
    if (levels) levels.visible = on; group.visible = !on;
  };
  scene.add(group); return { showLevels, meshes: group.children.length, columns: columns.length, triangles: group.children.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0) };
}
