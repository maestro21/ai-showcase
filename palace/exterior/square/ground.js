// The ground of the square: paving, lawns, garden paths, asphalt, setts with tram rails. One small list of flat areas and one shader that draws the stones in metres, so nothing is blurred near the feet and nothing repeats.
// Like the ground of the city it is painted in order and without depth, so thin layers don't flicker far away. Only the road over the bridge is a real surface.
import * as THREE from 'three';
import { FLAT, ROAD, middle, lanes, beside, random, height, onBridge, CROSSING, EAST, FORECOURT, LAWNS, GROVES, BEDS, CARPARK } from './plan.js';
const AREA = { setts: 0, alley: 1, lawn: 2, sand: 3, bed: 4, asphalt: 5, lane: 6, tram: 7, cobble: 8, mark: 9 };
const linear = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, col = hex => `vec3(${[hex >> 16, hex >> 8 & 255, hex & 255].map(v => linear(v).toFixed(4)).join()})`;

class Areas {
  pos = []; area = []; local = []; idx = [];
  rect([x0, z0, x1, z1], kind, r = 0) { const o = this.pos.length / 3, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.pos.push(x0 + hx + u * hx, FLAT, z0 + hz + v * hz); this.area.push(AREA[kind], r, hx, hz); this.local.push(u * hx, v * hz); } this.idx.push(o, o + 2, o + 1, o, o + 3, o + 2); return this; }
  // a band beside a line, from s0 to s1 metres along it and from o0 to o1 to its right; o0 and o1 can be functions of s
  strip(line, s0, s1, o0, o1, kind, { keep = () => true, lift = () => FLAT, step = 40 } = {}) {
    const f = q => typeof q === 'function' ? q : () => q, A = f(o0), B = f(o1), dir = s => { const a = line.at(s - .6), b = line.at(s + .6), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, n = Math.max(1, Math.round(s1 - s0)), mid = (s0 + s1) / 2; let last = null, turn = 0, was = dir(s0), prev = -1;
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n, d = dir(s); turn += Math.acos(Math.min(1, d[0] * was[0] + d[1] * was[1])); was = d; const [x, z] = line.at(s), show = keep(x, z), a = A(s), b = B(s), moved = last && (Math.abs(a - last.a) + Math.abs(b - last.b) > .15 || Math.abs(lift(x, z) - last.y) > .004); if (i && i < n && last && show === last.show && turn < .035 && s - last.s < step && !moved) continue;
      const o = this.pos.length / 3; for (const q of [a, b]) { const px = x - d[1] * q, pz = z + d[0] * q; this.pos.push(px, lift(px, pz), pz); this.area.push(AREA[kind], (a + b) / 2, Math.abs(b - a) / 2, (s1 - s0) / 2); this.local.push(q - (a + b) / 2, s - mid); }
      if (prev >= 0 && show && last.show) this.idx.push(prev, prev + 1, o, prev + 1, o + 1, o); last = { s, show, a, b, y: lift(x, z) }; turn = 0; prev = o;
    } return this;
  }
  fan(line, s, r, kind) { const [x, z, tx, tz] = line.at(s), k = s ? 1 : -1, o = this.pos.length / 3, n = 20; for (let i = -1; i <= n; i++) { const a = i / n * Math.PI - Math.PI / 2, u = i < 0 ? 0 : Math.cos(a) * r * k, v = i < 0 ? 0 : Math.sin(a) * r; this.pos.push(x + tx * u - tz * v, FLAT, z + tz * u + tx * v); this.area.push(AREA[kind], 0, r + 9, r + 9); this.local.push(i < 0 ? 0 : 9, 0); if (i > 0) this.idx.push(...(k > 0 ? [o, o + i, o + i + 1] : [o, o + i + 1, o + i])); } return this; }
  geometry() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('area', f(this.area, 4)); g.setAttribute('local', f(this.local, 2)); for (let i = 0; i < this.idx.length; i += 3) { const [a, b, c] = this.idx.slice(i, i + 3).map(q => [this.pos[q * 3], this.pos[q * 3 + 2]]); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) [this.idx[i + 1], this.idx[i + 2]] = [this.idx[i + 2], this.idx[i + 1]]; } g.setIndex(this.idx); return g; }
}
// noise that repeats without a seam: r soft clouds, g fine grain, b blades of grass
function grain(n = 256) {
  const rnd = random(4711), table = Float32Array.from({ length: 65536 }, rnd), soft = k => k * k * (3 - 2 * k), d = new Uint8Array(n * n * 4), at = (i, j, f, o) => table[(((i % f) + f) % f + (((j % f) + f) % f) * f + o) & 65535], noise = (x, y, f, o) => { const u = x * f, v = y * f, i = Math.floor(u), j = Math.floor(v), a = soft(u - i), b = soft(v - j); return (at(i, j, f, o) * (1 - a) + at(i + 1, j, f, o) * a) * (1 - b) + (at(i, j + 1, f, o) * (1 - a) + at(i + 1, j + 1, f, o) * a) * b; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, k = (j * n + i) * 4, cloud = [4, 8, 16, 32, 64].reduce((s, f, q) => s + noise(x, y, f, q * 977) * .5 ** (q + 1), 0) / .97; d[k] = 255 * Math.min(1, Math.max(0, (cloud - .5) * 1.7 + .5)); d[k + 1] = 255 * (.65 * table[(k * 7 + 13) & 65535] + .35 * noise(x, y, 64, 5000)); d[k + 2] = 255 * (.55 * noise(x, y, 64, 9000) + .45 * noise(x + .3 * y, y, 128, 12000)); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); return t;
}
const HEAD = `varying vec4 vArea; varying vec2 vLocal; varying vec3 vAt; uniform sampler2D grain; uniform vec4 flatColour;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // how much of the pixel a thin line covers, so far lines get pale and don't flicker. px: size of the pixel in metres
  float line(float d, float width, float px) { float w = max(width, px); return clamp((w * .5 - abs(d)) / px + .5, 0., 1.) * width / w; }
  float lines(float p, float period, float width, float px) { return mix(line((fract(p / period + .5) - .5) * period, width, px), width / period, smoothstep(.3 * period, .8 * period, px)); }
  // rows of stones, every second row moved by half a stone. x: tone of the stone 0-1, far away .5; y: joint; zw: place in the stone, -1 to 1
  vec4 stones(vec2 p, vec2 px, vec2 size, float gap) { float row = floor(p.y / size.y), show = (1. - smoothstep(.3, .9, px.x / size.x)) * (1. - smoothstep(.3, .9, px.y / size.y)); vec2 q = vec2(p.x + .5 * size.x * mod(row, 2.), p.y); return vec4(mix(.5, hash(floor(q / size)), show), max(lines(q.x, size.x, gap, px.x), lines(q.y, size.y, gap, px.y)), (fract(q / size) * 2. - 1.) * show); }`;
