// Visitors of the exhibit: one GLB with all types, one list of places. Every page draws the zones it needs.
// Everything here is "assumed": clothes, faces, groups and places are ours, and nobody is a portrait of a real person.
import * as THREE from 'three';
import { inBody } from '../nav/world.js';
export const LEVEL = 'assumed', EYE = 1.7;
const FINE = 300, MIDDLE = 64; // a person taller than this on the screen, in pixels, gets the fine or the middle mesh
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3 }, get = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r; });

export async function loadPeople(base, { small = false } = {}) {
  const [file, list] = await Promise.all([get(base + 'people.glb').then(r => r.arrayBuffer()), get(base + 'placement.json').then(r => r.json())]);
  const length = new DataView(file).getUint32(12, true), G = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, length))), start = 28 + length, view = i => G.bufferViews[i];
  const read = i => { const a = G.accessors[i], n = SIZE[a.type]; return new THREE.BufferAttribute(new (a.componentType === 5123 ? Uint16Array : Float32Array)(file, start + view(a.bufferView).byteOffset, a.count * n), n); };
  const kinds = {}; for (const n of G.nodes) { const [, name, lod] = n.name.match(/^(.+)_lod(\d)$/), p = G.meshes[n.mesh].primitives[0], g = new THREE.BufferGeometry(); g.setAttribute('position', read(p.attributes.POSITION)); g.setAttribute('normal', read(p.attributes.NORMAL)); g.setAttribute('uv', read(p.attributes.TEXCOORD_0)); g.setIndex(read(p.indices)); (kinds[name] ??= { geo: [] }).geo[lod] = g; if (n.extras) kinds[name].info = n.extras; }
  const v = view(G.images[0].bufferView), plain = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let image = await createImageBitmap(new Blob([new Uint8Array(file, start + v.byteOffset, v.byteLength)], { type: 'image/webp' }), plain);
  if (small) image = await createImageBitmap(image, { ...plain, resizeWidth: image.width / 2, resizeHeight: image.height / 2, resizeQuality: 'high' });
  const texture = new THREE.Texture(image); Object.assign(texture, { flipY: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, needsUpdate: true });
  const at = Object.fromEntries(list.fields.map((f, i) => [f, i])), people = list.people.map(q => { const kind = list.kinds[q[at.kind]], info = kinds[kind].info, scale = q[at.scale]; return { kind, info, scale, x: q[at.x], y: q[at.y], z: q[at.z], turn: q[at.turn] * Math.PI / 180, tint: info.tints[q[at.tint]], zone: q[at.zone], height: info.height * scale, tall: (info.hi[1] - info.lo[1]) * scale, sun: { day: q[at.sunDay], dusk: q[at.sunDusk] } }; });
  return { kinds, texture, people, small };
}
let spot; // soft dark round for the place where the feet touch the floor
const spotTexture = (n = 64) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n + .5 - n / 2, Math.floor(i / n) + .5 - n / 2) / (n / 2), a = Math.max(0, 1 - r); d[i * 4 + 3] = 255 * a * a * (3 - 2 * a); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

