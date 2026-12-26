// The living square: puts the plan, the models, the traffic and the people together.
// Layout, greenery, lamps, flags and people are ours ("assumed"), the vehicles follow documented main sizes.
import * as THREE from 'three';
import { FLAT, BASIN, lanes, beside, height, kerbs, random } from './plan.js';
import { Shape, look } from './shape.js'; import { vehicle, SPEC, WIRE } from './vehicles.js'; import * as things from './things.js';
import { createValues, toGeometry, lookMaterial, shadowMaterial, contactTexture } from './look.js';
import { createGround } from './ground.js'; import { createFlags } from './flags.js'; import { createTrees } from './trees.js'; import { createWires } from './wires.js'; import { createLife, sunlight } from './life.js';
const INFILL = 0xc9a227;
// metres on a screen of 1080 lines: fine model, middle model, visible at all, own shadow
const REACH = { gazM1: [34, 80, 1100, 420], zis101: [34, 80, 1100, 420], gazAA: [34, 90, 1200, 420], yatb1: [46, 120, 1600, 700], km: [50, 120, 1600, 700], post: [38, 0, 460, 240], lamp: [34, 0, 460, 200], low: [24, 0, 300, 110], pole12: [40, 0, 420, 260], pole10: [40, 0, 420, 0], bench: [22, 0, 260, 120], tramStop: [24, 0, 260, 90], trolleybusStop: [24, 0, 260, 90], signal: [28, 0, 320, 110] };
const MODELS = { post: things.post, lamp: things.lamp, low: things.low, pole12: l => things.pole(12, l), pole10: l => things.pole(10, l), bench: things.bench, tramStop: l => things.stop('tram', l), trolleybusStop: l => things.stop('trolleybus', l), signal: things.signal };
// colours of the paint. The M1 was nearly always black; the others are likely ones, not documented for a single car
const PAINT = { gazM1: t => t < .8 ? 0x131314 : t < .9 ? 0x1d2937 : 0x3b4038, zis101: t => t < .68 ? 0x121213 : 0x3c1114, gazAA: t => [0x46533a, 0x4d5a41, 0x3f4b35][Math.floor(t * 2.999)], yatb1: () => 0x24547f, km: () => 0xffffff };
const dye = (kind, tone) => { const c = new THREE.Color(PAINT[kind]?.(tone) ?? 0xffffff); return [c.r, c.g, c.b]; };