const BODY = `
  vec2 at = vAt.xz, px = max(fwidth(at), vec2(1e-4)), lp = max(fwidth(vLocal), vec2(1e-4)); float kind = floor(vArea.x + .5), one = max(px.x, px.y), wide = texture2D(grain, at / 71.).r, mid = texture2D(grain, at / 9.7 + .37).r, fine = texture2D(grain, at / 1.37).g, rough = .94, steel = 0.; vec2 tilt = vec2(0.); vec3 c;
  float edge; { vec2 q = abs(vLocal) - vArea.zw + vArea.y; edge = vArea.y - length(max(q, 0.)) - min(max(q.x, q.y), 0.); } // metres to the edge of a lawn with round corners
  float o = vLocal.x + vArea.y; // for the lanes: metres to the right of their middle
  float dust = .86 + .16 * wide + .12 * mid + .1 * (fine - .5);
  if (kind < .5) { // small stones of the open square, a band of dark granite at every pair of flags
    vec4 s = stones(at, px, vec2(.42, .21), .012); float band = lines(at.y - 262., 18., .8, px.y); vec4 b = stones(at, px, vec2(1.2, .8), .012);
    c = mix(${col(0xaaa498)} * (.84 + .32 * s.x), ${col(0x7e6a62)} * (.86 + .28 * b.x), band) * (1. - .42 * mix(s.y, b.y, band)) * dust; tilt = s.zw * s.zw * s.zw * .1 * (1. - band); rough = .9;
  } else if (kind < 1.5) { // light alley: big slabs in frames with a ring in every frame
    vec2 cell = vec2((fract((at.x + 50.) / 33.3333) - .5) * 33.3333, (fract((at.y - 262.) / 18.) - .5) * 18.); float far = length(cell), ring = line(far - 5.2, .8, one) + line(far - 1.3, .5, one), band = max(lines(at.x + 50., 33.3333, 1.1, px.x), lines(at.y - 262., 18., 1.1, px.y));
    vec4 s = stones(at, px, vec2(1.6, .8), .012), b = stones(at + .4, px, vec2(1.1, 1.1), .012); float dark = clamp(max(band, ring), 0., 1.);
    c = mix(${col(0xcfc7b7)} * (.9 + .2 * s.x), ${col(0x86695f)} * (.88 + .24 * b.x), dark) * (1. - .38 * mix(s.y, b.y, dark)) * dust; rough = .82 - .16 * dark;
  } else if (kind < 4.5) { // garden: lawn with a stone edge, flowers, sand between them
    vec3 sand = ${col(0xc9b48c)} * (.8 + .22 * mid + .14 * wide + .16 * (fine - .5)), stone = ${col(0xa8a196)} * (.92 + .16 * hash(floor(at * 1.3)));
    if (kind > 2.5 && kind < 3.5) c = sand; else {
      float tuft = texture2D(grain, at / 2.3).b, blade = texture2D(grain, at.yx / .61).b, near = 1. - smoothstep(.02, .2, one); vec3 grass = mix(${col(0x4d6a2c)}, ${col(0x8ba04f)}, clamp(.42 * mid + .3 * wide + .3 * (tuft - .5) + .34 * (blade - .5) * near + .12, 0., 1.)); tilt = (vec2(tuft, blade) - .5) * .5 * near;
      if (kind > 3.5) { float across = abs(vLocal.x), pick = hash(floor(at / .13)), show = 1. - smoothstep(.05, .22, one); vec3 bloom = across > 1.08 ? ${col(0xe9e4d2)} : across > .42 ? ${col(0xc22a22)} : ${col(0xe2b13c)}; grass = mix(grass * .7, bloom * (.8 + .4 * pick), mix(.62, step(.38, pick), show)); }
      c = mix(grass, stone, clamp((.22 - edge) / one + .5, 0., 1.) * step(kind, 2.5)); c = mix(sand, c, clamp(edge / one + .5, 0., 1.)); }
  } else if (kind < 6.5 || kind > 8.5) { // asphalt; in a lane the wheels have polished it, dust lies at the kerb
    c = ${col(0x66676a)} * (.72 + .26 * mid + .16 * wide + .34 * (fine - .5)); rough = .92;
    if (kind > 5.5 && kind < 6.5) { float wheel = exp(-pow((abs(o) - .74) / .3, 2.)), oil = exp(-pow(o / .4, 2.)) * smoothstep(.35, .7, mid); c *= 1. - .17 * wheel - .22 * oil; rough -= .16 * wheel + .1 * oil; c = mix(c, ${col(0x9a9384)}, .42 * smoothstep(3., 3.9, o));
      vec2 lid = vec2(o + 1.7, mod(vLocal.y, 53.) - 26.); float r = length(lid); if (r < .42) { float grid = lines(lid.x, .09, .03, lp.x) + lines(lid.y, .09, .03, lp.y); c = mix(c, ${col(0x3b3a39)} * (1.2 - .5 * grid), clamp((.36 - r) / one + .5, 0., 1.)); } }
    if (kind > 8.5) c = mix(c, ${col(0xd9d6cc)}, (.35 + .6 * smoothstep(.25, .6, .55 * mid + .45 * fine)) * clamp(min(vArea.z - abs(vLocal.x), vArea.w - abs(vLocal.y)) / one + .5, 0., 1.));
  } else if (kind < 7.5) { // tram track: setts, two rails of 1524 mm gauge with their grooves
    vec4 s = stones(vec2(o, vLocal.y), lp, vec2(.23, .125), .014); c = mix(${col(0x77706a)}, ${col(0x8d7a6c)}, s.x) * (.82 + .3 * s.x) * (1. - .5 * s.y) * dust; tilt = s.zw * s.zw * s.zw * .16; float r = abs(o) - .797, groove = line(r + .062, .04, lp.x), rail = line(r, .068, lp.x);
    c = mix(c, ${col(0x1c1b1a)}, groove); c = mix(c, ${col(0xb9bab8)}, rail); steel = rail; rough = mix(.88, .3, rail); tilt *= 1. - rail;
  } else { vec4 s = stones(at, px, vec2(.27, .2), .022); c = mix(${col(0x7d766c)}, ${col(0x968a7a)}, s.x) * (.82 + .32 * s.x) * (1. - .5 * s.y) * dust; tilt = s.zw * s.zw * s.zw * .2; }
  diffuseColor.rgb = mix(c, flatColour.rgb, flatColour.a);`;
