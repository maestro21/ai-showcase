// Stone cladding for the palace: light grey granite walls and a blue-grey labradorite plinth.
// Slab joints are computed in metres, so no slab pattern is baked into a texture.
import * as THREE from 'three';
// Assumptions, not from the 1939-1940 texts: slab sizes, joints, polish (roughness), labradorite on the stairs.
const GRANITE = { file: 'granite002b-2k', slab: [3.0, 1.5], joint: .02, grain: .9, normal: .55, roughness: 1.15, tone: [.90, .17], jointDark: .62 };
const LABRADORITE = { file: 'labradorite-2k', slab: [3.6, 1.25], joint: .02, grain: 1.6, normal: .8, roughness: 1, tone: [.88, .22], jointDark: .5 };
// only the plinth and its stairs; bands, copings and lamps keep the old "granite" material
const PLINTH = /^(stylobate|front-stairs):?granite/;
async function maps(file) {
  return Promise.all(['color', 'normalgl', 'roughness'].map(async (name, i) => {
    const t = await new THREE.TextureLoader().loadAsync(`../textures/${file}-${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; return t;
  }));
}
const f = v => v.toFixed(4);
function clad(m, stone, [map, normalMap, roughnessMap], tint) {
  const [w, h] = stone.slab, grain = f(stone.grain);
  Object.assign(m, { map, normalMap, roughnessMap, bumpMap: null, roughness: stone.roughness, metalness: 0 });
  m.color.set(tint); m.normalScale.set(stone.normal, stone.normal);
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      float slabHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      const vec2 SLAB = vec2(${f(w)}, ${f(h)});`)
      .replace('#include <map_fragment>', `
      vec2 metres = vMapUv, mdx = dFdx(metres), mdy = dFdy(metres);
      float course = floor(metres.y / SLAB.y);
      vec2 cell = vec2(floor(metres.x / SLAB.x + .5 * mod(course, 2.)), course);
      // each slab is cut from another place of the block: hides the repeat of the grain map
      vec2 gUv = metres / ${grain} + vec2(slabHash(cell), slabHash(cell + 17.3));
      vec2 gdx = mdx / ${grain}, gdy = mdy / ${grain};
      diffuseColor.rgb *= textureGrad(map, gUv, gdx, gdy).rgb;
      vec2 inSlab = vec2(fract(metres.x / SLAB.x + .5 * mod(course, 2.)), fract(metres.y / SLAB.y)) * SLAB;
      vec2 edge = min(inSlab, SLAB - inSlab), px = max(fwidth(metres), vec2(1e-5));
      float halfJoint = ${f(stone.joint / 2)};
      // coverage of the joint inside this pixel, so far joints fade instead of flickering
      vec2 cover = clamp((halfJoint + .5 * px - edge) / px, 0., 1.) * min(vec2(1.), 2. * halfJoint / px + step(px, vec2(2. * halfJoint)));
      float joint = max(cover.x, cover.y);
      float far = smoothstep(.5, 1.6, max(px.x / SLAB.x, px.y / SLAB.y) * 2.);
      diffuseColor.rgb *= mix(${f(stone.tone[0])} + ${f(stone.tone[1])} * slabHash(cell + 5.1), .985, far) * (1. - ${f(stone.jointDark)} * joint);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = min(1., roughness * textureGrad(roughnessMap, gUv, gdx, gdy).g + .2 * joint);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv )', 'textureGrad(normalMap, gUv, gdx, gdy)'));
  };
  m.customProgramCacheKey = () => 'cladding-' + stone.file; m.needsUpdate = true;
}
// Call after beautify(model). Returns the number of plinth meshes, so a renamed mesh is noticed.
export async function applyStone(model, materials, { plinth = true } = {}) {
  // load everything before touching a material: a missing file must not leave the scene half changed
  const [granite, dark] = await Promise.all([maps(GRANITE.file), plinth ? maps(LABRADORITE.file) : null]);
  clad(materials.limestone, GRANITE, granite, 0xe9eef3); clad(materials.pilaster, GRANITE, granite, 0xf4f8fc);
  let labradorite, count = 0;
  if (plinth) { labradorite = materials.granite.clone(); labradorite.name = 'labradorite'; clad(labradorite, LABRADORITE, dark, 0xffffff); }
  model.traverse(o => {
    if (!o.isMesh) return;
    if (labradorite && o.material === materials.granite && PLINTH.test(o.name)) { o.material = labradorite; count++; }
    if ([materials.limestone, materials.pilaster, labradorite].includes(o.material)) metreUV(o);
  });
  return count;
}
// UVs in metres. Curved walls get arc length, so slabs aren't stretched at 45 degrees like the old axis projection.
export function metreUV(mesh) {
  const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    let u, v = y;
    if (Math.abs(ny) > .7) { u = x; v = z; }
    else {
      const l = Math.hypot(nx, nz), a = nx / l, b = nz / l; u = x * b - z * a;
      if (Math.min(Math.abs(a), Math.abs(b)) > .02) u += Math.atan2(a, b) * Math.abs(x * a + z * b);
    }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