// zones: which people; origin: where the axes of the page start in the axes of the exhibit; indoor: share of the sky light by zone;
// lights: replaces the light loop of the shader; sun: draw shadows on the ground for people in the sun (for pages whose shadow map is too coarse for a person)
export function createCrowd(data, { zones, origin = [0, 0, 0], indoor = {}, lights = '', sun = false, cast = false } = {}) {
  const who = data.people.filter(p => zones.includes(p.zone)).map(p => ({ ...p, x: p.x - origin[0], y: p.y - origin[1], z: p.z - origin[2], lod: 2 })), used = [...new Set(who.map(p => p.kind))], group = new THREE.Group(); group.name = 'people:' + zones.join('+');
  const room = levels => used.reduce(([v, i], k) => levels.reduce(([a, b], l) => { const g = data.kinds[k].geo[l]; return [a + g.attributes.position.count, b + g.index.count]; }, [v, i]), [0, 0]);
  const flat = { value: new THREE.Vector4(1, 1, 1, 0) }, material = new THREE.MeshStandardMaterial({ map: data.texture, roughness: .85, side: THREE.DoubleSide });
  material.onBeforeCompile = s => { s.uniforms.flatColour = flat; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 flatColour;')
    // the alpha of the picture says how much the colour of the cloth changes with the person; the alpha of the person is the share of sky light under a roof
    .replace('#include <color_fragment>', 'float dye = clamp((sampledDiffuseColor.a * 255. - 128.) / 127., 0., 1.); diffuseColor = vec4(mix(sampledDiffuseColor.rgb * mix(vec3(1.), vColor.rgb, dye), flatColour.rgb, flatColour.a), 1.);')
    .replace('#include <lights_fragment_begin>', lights || '#include <lights_fragment_begin>')
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vColor.a; reflectedLight.indirectSpecular *= vColor.a;'); };
  material.customProgramCacheKey = () => 'people-' + !!lights;
  const mesh = new THREE.BatchedMesh(who.length, ...room([0, 1, 2]), material), ids = {}, C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  mesh.name = 'people'; mesh.sortObjects = false; mesh.receiveShadow = true; mesh.castShadow = cast; for (const k of used) ids[k] = data.kinds[k].geo.map(g => mesh.addGeometry(g));
  const place = p => M.compose(P.set(p.x, p.y, p.z), Q.setFromAxisAngle(up, p.turn), S.setScalar(p.scale));
  who.forEach(p => { p.id = mesh.addInstance(ids[p.kind][2]); mesh.setMatrixAt(p.id, place(p)); C.setRGB(...p.tint, THREE.SRGBColorSpace); mesh.setColorAt(p.id, new THREE.Vector4(C.r, C.g, C.b, indoor[p.zone] ?? 1)); }); mesh.computeBoundingSphere(); group.add(mesh);
  // contact with the floor
  spot ??= spotTexture(); const above = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }, feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x07090c, map: spot, opacity: .62, ...above }), who.length); feet.name = 'people:contact';
  who.forEach((p, i) => { const [a, b, c, d] = p.info.foot.map(v => v * p.scale), x = (a + c) / 2, z = (b + d) / 2, co = Math.cos(p.turn), si = Math.sin(p.turn), floor = p.y + (p.info.sit ? p.info.lo[1] * p.scale : 0); feet.setMatrixAt(i, M.compose(P.set(p.x + x * co + z * si, floor + .006, p.z - x * si + z * co), Q.setFromAxisAngle(up, p.turn), S.set(c - a + .34, 1, d - b + .34))); }); feet.computeBoundingSphere(); group.add(feet);
  // sharp shadow of a person in the sun: the light mesh pressed flat on the ground along the sun ray; the stencil keeps crossing parts from getting darker twice
  let shade = null, shadeIds; if (sun) { shade = new THREE.BatchedMesh(who.length, ...room([0, 1, 2]), new THREE.MeshBasicMaterial({ color: 0x0a1018, side: THREE.DoubleSide, ...above, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp })); shade.name = 'people:sun'; shade.sortObjects = false; shadeIds = {}; for (const k of used) shadeIds[k] = data.kinds[k].geo.map(g => shade.addGeometry(g)); who.forEach(p => { p.shade = shade.addInstance(shadeIds[p.kind][2]); }); group.add(shade); }
  const eye = new THREE.Vector3(), bodies = who.map(p => ({ solid: true, min: [p.x - .2, p.y - .1, p.z - .2], max: [p.x + .2, p.y + 1.7, p.z + .2] })), gap = (b, pos) => Math.hypot(Math.max(b.min[0] - pos.x, 0, pos.x - b.max[0]), Math.max(b.min[2] - pos.z, 0, pos.z - b.max[2]));
  return {
    group, mesh, people: who, material,
    // direction: vector to the sun; name: day or dusk, as in the list of places
    setSun(direction, name, opacity) { if (!shade) return; const kx = direction.x / direction.y, kz = direction.z / direction.y, F = new THREE.Matrix4(); shade.material.opacity = opacity; for (const p of who) { const y = p.floor ?? p.y; F.set(1, -kx, 0, kx * y, 0, 0, 0, y + .009, 0, -kz, 1, kz * y, 0, 0, 0, 1); shade.setMatrixAt(p.shade, F.multiply(place(p))); shade.setVisibleAt(p.shade, !!p.sun[name]); } shade.computeBoundingSphere(); },
    setMode(mode) { const c = new THREE.Color(mode === 'sources' ? 0xe08a3c : 0xb9b6b0); flat.value.set(c.r, c.g, c.b, mode === 'materials' ? 0 : mode === 'sources' ? .72 : 1); },
    setLod(l) { for (const p of who) if (p.lod !== l) { p.lod = l; mesh.setGeometryIdAt(p.id, ids[p.kind][l]); } },
    // pixels: height of the picture. The step back to a lighter mesh comes a little later than the step forward, so nobody flickers
    update(camera, pixels) { eye.setFromMatrixPosition(camera.matrixWorld); const k = camera.projectionMatrix.elements[5] * pixels / 2 * EYE / (data.small ? 1.6 : 1), n = [0, 0, 0];
      for (const p of who) { const h = k / Math.max(.3, Math.hypot(p.x - eye.x, p.y + 1 - eye.y, p.z - eye.z)), l = h > FINE * (p.lod === 0 ? .88 : 1) ? 0 : h > MIDDLE * (p.lod < 2 ? .88 : 1) ? 1 : 2; n[l]++; if (l !== p.lod) { p.lod = l; mesh.setGeometryIdAt(p.id, ids[p.kind][l]); shade?.setGeometryIdAt(p.shade, shadeIds[p.kind][l]); } } return n; },
    // for the walk: nobody can be walked through. If visitors are switched on while the guest stands on somebody's place, that one lets the guest step out
    get solids() { return group.visible ? bodies : []; },
    // hull: the space the guest fills now, see nav/controller.js. Whom he already is inside of lets him step out
    solidsNear(pos, hull = null) { return group.visible ? bodies.filter(b => gap(b, pos) < 2 && !inBody(hull, hull && gap(b, hull) - .32, b.min[1], b.max[1])) : []; },
    // who stands under the middle of the picture
    hit(origin, dir, far) { if (!group.visible) return null; let best = null, near = far; const q = dir.x * dir.x + dir.z * dir.z; for (const p of who) { const x = p.x - origin.x, z = p.z - origin.z, t = (x * dir.x + z * dir.z) / (q || 1e-9); if (t < 0 || t > near || Math.hypot(x - dir.x * t, z - dir.z * t) > .24) continue; const y = origin.y + dir.y * t - p.y; if (y > 0 && y < p.tall) { near = t; best = p; } } return best; },
  };
}