function groundMaterial(values, over = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, ...over }), noise = groundMaterial.noise ??= grain(); m.onBeforeCompile = s => {
    s.uniforms.grain = { value: noise }; s.uniforms.flatColour = values.flatColour;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 area; attribute vec2 local; varying vec4 vArea; varying vec2 vLocal; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArea = area; vLocal = local; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_fragment>', BODY).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(rough, .95, flatColour.a);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = steel * (1. - flatColour.a);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(normalize(vec3(tilt.x, 1., tilt.y)), 0.)).xyz);');
  }; m.customProgramCacheKey = () => 'square-ground'; return m;
}
// pools: [{ x, z, r, warm }] - where the lamps throw their light at dusk
export function createGround(values, pools) {
  const group = new THREE.Group(), L = middle.length, s0 = (x, z) => middle.near(x, z)[0], from = s0(392, 78), end = s0(444, 115), low = new Areas(), high = new Areas(), flatAll = () => true; group.name = 'square: ground';
  const [x0, z0, x1, z1] = FORECOURT.field, [a0, , a1] = FORECOURT.alley; low.rect([x0, z0, a0, z1], 'setts').rect([a1, z0, x1, z1], 'setts').rect([a0, z0, a1, z1], 'alley').rect([-100, 412.5, 100, 591], 'sand').rect([124, 412.5, 242, 584], 'sand');
  for (const r of LAWNS) low.rect(r, 'lawn', 3); for (const r of GROVES) low.rect(r, 'lawn', r[1] < 400 ? 0 : 3); for (const s of [-1, 1]) low.rect(s > 0 ? [79.8, 423, 98.4, 587] : [-98.4, 423, -79.8, 587], 'lawn', 2); for (const r of [[15, 407.6, 100, 411.8], [-90, 407.6, -15, 411.8], [124, 407.6, 204, 411.8]]) low.rect(r, 'lawn', 1); for (const r of BEDS) low.rect(r, 'bed', .8);
  low.rect(CARPARK.box, 'cobble').rect([EAST.x - EAST.half, EAST.z0 - 1, EAST.x + EAST.half, EAST.z1], 'asphalt');
  const side = s0(222, 112), top = s0(222, 372); for (const e of [-1, 1]) { low.strip(middle, from, s0(222, 380), e * 9, e * 12, 'setts').strip(middle, side - 4, top + 4, e * 12, e * 15.4, 'lawn'); low.strip(middle, 72, end, e * 9, e * 13.6, 'setts').strip(middle, 74, end - 4, e * 13.6, e * 28.9, 'lawn'); }
  // islands inside the two loops
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * k * (k * (k * 6 - 15) + 10); }, isle = (a, b, k) => low.strip(middle, a, b, s => -Math.max(0, ROAD.turn * k(s) - .3), s => Math.max(0, ROAD.turn * k(s) - .3), 'lawn'); isle(0, 62, s => ease((62 - s) / 58)); isle(L - 62, L, s => ease((s - L + 62) / 58)); low.fan(middle, 0, ROAD.turn - .3, 'lawn').fan(middle, L, ROAD.turn - .3, 'lawn');
  const road = (to, o) => to.strip(lanes.car, 0, lanes.car.length, ROAD.tram + 1.25 - ROAD.lane, ROAD.half - ROAD.lane, 'lane', o).strip(lanes.tram, 0, lanes.tram.length, -ROAD.tram, 1.25, 'tram', o); road(high);
  for (const s of [-1, 1]) { const x = CROSSING.x + s * CROSSING.half; for (let z = CROSSING.z - 8.4; z < CROSSING.z + 8.5; z += 1.2) high.rect([x - .14, z, x + .14, z + .7], 'mark'); high.rect(s < 0 ? [x - 1.3, CROSSING.z + .4, x - .95, CROSSING.z + 8.7] : [x + .95, CROSSING.z - 8.7, x + 1.3, CROSSING.z - .4], 'mark'); }
  const bridge = new Areas(); road(bridge, { keep: (x, z) => onBridge(x, z, 9), lift: height, step: 3 });
  const add = (g, m, order, name) => { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.receiveShadow = true; o.matrixAutoUpdate = false; o.name = name; group.add(o); return o; }, painted = groundMaterial(values, { depthTest: false, depthWrite: false });
  add(low.geometry(), painted, -25.3, 'square:areas'); add(high.geometry(), painted, -24.5, 'square:road'); add(bridge.geometry(), groundMaterial(values, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 0, 'square:road on the bridge');
  // light of the lamps: it makes the painted ground brighter, so the stones stay visible in it
  const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.min(1, Math.hypot(i % n + .5 - n / 2, Math.floor(i / n) + .5 - n / 2) / (n / 2)), v = 255 * (1 - r * r) ** 2; d.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const shine = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color: 0xffc477, fog: false, toneMapped: false, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }), pools.length), M = new THREE.Matrix4(); pools.forEach((p, i) => shine.setMatrixAt(i, M.makeScale(p.r, 1, p.r).setPosition(p.x, FLAT, p.z))); shine.renderOrder = -24.4; shine.frustumCulled = false; shine.name = 'square:light of the lamps'; group.add(shine);
  return { group, setDusk(on) { shine.visible = on; } };
}