function edges() { // kerbs of the roads and the rim of the basin
  const S = new Shape(), stone = look(0x9d968e, .3), w = .11; for (const l of kerbs()) {
    const p = l.filter((q, i) => { if (!i || i === l.length - 1) return true; const a = l[i - 1], b = l[i + 1], u = Math.atan2(q[1] - a[1], q[0] - a[0]), v = Math.atan2(b[1] - q[1], b[0] - q[0]); return Math.abs(u - v) > .004 || i % 16 === 0 || Math.abs(height(...q) - height(...a)) + Math.abs(height(...q) - height(...b)) > .002; });
    S.loft(p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, y = height(x, z); return [[-w, -.02], [-w, .12], [w, .12], [w, -.02]].map(([o, h]) => [x + nx * o, y + h, z + nz * o]); }), stone, { closed: false, front: stone, back: stone }); }
  return S.join(things.basin(BASIN.box, FLAT, BASIN.rim));
}
function overhead(plan) {
  const out = [], run = (line, o) => { const n = Math.round(line.length / 6), at = i => { const s = i / n * line.length, [x, z] = o ? beside(line, s, o) : line.at(s); return [x, height(x, z) + WIRE, z]; }; let a = at(0); for (let i = 1; i <= n; i++) { const b = at(i); out.push([a, b, .016]); a = b; } }; run(lanes.tram, 0); run(lanes.car, -.3); run(lanes.car, .3);
  const [L, R] = [-1, 1].map(s => plan.posts.filter(p => p.side === s)); L.forEach((a, i) => { const b = R[i], y = Math.max(a.y, b.y) + WIRE + .46, mid = [(a.x + b.x) / 2, y - .14, (a.z + b.z) / 2], A = [a.x, y, a.z], B = [b.x, y, b.z]; out.push([A, mid, .012], [mid, B, .012]); const d = Math.hypot(b.x - a.x, b.z - a.z); for (const o of [-5.4, -4.8, -1.65, 1.65, 4.8, 5.4]) { const k = .5 + o / d, h = y - .14 * (1 - Math.abs(k - .5) * 2), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; out.push([[x, h, z], [x, height(x, z) + WIRE, z], .01]); } });
  // thin poles far away: a ribbon inside the real pole
  for (const f of plan.flags) out.push([[f.x, f.y + .5, f.z], [f.x, f.y + f.pole, f.z], .08, 0xb9b5ab]); for (const p of plan.posts) out.push([[p.x, p.y + .9, p.z], [p.x, p.y + 8.1, p.z], .1, 0x25292b]); for (const p of plan.lamps) out.push([[p.x, FLAT + 1, p.z], [p.x, FLAT + 5.1, p.z], .1, 0x25292b]); for (const p of plan.low) out.push([[p.x, FLAT + .5, p.z], [p.x, FLAT + 3, p.z], .06, 0x25292b]); return out;
}
// Lamps in the evening: a soft ball of light around every globe, never smaller than two points
function halos(spots, values) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(spots.map(p => p[3]), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { screen: values.screen }, vertexShader: 'attribute float size; uniform vec2 screen; varying float vPower; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); float px = size * projectionMatrix[1][1] * screen.y * .5 / max(gl_Position.w, .2); gl_PointSize = clamp(px, 2.4, 220.); vPower = min(1., px / gl_PointSize) * smoothstep(.5, 4., gl_Position.w); gl_Position.z -= .0002 * gl_Position.w; }',
    fragmentShader: 'varying float vPower; void main() { float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vec3(1., .74, .42) * (k * k * .5 + k * k * k * k * 1.1) * mix(.55, 1., vPower) * sqrt(vPower), 1.);\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.name = 'square:halos'; o.renderOrder = 3; return o;
}
// drops that jump out of the three bowls
function fountain(values) {
  const rnd = random(77), [x0, z0, x1, z1] = BASIN.box, pos = [], drop = []; for (const k of [.2, .5, .8]) for (let i = 0; i < 260; i++) { pos.push((x0 + x1) / 2, FLAT + 1.02, z0 + (z1 - z0) * k); const ring = i % 13 < 4; drop.push(ring ? rnd() * 6.283 : Math.floor(rnd() * 12) / 12 * 6.283 + (rnd() - .5) * .05, rnd(), ring ? 5.6 + rnd() * .5 : 3.5 + rnd() * .25, ring ? rnd() * .16 : .95 + rnd() * .08); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('drop', new THREE.Float32BufferAttribute(drop, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, (z0 + z1) / 2), 24);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: values.time, screen: values.screen, dusk: values.dusk }, vertexShader: 'attribute vec4 drop; uniform float time; uniform vec2 screen; varying float vShow; void main() { float whole = (drop.z + sqrt(drop.z * drop.z + 19.6 * .72)) / 9.8, t = fract(time / whole + drop.y) * whole; vec3 p = position + vec3(cos(drop.x) * drop.w * t, drop.z * t - 4.9 * t * t, sin(drop.x) * drop.w * t); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); float px = .055 * projectionMatrix[1][1] * screen.y * .5 / max(gl_Position.w, .2); gl_PointSize = max(px, 1.5); vShow = min(1., px * px / (gl_PointSize * gl_PointSize) * 1.5); }',
    fragmentShader: 'uniform float dusk; varying float vShow; void main() { vec2 q = gl_PointCoord * 2. - 1.; if (dot(q, q) > 1.) discard; gl_FragColor = vec4(mix(vec3(.8, .87, .92), vec3(.62, .55, .5), dusk), .62 * vShow);\n#include <colorspace_fragment>\n}' }), o = new THREE.Points(g, m); o.name = 'square:fountain'; return o;
}

