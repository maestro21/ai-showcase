// Draws the people who walk. Every point of the figures reads its place from a table with 16 moments of a double step (people-tools/walk.mjs), the graphics card blends two of them.
// One draw call for the people, one for their shadows, one for the dark spots under their feet.
import * as THREE from 'three';
import { FLAT } from './plan.js'; import { shadowMaterial, contactTexture } from './look.js';
const FINE = 280, MIDDLE = 60, WIDE = 2048; // a person taller than this on the screen, in pixels, gets the fine or the middle mesh
const get = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r; });

export async function loadWalk(base, { small = false } = {}) {
  const [file, blob] = await Promise.all([get(base + 'walk.bin').then(r => r.arrayBuffer()), get(base + 'walk.webp').then(r => r.blob())]), length = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))), start = 4 + length;
  const plain = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let image = await createImageBitmap(blob, plain); if (small) image = await createImageBitmap(image, { ...plain, resizeWidth: image.width / 2, resizeHeight: image.height / 2, resizeQuality: 'high' });
  const picture = new THREE.Texture(image); Object.assign(picture, { flipY: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, needsUpdate: true });
  const rows = Math.ceil(head.points / WIDE), cells = new Int16Array(rows * WIDE * 4); cells.set(new Int16Array(file, start + head.table, head.points * 4));
  const table = new THREE.DataTexture(cells, WIDE, rows, THREE.RGBAIntegerFormat, THREE.ShortType); Object.assign(table, { internalFormat: 'RGBA16I', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, unpackAlignment: 2, needsUpdate: true });
  // the meshes: place of the points for the culling, texture coordinates, corners and the number of every point in the table
  const kinds = {}; for (const [name, k] of Object.entries(head.kinds)) { let from = 0; kinds[name] = { ...k, geo: k.lods.map(l => {
    const g = new THREE.BufferGeometry(), at = new Float32Array(l.size * 3), step = new Float32Array(l.size * 2), first = k.first + 4 * k.all + from; for (let i = 0; i < l.size; i++) { for (let c = 0; c < 3; c++) at[i * 3 + c] = cells[(first + i) * 4 + c] / 16384 * head.range; step[i * 2] = k.first + from + i; step[i * 2 + 1] = k.all; } from += l.size;
    g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(at.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(file, start + head.uv + l.uv * 2, l.size * 2), 2, true)); g.setAttribute('walk', new THREE.BufferAttribute(step, 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(file, start + head.tri + l.tri * 2, l.corners), 1)); return g; }) }; }
  return { kinds, picture, table, frames: head.frames, range: head.range };
}
const read = d => `attribute vec2 walk; uniform highp isampler2D walkTable;
  vec4 walkCell(float moment) { int i = int(walk.x + moment * walk.y + .5); return vec4(texelFetch(walkTable, ivec2(i % ${WIDE}, i / ${WIDE}), 0)); }
  vec3 walkTurn(float e) { e += 32768.; float u = floor(e / 256.) / 255. * 2. - 1., w = mod(e, 256.) / 255. * 2. - 1.; vec3 n = vec3(u, 1. - abs(u) - abs(w), w); if (n.y < 0.) n.xz = (1. - abs(n.zx)) * vec2(n.x < 0. ? -1. : 1., n.z < 0. ? -1. : 1.); return normalize(n); }
  // way: whole part = hundredths of standing, rest = moment of the double step
  void walkRead(float way, out vec3 at, out vec3 turn) { float still = floor(way) / 100., f = fract(way) / .999 * ${d.frames}., a = floor(f), k = f - a; vec4 p = walkCell(mod(a, ${d.frames}.)), q = walkCell(mod(a + 1., ${d.frames}.)), s = walkCell(${d.frames}.); at = mix(mix(p.xyz, q.xyz, k), s.xyz, still) * ${(d.range / 16384).toExponential(8)}; turn = mix(mix(walkTurn(p.w), walkTurn(q.w), k), walkTurn(s.w), still); }`;

