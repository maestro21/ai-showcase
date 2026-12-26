// Stepped ribs on shafts and shadow lines on cornices, without extra triangles. Call after applyStone().
// One 256 x 1 texture holds the groove profile: slope, open sky, and how high the light must stand from each side
// to reach this point. The result is averaged over the pixel, so far away ribs melt into an even tone instead of dashes.
import * as THREE from 'three';
const SIZE = 256, RANGE = 4, RATIO = .34, SAMPLES = 6; // RATIO: groove depth divided by rib spacing
// straight ribs with a step, like the piers on the 1939 model photos; 0 = bottom, 1 = face of the shaft
const profile = t => { const d = Math.abs(t - .5) * 2, s = (a, b) => Math.min(1, Math.max(0, (d - a) / (b - a))); return .5 * s(.36, .44) + .5 * s(.62, .70); };
function profileTexture() {
  const h = Float32Array.from({ length: SIZE }, (_, i) => profile((i + .5) / SIZE) * RATIO), at = i => h[(i + SIZE) % SIZE], data = new Uint8Array(SIZE * 4), clamp = v => Math.round(255 * Math.min(1, Math.max(0, v)));
  for (let i = 0; i < SIZE; i++) {
    let right = 0, left = 0; for (let d = 1; d < SIZE; d++) { right = Math.max(right, (at(i + d) - h[i]) * SIZE / d); left = Math.max(left, (at(i - d) - h[i]) * SIZE / d); }
    const slope = (at(i + 1) - at(i - 1)) * SIZE / 2, sky = (Math.cos(Math.atan(right)) + Math.cos(Math.atan(left))) / 2;
    data.set([clamp(.5 + slope / (2 * RANGE)), clamp(sky), clamp(right / RANGE), clamp(left / RANGE)], i * 4);
  }
  const t = new THREE.DataTexture(data, SIZE, 1); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Which faces get grooves: rib spacing to aim for, plain margin at the edges, strength of the relief, plain ends.
// Spacing and depth are assumptions: the sources give no numbers. Corner towers stay smooth, as on the 1939 model.
function style(name, w, h) {
  if (h > 8 && h > w * 3 && w < 6) {
    if (/^main-portico/.test(name)) return { spacing: .92, margin: .2, strength: 1, stop: .9 };
    if (/^podium/.test(name)) return w > 1.8 && w < 2.2 ? { spacing: .85, margin: .18, strength: .55, stop: .7 } : null;
    if (/^entrance/.test(name)) return { spacing: .6, margin: .15, strength: .8, stop: .8 };
    if (/^drum/.test(name)) return Math.abs(w - 2) < .02 ? null : { spacing: .95, margin: .12, strength: .85, stop: .5 };
  }
  // one shadow line along the big plain cornices
  if (w > 20 && h > 2.2 && h < 4.2 && /^(podium|main-portico|entrance)/.test(name)) return { spacing: h * .3, margin: 0, strength: .8, stop: .0, line: true };
  return null;
}
const box = new THREE.Box3(), v = new THREE.Vector3();
// groove: metres across from the middle, half width of the grooved part, metres along, half length. grooveStyle: spacing, strength, parity, 1 = horizontal
function mark(mesh, pick, count) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, a = new Float32Array(p.count * 4), b = new Float32Array(p.count * 4);
  for (let i = 0; i + 5 < p.count; i += 6) { // each flat face is two triangles
    if (Math.abs(n.getY(i)) > .1) continue; let u0 = 1e9, u1 = -1e9, y0 = 1e9, y1 = -1e9; box.makeEmpty();
    for (let k = i; k < i + 6; k++) { u0 = Math.min(u0, uv.getX(k)); u1 = Math.max(u1, uv.getX(k)); y0 = Math.min(y0, uv.getY(k)); y1 = Math.max(y1, uv.getY(k)); box.expandByPoint(v.fromBufferAttribute(p, k)); }
    const w = u1 - u0, h = y1 - y0, s = style(mesh.name, w, h); if (!s || !pick(box, mesh.name)) continue;
    const um = (u0 + u1) / 2, ym = (y0 + y1) / 2;
    if (s.line) { count.lines++; const at = y0 + h * .3; for (let k = i; k < i + 6; k++) { a.set([uv.getY(k) - at, s.spacing / 2, uv.getX(k) - um, w / 2 + 1], k * 4); b.set([s.spacing, s.strength, 1, 1], k * 4); } continue; }
    const N = Math.max(1, Math.round((w - 2 * s.margin) / s.spacing)), spacing = (w - 2 * s.margin) / N; count.shafts++;
    for (let k = i; k < i + 6; k++) { a.set([uv.getX(k) - um, w / 2 - s.margin, uv.getY(k) - ym, h / 2 - s.stop], k * 4); b.set([spacing, s.strength, N % 2, 0], k * 4); }
  }
  mesh.geometry = g; g.setAttribute('groove', new THREE.BufferAttribute(a, 4)); g.setAttribute('grooveStyle', new THREE.BufferAttribute(b, 4));
}
const f = x => Number(x).toFixed(4);
export function applyFlutes(model, material, { pick = () => true } = {}) {
  const count = { shafts: 0, lines: 0 }; model.traverse(o => { if (o.isMesh && o.material === material) mark(o, pick, count); });
  const tex = profileTexture(), before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r); s.uniforms.tGroove = { value: tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 groove, grooveStyle; varying vec4 vGroove; flat varying vec4 vStyle; varying vec3 vAcross;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroove = groove; vStyle = grooveStyle; vAcross = normalMatrix * (grooveStyle.w > .5 ? vec3(0., 1., 0.) : vec3(normal.z, 0., -normal.x));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tGroove; varying vec4 vGroove; flat varying vec4 vStyle; varying vec3 vAcross;
      vec4 gTap[${SAMPLES}]; float grooved, sky; vec3 across, shaftN;
      float grooveLight(vec3 l) { // part of this pixel that the light reaches over the edge of the groove
        if (grooved <= 0.) return 1.;
        float t = dot(l, across), has = dot(l, shaftN) / max(abs(t), 1e-3), lit = 0.;
        for (int i = 0; i < ${SAMPLES}; i++) { float need = (t > 0. ? gTap[i].b : gTap[i].a) * ${f(RANGE)} * vStyle.y; lit += smoothstep(need - .12, need + .12, has); }
        return mix(1., lit / ${f(SAMPLES)}, grooved);
      }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      across = vAcross / max(length(vAcross), 1e-4); shaftN = normal; grooved = 0.; sky = 1.; float slope = 0.;
      if (vStyle.x > 0.) {
        float at = vGroove.x / vStyle.x + .5 * vStyle.z, wide = length(vec2(dFdx(vGroove.x), dFdy(vGroove.x))) * 1.25; // pixel footprint in metres
        float along = length(vec2(dFdx(vGroove.z), dFdy(vGroove.z))), foot = wide / vStyle.x, lod = log2(max(1., foot * ${f(SIZE / SAMPLES)}));
        grooved = clamp((vGroove.y - abs(vGroove.x)) / max(wide, 1e-4) + .5, 0., 1.) * clamp((vGroove.w - abs(vGroove.z)) / max(along, .12) + .5, 0., 1.);
        vec4 sum = vec4(0.);
        for (int i = 0; i < ${SAMPLES}; i++) { gTap[i] = textureLod(tGroove, vec2(at + foot * ((float(i) + .5) / ${f(SAMPLES)} - .5), .5), lod); sum += gTap[i]; }
        sum /= ${f(SAMPLES)}; slope = (sum.r - .5) * ${f(2 * RANGE)} * vStyle.y * grooved; sky = mix(1., sum.g, vStyle.y * grooved);
      }`)
      .replace('#include <lights_physical_fragment>', `
      normal = normalize(normal - across * slope);
      diffuseColor.rgb *= mix(.86, 1., sky); roughnessFactor = min(1., roughnessFactor + .12 * (1. - sky));
      #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= grooveLight( directLight.direction );'))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= sky;');
  };
  material.customProgramCacheKey = () => key + '-ribs'; material.needsUpdate = true; return count;
}
