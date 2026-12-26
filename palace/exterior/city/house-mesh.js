// Draws the invented houses of houses.js: one instanced mesh for each type of facade, one for all balconies and chimneys.
import * as THREE from 'three';
import { TYPES, houses, shape, place, chimney, BALCONY } from './houses.js';
import { VERTEX_HEAD, VERTEX_SIZE, VERTEX_PLACE, FRAGMENT_HEAD, FRAGMENT_COLOUR, FRAGMENT_ROUGH, FRAGMENT_NORMAL, FRAGMENT_LAMP } from './house-shader.js';
const KINDS = ['classic', 'modern', 'old'], cells = ([a, b, c, d]) => new THREE.Vector4(a / 3.3, b / 3.3, c / 3.3, d / 3.3), after = (text, name, code) => text.replace(`#include <${name}>`, `#include <${name}>${code}`), instead = (text, name, code) => text.replace(`#include <${name}>`, code);
function dress(sheet, type, dusk) {
  const T = TYPES[type], m = sheet.clone(); m.vertexColors = false; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { dusk, trim: { value: new THREE.Color(T.trim) }, opening: { value: cells(T.opening) }, shop: { value: cells(T.shop) }, door: { value: new THREE.Vector3(...T.door) } });
    // the sheet is read by our own code, its place only gives the direction of the relief
    let v = instead(s.vertexShader.replace('void main() {', VERTEX_HEAD + '\nvoid main() {'), 'uv_vertex', VERTEX_SIZE + '\nvMapUv = vNormalMapUv = vRoughnessMapUv = vWall.xy;'); v = after(v, 'beginnormal_vertex', '\nobjectNormal *= houseSize;'); s.vertexShader = after(v, 'begin_vertex', VERTEX_PLACE);
    let f = s.fragmentShader.replace('void main() {', FRAGMENT_HEAD + '\nvoid main() {'); f = instead(f, 'map_fragment', FRAGMENT_COLOUR); f = instead(f, 'roughnessmap_fragment', FRAGMENT_ROUGH); f = instead(f, 'normal_fragment_maps', FRAGMENT_NORMAL); s.fragmentShader = after(f, 'emissivemap_fragment', FRAGMENT_LAMP);
  }; m.customProgramCacheKey = () => 'city-houses'; return m;
}
const list = (n, size, f) => { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) a.set(f(i), i * size); return a; };
// add: adds a mesh to the city, see city.js. ground: height of the streets
export function createHouses(data, sheets, dusk, ground, add) {
  const all = houses(data), colour = h => new THREE.Color(h).toArray(), D = new THREE.Object3D(), put = (mesh, i, x, y, z, sx, sy, sz, turn, lean = 0) => { D.position.set(x, y, z); D.scale.set(sx, sy, sz); D.rotation.set(lean, turn, 0, 'YXZ'); D.updateMatrix(); mesh.setMatrixAt(i, D.matrix); }, done = mesh => { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); };
  for (const [type, T] of Object.entries(TYPES)) {
    const own = all.filter(q => q.type === type), s = shape(type), g = new THREE.BufferGeometry(), sheet = colour(T.sheet), each = (name, size, f) => g.setAttribute(name, new THREE.InstancedBufferAttribute(list(own.length, size, i => f(own[i])), size)), corner = (name, a, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
    corner('position', s.at, 3); corner('normal', s.normal, 3); corner('uv', s.at.filter((_, i) => i % 3 !== 2), 2); corner('grow', s.grow, 3); corner('face', s.face, 4); g.setIndex(s.index);
    each('house', 4, q => [q.floors, q.seed, q.brick ? 1 : 0, q.extra ? KINDS.indexOf(type) + 1 : 0]); each('tone', 3, q => colour(q.wall).map((v, i) => v / sheet[i])); each('cover', 3, q => colour(q.roof));
    const mesh = add(g, dress(sheets[type], type, dusk), 0, 'infill', true, own.length); own.forEach((q, i) => put(mesh, i, q.x, ground, q.z, q.l, q.h, q.d, q.a)); done(mesh); mesh.name = 'houses: ' + type;
  }
  // a box without its back: that side of a balcony is at the wall, that of a chimney is turned down into the roof
  const box = new THREE.BoxGeometry(1, 1, 1); box.setIndex([...box.index.array].slice(0, 30)); const n = all.reduce((s, q) => s + q.balconies.length + q.chimneys.length, 0), small = add(box, new THREE.MeshStandardMaterial({ roughness: .9 }), 0, 'infill', false, n), c = new THREE.Color(); let i = 0; small.name = 'houses: balconies and chimneys';
  for (const q of all) {
    for (const [u, s, y] of q.balconies) { const [x, z] = place(q, u, s * (q.d + BALCONY.deep) / 2); put(small, i, x, ground + y + BALCONY.high / 2, z, BALCONY.half * 2, BALCONY.high, BALCONY.deep, q.a + (s < 0 ? Math.PI : 0)); small.setColorAt(i++, c.set(TYPES[q.type].trim)); }
    for (const p of q.chimneys) { const k = chimney(q, p), [x, z] = place(q, k.u, k.v); put(small, i, x, ground + (k.y0 + k.y1) / 2, z, k.wide, k.deep, k.y1 - k.y0, q.a, -Math.PI / 2); small.setColorAt(i++, c.set(q.seed % 3 ? 0x8a4f40 : 0xb0a694)); }
  }
  done(small); small.instanceColor.needsUpdate = true; return { all, small };
}
