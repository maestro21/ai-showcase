// Flags and hanging cloths. The wind is made in the shader, every flag has its own moment.
// State flag as in article 144 of the constitution of 1936: red, golden hammer and sickle in the upper corner at the staff, over them a red star with a golden edge, 1 : 2.
import * as THREE from 'three';
import { shadowMaterial } from './look.js';
const CLOTH = `attribute vec4 cloth; uniform float time; uniform vec2 wind;
vec3 onCloth(vec2 q) { // q: 0-1 from the staff and down. cloth: width, height, own moment, kind (0 plain, 1 state flag, 2 hangs from a bar)
  if (cloth.w > 1.5) return vec3((q.x - .5) * cloth.x, -q.y * cloth.y, .13 * q.y * q.y * sin(time * .9 + cloth.z + q.y * 3.) + .05 * q.y * sin(time * 1.7 + cloth.z * 2. + q.x * 6. + q.y * 6.));
  float gust = .72 + .28 * sin(time * .43 + cloth.z * .35) * sin(time * .19 + 1.3), k = q.x * cloth.x, a = .17 * cloth.x * pow(q.x + 1e-4, .8) * (.6 + .4 * gust);
  float d = a * (.55 * sin(k * 2.1 - time * 5.1 * gust + cloth.z + q.y * 1.3) + .2 * sin(k * 4.4 - time * 8.3 + cloth.z * 2.3 - q.y * 1.9));
  return vec3(wind.x, 0., wind.y) * k * (.9 + .07 * gust) + vec3(-wind.y, 0., wind.x) * d - vec3(0., q.y * cloth.y + (1.08 - gust) * .55 * q.x * q.x * cloth.x, 0.); }`;
const move = s => s.replace('#include <common>', '#include <common>\n' + CLOTH).replace('#include <begin_vertex>', 'vec3 transformed = onCloth(position.xy);');

function emblem(g, x, y, a, gold) { // hammer and sickle in a square with the side a; the handles end in its lower corners, the point of the sickle in the middle of its upper side
  g.save(); g.translate(x - a / 2, y); g.scale(a, a); g.fillStyle = gold; g.strokeStyle = gold;
  g.beginPath(); g.moveTo(.5, 0); g.bezierCurveTo(.82, .06, 1.0, .32, .93, .6); g.bezierCurveTo(.86, .87, .55, 1.0, .25, .86); g.lineTo(.17, .94); g.lineTo(.12, .89); g.lineTo(.22, .77); g.bezierCurveTo(.46, .9, .7, .82, .78, .6); g.bezierCurveTo(.85, .38, .74, .14, .5, 0); g.fill();
  g.save(); g.translate(.1, .92); g.rotate(-Math.PI / 4); g.beginPath(); g.roundRect(-.1, -.055, .22, .11, .04); g.fill(); g.restore();
  g.save(); g.translate(1, 1); g.rotate(-3 * Math.PI / 4); g.beginPath(); g.roundRect(-.02, -.048, .9, .096, .02); g.fill(); g.beginPath(); g.moveTo(.68, -.2); g.lineTo(.9, -.2); g.lineTo(.9, .15); g.lineTo(.8, .25); g.lineTo(.68, .25); g.closePath(); g.fill(); g.restore(); g.restore();
}
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .382 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
function picture() { // left half: state flag, right half: plain cloth
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d'), H = 512; g.fillStyle = '#b3121a'; g.fillRect(0, 0, 2048, H);
  for (const o of [0, 1024]) { for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 2 ? '255,90,70' : '40,0,0'},${.02 + .03 * ((i * 37 % 17) / 17)})`; g.fillRect(o, (i * 53) % H, 1024, 2 + i % 4); } g.fillStyle = 'rgba(40,0,0,.28)'; g.fillRect(o, 0, 14, H); g.fillStyle = 'rgba(40,0,0,.16)'; g.fillRect(o + 1008, 0, 16, H); g.fillRect(o, 0, 1024, 7); g.fillRect(o, H - 7, 1024, 7); }
  emblem(g, H / 3, H * 3 / 16, H / 4, '#edbf3a'); star(g, H / 3, H / 8, H / 16); g.fillStyle = '#edbf3a'; g.fill(); star(g, H / 3, H / 8, H / 16 * .68); g.fillStyle = '#b3121a'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// flags: [{ x, z, y, pole, size, state }], banners: [{ x, z, top, size }]
export function createFlags({ flags, banners }, values) {
  const all = [...flags.map((f, i) => ({ at: [f.x + .09 * values.wind.value.x, f.y + f.pole - .12, f.z + .09 * values.wind.value.y], cloth: [...f.size, i * 1.7, f.state ? 1 : 0], ground: f.y })), ...banners.map((b, i) => ({ at: [b.x, b.top, b.z], cloth: [...b.size, i * 2.1, 2] }))], NX = 26, NY = 10, pos = [], idx = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pos.push(i / NX, j / NY, 0); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const make = (list, material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 3 < 2), 2)); g.setIndex(idx); g.setAttribute('cloth', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q.cloth)), 4)); const m = new THREE.InstancedMesh(g, material, list.length), M = new THREE.Matrix4(); list.forEach((q, i) => m.setMatrixAt(i, M.makeTranslation(...q.at))); m.frustumCulled = false; return m; };
  const material = new THREE.MeshStandardMaterial({ map: picture(), side: THREE.DoubleSide, roughness: .82 }); material.onBeforeCompile = s => {
    Object.assign(s.uniforms, { time: values.time, wind: values.wind, flatColour: values.flatColour }); s.vertexShader = move(s.vertexShader).replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((position.x + (cloth.w == 1. ? 0. : 1.)) * .5, 1. - position.y);')
      .replace('#include <beginnormal_vertex>', 'vec3 here = onCloth(position.xy), objectNormal = normalize(cross(onCloth(position.xy + vec2(0., .02)) - here, onCloth(position.xy + vec2(.02, 0.)) - here));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 flatColour;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, flatColour.rgb, flatColour.a);')
      // the sun shines through the cloth
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * directionalLights[0].color * max(0., -dot(normal, directionalLights[0].direction)) * .7;'); };
  material.customProgramCacheKey = () => 'square-flag'; const mesh = make(all, material); mesh.name = 'square:flags'; mesh.receiveShadow = true;
  // shadows of the flags on the ground of the square, not of those on the stairs
  const shade = shadowMaterial(values, s => { Object.assign(s.uniforms, { time: values.time, wind: values.wind }); s.vertexShader = move(s.vertexShader).replace('ground = instanceMatrix[3].y', 'ground = -.1'); }, 'flags'), shadow = make(all.filter(q => q.ground !== undefined && q.ground < 1), shade); shadow.name = 'square:flag shadows'; return { mesh, shadow };
}