// plan: from buildPlan(). water: material of the river. world: what stops the visitor. suns: { day, dusk }, vectors to the sun
export function createSquare({ plan, water, world, suns }) {
  const values = createValues(), group = new THREE.Group(), life = createLife({ plan, shown: () => group.visible }), { traffic } = life, geo = {}, items = []; group.name = 'square: life';
  for (const [k, f] of Object.entries(MODELS)) geo[k] = [0, 1].map(l => toGeometry(f(l))); for (const k of Object.keys(SPEC)) geo[k] = [0, 1, 2].map(l => toGeometry(vehicle(k, l)));
  const put = (kind, x, y, z, turn, o = {}) => { const s = geo[kind][0].boundingSphere ?? (geo[kind][0].computeBoundingSphere(), geo[kind][0].boundingSphere); items.push({ kind, x, y, z, turn, tilt: 0, lights: 1, dye: [1, 1, 1], level: 2, on: true, dark: true, r: s.radius + Math.hypot(s.center.x, s.center.z), mid: s.center.y, ...o }); };
  for (const p of plan.posts) put('post', p.x, p.y, p.z, p.turn); for (const p of plan.lamps) put('lamp', p.x, FLAT, p.z, 0); for (const p of plan.low) put('low', p.x, FLAT, p.z, 0); for (const f of plan.flags) put('pole' + f.pole, f.x, f.y, f.z, 0); for (const b of plan.benches) put('bench', b.x, FLAT, b.z, b.turn); for (const q of plan.signals) put('signal', q.x, FLAT, q.z, q.turn); for (const q of plan.stops) put(q.what + 'Stop', q.x, FLAT, q.z, q.z < 396 ? 0 : Math.PI);
  for (const c of plan.cars) put(c.kind, c.x, FLAT, c.z, c.turn, { lights: 0, dye: dye(c.kind, c.tone) }); for (const c of traffic.all) put(c.kind, c.x, c.y, c.z, c.turn, { car: c, dye: dye(c.kind, c.tone) });
  // one mesh for all models, one for their flat shadows
  const size = list => list.reduce(([v, i], g) => [v + g.attributes.position.count, i + g.index.count], [0, 0]), flat = g => { const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setIndex(g.index); return o; }, low = Object.fromEntries(Object.entries(geo).map(([k, l]) => [k, l.slice(1).map(flat)]));
  const mesh = new THREE.BatchedMesh(items.length, ...size(Object.values(geo).flat()), lookMaterial(values)), shade = new THREE.BatchedMesh(items.length, ...size(Object.values(low).flat()), shadowMaterial(values)); mesh.name = 'square:models'; shade.name = 'square:shadows'; mesh.receiveShadow = true; for (const b of [mesh, shade]) { b.sortObjects = b.frustumCulled = b.perObjectFrustumCulled = false; group.add(b); }
  const ids = {}, dark = {}; for (const k of Object.keys(geo)) { ids[k] = geo[k].map(g => mesh.addGeometry(g)); dark[k] = low[k].map(g => shade.addGeometry(g)); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector4(), pose = q => M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(-q.tilt, q.turn, 0)), S.set(1, 1, 1));
  for (const q of items) { const top = ids[q.kind].length - 1; q.level = top; q.id = mesh.addInstance(ids[q.kind][top]); q.shade = shade.addInstance(dark[q.kind].at(-1)); mesh.setMatrixAt(q.id, pose(q)); shade.setMatrixAt(q.shade, M); mesh.setColorAt(q.id, V.set(...q.dye, q.lights)); }
  // soft dark patch under everything that stands on wheels or legs
  const soft = items.filter(q => SPEC[q.kind] || q.kind === 'bench'), patch = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x07090c, map: contactTexture(64, 5), opacity: .62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), soft.length); patch.name = 'square:contact'; patch.frustumCulled = false; group.add(patch);
  const ground = q => { const [w, , l] = SPEC[q.kind]?.size ?? [2.1, 0, .7]; return M.compose(P.set(q.x, q.y + .008, q.z), Q.setFromEuler(E.set(-q.tilt, q.turn, 0)), S.set(w + .35, 1, l + .35)); }; soft.forEach((q, i) => { q.patch = i; patch.setMatrixAt(i, ground(q)); });
  // lamps of the traffic lights: green on top, red below, as it was before 1959
  const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(.105, 14), new THREE.MeshBasicMaterial({ toneMapped: false }), plan.signals.length * 3), LENS = [['green', 0x2fd06a], ['yellow', 0xffb52e], ['red', 0xff3a26]].map(([k, c]) => [k, new THREE.Color(c)]), colour = new THREE.Color(); lens.name = 'square:signals'; lens.frustumCulled = false; let shown = ''; group.add(lens);
  plan.signals.forEach((q, i) => things.LENS.forEach((y, j) => lens.setMatrixAt(i * 3 + j, M.compose(P.set(q.x + Math.sin(q.turn) * .152, FLAT + y, q.z + Math.cos(q.turn) * .152), Q.setFromEuler(E.set(0, q.turn, 0)), S.set(1, 1, 1)))));
  const signal = light => { shown = light; plan.signals.forEach((_, i) => LENS.forEach(([k, c], j) => { const on = k === 'green' ? light === 'green' : k === 'yellow' ? light === 'yellow' || light === 'soon' : light === 'red' || light === 'soon'; lens.setColorAt(i * 3 + j, colour.copy(c).multiplyScalar(on ? 1 : .07)); })); lens.instanceColor.needsUpdate = true; }; signal('red');
  const stone = new THREE.Mesh(toGeometry(edges(), 30), lookMaterial(values)); stone.name = 'square:kerbs'; stone.receiveShadow = true; group.add(stone);
  const [bx0, bz0, bx1, bz1] = BASIN.box, pool = new THREE.PlaneGeometry(bx1 - bx0, bz1 - bz0).rotateX(-Math.PI / 2); { const uv = pool.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (bx1 - bx0) / 5, uv.getY(i) * (bz1 - bz0) / 5); } const wet = new THREE.Mesh(pool, water.clone()); wet.material.color.set(0x5b7f86); wet.position.set((bx0 + bx1) / 2, FLAT + .3, (bz0 + bz1) / 2); wet.name = 'square:water'; wet.receiveShadow = true; group.add(wet, fountain(values));
  const head = p => ({ x: p.x + Math.sin(p.turn) * 1.55, z: p.z + Math.cos(p.turn) * 1.55 }), earth = createGround(values, [...plan.posts.filter(p => p.y < 0).map(p => ({ ...head(p), r: 10 })), ...plan.lamps.map(p => ({ ...p, r: 11 })), ...plan.low.map(p => ({ ...p, r: 6 }))]); group.add(earth.group);
  const flags = createFlags(plan, values), wood = createTrees(plan.trees, values, lookMaterial(values)), wires = createWires(overhead(plan), values), glow = halos([...plan.posts.map(p => { const h = head(p); return [h.x, p.y + 7.5, h.z, 1.7]; }), ...plan.lamps.map(p => [p.x, FLAT + 4.95, p.z, 3.2]), ...plan.low.map(p => [p.x, FLAT + 3.22, p.z, 1.3])], values); wires.renderOrder = 2; group.add(flags.mesh, flags.shadow, ...wood, wires, glow);

  // ---- where the sun reaches the ground. For moving things: a list along both lanes, a place every 4 metres
  for (const d of Object.values(suns)) d.normalize(); const lit = sunlight(world, suns);
  for (const q of items) q.sun = Object.fromEntries(Object.keys(suns).map(s => [s, lit(q.x, q.y, q.z, s)])); const sunny = Object.fromEntries(Object.entries(lanes).map(([k, line]) => [k, Object.fromEntries(Object.keys(suns).map(s => [s, Array.from({ length: Math.ceil(line.length / 4) }, (_, i) => { const [x, z] = line.at(i * 4); return lit(x, height(x, z), z, s); })]))]));
  let light = 'day', kinds = false, crowd = null, walkers = null, drawn = null, count = 0;

  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), ball = new THREE.Sphere(), eye = new THREE.Vector3();
  function view(camera, pixels) { // which model, which shadow
    camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); eye.setFromMatrixPosition(camera.matrixWorld); const k = camera.projectionMatrix.elements[5] * pixels / 1800, slope = values.slope.value.length();
    for (const q of items) {
      const r = REACH[q.kind], d = Math.hypot(q.x - eye.x, q.y + q.mid - eye.y, q.z - eye.z) / k, on = d < r[2] && frustum.intersectsSphere(ball.set(P.set(q.x, q.y + q.mid, q.z), q.r + .5)), top = ids[q.kind].length - 1, near = q.level === 0 ? 1.1 : 1, half = q.level === 1 ? 1.1 : 1, l = d < r[0] * near ? 0 : top === 1 || d < r[1] * half ? 1 : 2;
      if (on !== q.on) mesh.setVisibleAt(q.id, q.on = on); if (on && l !== q.level) { mesh.setGeometryIdAt(q.id, ids[q.kind][l]); q.level = l; }
      const c = q.car, sun = c ? sunny[c.type.lane][light][Math.floor(c.s / 4)] ?? true : q.sun[light], black = sun && d < r[3] && frustum.intersectsSphere(ball.set(P, q.r + q.mid * 2 * slope + .5)); if (black !== q.dark) shade.setVisibleAt(q.shade, q.dark = black); if (black && top === 2) { const s = d < 45 ? 0 : 1; if (s !== q.thin) { q.thin = s; shade.setGeometryIdAt(q.shade, dark[q.kind][s]); } }
    }
  }
  const api = {
    group, plan, traffic, values, solids: life.solids, solidsNear: life.solidsNear, under: life.under, hit: (o, d, far) => life.hit(o, d, far, crowd?.hit), suns, lit, get visible() { return group.visible; }, set visible(on) { group.visible = on; if (crowd) crowd.group.visible = on; },
    // the standing visitors (people.js) and those who walk (folk.js, walkers.js)
    people(standing, moving, picture) { crowd = standing; walkers = moving; drawn = picture; life.people(standing.people, moving); group.add(picture.group); api.showKinds(kinds); api.setLight(light); },
    get walkers() { return walkers; }, get crowd() { return crowd; },
    setLight(name) { light = name; const d = suns[name]; values.dusk.value = name === 'dusk' ? 1 : 0; values.slope.value.set(d.x / d.y, d.z / d.y); const o = name === 'day' ? .5 : .42; shade.material.opacity = flags.shadow.material.opacity = o; if (drawn) drawn.group.children[1].material.opacity = o; earth.setDusk(name === 'dusk'); glow.visible = name === 'dusk' && !kinds; crowd?.setSun(d, name, o); },
    showKinds(on) { kinds = on; const c = new THREE.Color(INFILL); values.flatColour.value.set(c.r, c.g, c.b, on ? .74 : 0); earth.group.visible = !on; crowd?.setMode(on ? 'sources' : 'materials'); drawn?.setMode(on ? 'sources' : 'materials'); glow.visible = light === 'dusk' && !on; },
    // guest: feet of the visitor, or null. pixels: height of the picture in points
    update(dt, camera, pixels, width, guest) {
      if (!group.visible) return; values.time.value += dt; values.screen.value.set(width, pixels); life.update(dt, guest); if (traffic.light !== shown) signal(traffic.light);
      for (const q of items) { const c = q.car; if (!c) continue; q.x = c.x; q.y = c.y; q.z = c.z; q.turn = c.turn; q.tilt = c.tilt; mesh.setMatrixAt(q.id, pose(q)); shade.setMatrixAt(q.shade, M); patch.setMatrixAt(q.patch, ground(q)); } patch.instanceMatrix.needsUpdate = true; view(camera, pixels); drawn?.update(camera, pixels, light); if (count++ % 3 === 0) crowd?.update(camera, pixels);
    },
    get stats() { let triangles = 0; group.traverse(q => { if ((q.isMesh || q.isPoints) && q.visible) { const g = q.geometry; if (q.isBatchedMesh) for (let i = 0; i < q._multiDrawCount; i++) triangles += q._multiDrawCounts[i] / 3; else if (q.isMesh) triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * (q.isInstancedMesh ? q.count : 1); } }); return { triangles: Math.round(triangles), items: items.length, shown: items.filter(q => q.on).length, shadows: items.filter(q => q.dark).length, levels: [0, 1, 2].map(l => items.filter(q => q.on && q.level === l).length), walkers: walkers?.all.length ?? 0, standing: crowd?.people.length ?? 0 }; },
  };
  api.setLight('day'); return api;
}