export function createWalkCrowd(data, walkers, values) {
  const who = walkers.all.map(m => ({ m, lod: 2, tint: new THREE.Color().setRGB(...data.kinds[m.kind].tints[m.tint], THREE.SRGBColorSpace), sole: data.kinds[m.kind].sole * m.scale })), used = [...new Set(walkers.all.map(m => m.kind))], group = new THREE.Group(); group.name = 'square: walkers';
  const room = used.reduce(([v, i], k) => data.kinds[k].geo.reduce(([a, b], g) => [a + g.attributes.position.count, b + g.index.count], [v, i]), [0, 0]), code = read(data), flat = { value: new THREE.Vector4(1, 1, 1, 0) };
  const material = new THREE.MeshStandardMaterial({ map: data.picture, roughness: .85, side: THREE.DoubleSide }); material.onBeforeCompile = s => {
    s.uniforms.walkTable = { value: data.table }; s.uniforms.flatColour = flat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + code).replace('#include <beginnormal_vertex>', 'vec3 walkAt, objectNormal; walkRead(vColor.a, walkAt, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = walkAt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 flatColour;').replace('#include <color_fragment>', 'float dye = clamp((sampledDiffuseColor.a * 255. - 128.) / 127., 0., 1.); diffuseColor = vec4(mix(sampledDiffuseColor.rgb * mix(vec3(1.), vColor.rgb, dye), flatColour.rgb, flatColour.a), 1.);'); }; // as in ../../people/people.js
  material.customProgramCacheKey = () => 'square-walkers';
  const shadow = shadowMaterial(values, s => { s.uniforms.walkTable = { value: data.table }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + code).replace('#include <begin_vertex>', 'vec3 transformed, walkSide; walkRead(vColor.a, transformed, walkSide);'); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); }, 'walkers');
  const mesh = new THREE.BatchedMesh(who.length, ...room, material), shade = new THREE.BatchedMesh(who.length, ...room, shadow); mesh.name = 'square:walkers'; shade.name = 'square:shadows of walkers'; mesh.receiveShadow = true; shade.perObjectFrustumCulled = false; for (const b of [mesh, shade]) { b.sortObjects = false; b.frustumCulled = false; group.add(b); }
  const ids = {}, dark = {}; for (const k of used) { ids[k] = data.kinds[k].geo.map(g => mesh.addGeometry(g)); dark[k] = data.kinds[k].geo.map(g => shade.addGeometry(g)); } const V = new THREE.Vector4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3();
  for (const p of who) { p.id = mesh.addInstance(ids[p.m.kind][2]); p.shade = shade.addInstance(dark[p.m.kind][2]); mesh.setColorAt(p.id, V.set(1, 1, 1, 0)); shade.setColorAt(p.shade, V); }
  const feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x07090c, map: contactTexture(64, 2), opacity: .5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), who.length); feet.name = 'square:feet'; feet.frustumCulled = false; group.add(feet);
  return { group, material,
    setMode(mode) { const c = new THREE.Color(mode === 'sources' ? 0xe08a3c : 0xb9b6b0); flat.value.set(c.r, c.g, c.b, mode === 'materials' ? 0 : .72); },
    // pixels: height of the picture. light: day or dusk, says where the sun reaches the ground
    update(camera, pixels, light) { eye.setFromMatrixPosition(camera.matrixWorld); const k = camera.projectionMatrix.elements[5] * pixels / 2 * 1.7; let i = 0;
      for (const p of who) { const m = p.m, h = k / Math.max(.3, Math.hypot(m.x - eye.x, FLAT + 1 - eye.y, m.z - eye.z)), l = h > FINE * (p.lod === 0 ? .88 : 1) ? 0 : h > MIDDLE * (p.lod < 2 ? .88 : 1) ? 1 : 2; if (l !== p.lod) { p.lod = l; mesh.setGeometryIdAt(p.id, ids[m.kind][l]); shade.setGeometryIdAt(p.shade, dark[m.kind][Math.min(2, l + 1)]); }
        M.compose(P.set(m.x, FLAT + p.sole, m.z), Q.setFromAxisAngle(up, m.turn), S.setScalar(m.scale)); mesh.setMatrixAt(p.id, M); shade.setMatrixAt(p.shade, M); V.set(p.tint.r, p.tint.g, p.tint.b, Math.round(m.stand * 100) + m.phase * .999); mesh.setColorAt(p.id, V); shade.setColorAt(p.shade, V); const w = m.group.way, sun = w.sunny?.[light][Math.floor(m.group.s / 4)] ?? true; if (sun !== p.sun) shade.setVisibleAt(p.shade, p.sun = sun);
        feet.setMatrixAt(i++, M.compose(P.set(m.x, FLAT + .006, m.z), Q, S.set(.62, 1, .95 - .3 * m.stand))); } feet.instanceMatrix.needsUpdate = true; } };
}
