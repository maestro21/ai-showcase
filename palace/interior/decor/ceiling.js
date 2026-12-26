// Ceiling of the main foyer: relief ornament with gilding, frames round the light wells, a star on the glass of the small wells.
// Baransky's perspective of 1939 shows scrolls over the whole ceiling, a frame of about half a metre round every well and thin lines of a star on the far small well.
// The pattern itself, its depth, the gold and the second star are ours. The pages show that in the Sources mode.
import * as THREE from 'three';
// One tile is half a pylon step: then the scrolls are 0.7 - 0.9 m across, as measured on the rectified drawing.
const TILE = [3.85, 2.25], PLASTER = 0xe9e4da, GOLD = 0xd8b26a, FRAME = .5, LEVEL = { derived: 0x5fa777, assumed: 0xe08a3c };

export async function loadCeiling(base) {
  const load = async n => { const t = await new THREE.TextureLoader().loadAsync(base + n); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8; return t; };
  const [relief, shade] = await Promise.all(['ceiling-ornament.webp', 'ceiling-ornament-ao.webp'].map(load)); return { relief, shade };
}
// The lamps are hidden behind the ceiling glass, so they must not show up as bright spots on the gold.
const NO_SPOTS = '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.);';
function ornament({ relief, shade }, flat) {
  const m = new THREE.MeshStandardMaterial({ color: PLASTER, roughness: .95 }), gold = new THREE.Color(GOLD);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tRelief: { value: relief }, tShade: { value: shade }, gold: { value: gold }, flatColour: flat });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTile;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTile = vec2(position.x / ${TILE[0].toFixed(3)} + .5, 1. - position.z / ${TILE[1].toFixed(3)});`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTile; uniform sampler2D tRelief, tShade; uniform vec3 gold; uniform vec4 flatColour;')
      .replace('#include <map_fragment>', `vec3 relief = texture2D(tRelief, vTile).rgb; float gilt = smoothstep(.58, .76, relief.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, gold, gilt) * mix(1., texture2D(tShade, vTile).r, .7); diffuseColor.rgb = mix(diffuseColor.rgb, flatColour.rgb, flatColour.a);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .45, gilt);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .2, gilt * (1. - flatColour.a));')
      // the picture is mirrored in every second tile, so its slopes turn round there; the ceiling looks down
      .replace('#include <normal_fragment_maps>', `vec3 slope = vec3((relief.rg * 2. - 1.) * (1. - 2. * mod(floor(vTile), 2.)), 0.); slope.z = sqrt(max(.05, 1. - dot(slope.xy, slope.xy)));
        normal = normalize((viewMatrix * vec4(slope.x, -slope.z, -slope.y, 0.)).xyz);`)
      .replace('#include <lights_fragment_end>', NO_SPOTS);
  }; return m;
}
const metal = () => Object.assign(new THREE.MeshStandardMaterial({ roughness: .45, metalness: .25 }), { onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', NO_SPOTS); } });

export function createCeiling(D, textures) {
  const V = Object.fromEntries(Object.entries(D.values).map(([k, d]) => [k, d.v])), group = new THREE.Group(), y = V.height, W = V.wellHalfWidth, X = V.bays / 2 - V.pylonX / 2, Z = V.rowOffset - V.pylonZ / 2 - .75, big = V.bigWellHalf, a = V.smallWellFrom, b = V.smallWellTo; group.name = 'ceiling-decor';
  // the plaster between the wells, a few millimetres under the plain ceiling
  const fields = [[-X, X, -Z, -W], [-X, X, W, Z], ...[-1, 1].flatMap(s => [[big, a], [b, X]].map(([p, q]) => [Math.min(s * p, s * q), Math.max(s * p, s * q), -W, W]))], pos = [], idx = []; for (const [x0, x1, z0, z1] of fields) { const n = pos.length / 3; pos.push(x0, y - .008, z0, x1, y - .008, z0, x1, y - .008, z1, x0, y - .008, z1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? -1 : 0), 3)); g.setIndex(idx);
  const flat = { value: new THREE.Vector4(1, 1, 1, 0) }, plaster = new THREE.Mesh(g, ornament(textures, flat)); plaster.name = 'ceiling-ornament'; plaster.receiveShadow = true; plaster.renderOrder = -1; group.add(plaster); // first, so the plain ceiling behind it is not drawn at all
  // frames round the wells: a flat band between two gilded beads; and the star, strips of brass on the glass
  const parts = [], bar = (x0, x1, y0, z0, z1, colour) => parts.push({ colour, level: 'derived', m: new THREE.Matrix4().makeScale(x1 - x0, y - y0 + .01, z1 - z0).setPosition((x0 + x1) / 2, (y + y0 + .01) / 2, (z0 + z1) / 2) });
  for (const [x0, x1] of [[-big, big], [a, b], [-b, -a]]) for (const [i, o, drop, colour] of [[.07, FRAME - .06, .06, PLASTER], [0, .07, .12, GOLD], [FRAME - .06, FRAME, .1, GOLD], [.2, .25, .085, GOLD]]) { bar(x0 - o, x1 + o, y - drop, -W - o, -W - i, colour); bar(x0 - o, x1 + o, y - drop, W + i, W + o, colour); bar(x0 - o, x0 - i, y - drop, -W - i, W + i, colour); bar(x1 + i, x1 + o, y - drop, -W - i, W + i, colour); }
  const top = y + V.wellDepth, R = 3.85, r = R * .382; for (const s of [-1, 1]) { const c = s * (a + b) / 2, at = i => { const q = i * Math.PI / 5, k = i % 2 ? r : R; return [c - s * k * Math.cos(q), k * Math.sin(q)]; }; for (let i = 0; i < 10; i++) { const p = at(i), q = at(i + 1), dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); parts.push({ colour: 0x9a743a, level: s < 0 ? 'derived' : 'assumed', star: true, m: new THREE.Matrix4().makeRotationY(-Math.atan2(dz, dx)).scale(new THREE.Vector3(l + .05, .05, .075)).setPosition((p[0] + q[0]) / 2, top - .03, (p[1] + q[1]) / 2) }); } }
  const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), metal(), parts.length); strips.name = 'ceiling-frames'; parts.forEach((p, i) => strips.setMatrixAt(i, p.m)); strips.computeBoundingSphere(); group.add(strips);
  const c = new THREE.Color(), show = sources => { parts.forEach((p, i) => { c.set(sources ? 0xffffff : p.colour); if (sources) c.lerp(new THREE.Color(LEVEL[p.level]), .62); strips.setColorAt(i, c); }); strips.instanceColor.needsUpdate = true; c.set(0xffffff).lerp(new THREE.Color(LEVEL.assumed), .62); flat.value.set(c.r, c.g, c.b, sources ? 1 : 0); }; show(false);
  return { group, area: fields.reduce((n, [x0, x1, z0, z1]) => n + (x1 - x0) * (z1 - z0), 0), setMode(mode) { group.visible = mode !== 'grey'; show(mode === 'sources'); } };
}
