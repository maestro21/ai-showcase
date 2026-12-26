import * as THREE from 'three';
import { walk } from '../exterior/foyer-model.js';
import { roomParts, views, SPEEDS } from './parts.js';
import { marble, NO_LAMPS } from './marble.js';
import { skyTexture } from '../exterior/scenic.js';
import { createNavigator, EYE } from '../nav/controller.js';
import { createHud, picture, uncover } from '../nav/hud.js';
import { interiorWorld, peopleAround, HALL } from '../nav/interior-world.js';
import { outOfHall, toExhibit, handOver, jumpTo, findPlace, arrival, dropAddress, keep } from '../nav/places.js';
import { loadPeople, createCrowd } from '../people/people.js';
import { loadTrial } from './trial.js';
import { MASSING, chosen, withEntrance } from '../exterior/massing.js';
import { SHEETS, pylonsOf, withPylons, reseat } from '../nav/editions.js';
const $ = s => document.querySelector(s), params = new URLSearchParams(location.search), json = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); });
const pick = (name, list) => list.includes(params.get(name)) ? params.get(name) : list[0];
const LEVEL = { documented: 0x4f86c6, derived: 0x5fa777, assumed: 0xe08a3c, uncertain: 0xb05fc4 };
const LOOK = { granite: 0xa9adb0, granitePaving: 0x9a9ea2, stone: 0xb9b6b0, pylon: 0xa39e95, floor: 0x77767a, light: 0xd4d1ca, ceiling: 0xcfccc6, dark: 0x3b3d42, metal: 0x4a463f, mosaic: 0x9aa3ad, glass: 0xdcebf5, glow: 0xffffff };
// Light is our reading of "mostly reflected light" (1939): the ceiling wells glow and the hall lights itself through the environment map.
const LIGHTS = {
  day: { sky: 0xc9dbe8, sun: 3.2, hemi: .5, well: 0xfffaf2, wellPower: 1.5, points: 120, env: .75, exposure: .95 },
  evening: { sky: 0x101a2c, sun: 0, hemi: .12, well: 0xffe9c8, wellPower: 2, points: 190, env: .8, exposure: 1 },
};
// the camera that matches Baransky's 1939 sheet: 1905 x 1223 px, horizon and vanishing point off centre
const pylons = pylonsOf(params), SHEET = SHEETS[pylons];
const VIEWS = views(SHEET);
const HALL_FROM = 17; // where the visitor counts as being in the front hall
window.__foyer = { ready: false };
let dict = {}, lang = params.get('lang') || (navigator.language.startsWith('ru') ? 'ru' : 'en'), view = params.get('view') || 'centre';
let mode = pick('mode', ['materials', 'grey', 'sources']), light = pick('light', ['day', 'evening']), end = pick('end', ['portal', 'wall']), front = pick('front', ['hall', 'street']), hallLight = pick('hall', ['v2', 'warm']), finish = pick('finish', ['accepted', 'new']);
let people = params.get('people') !== 'off', crowds = []; // visitors, only in the foyer
const t = k => dict[k] ?? k; let nav, hud, pos, leaving = false, boxes, D, E, items = [], lines, rich = {}, trial, mural, floorMesh;
const touch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', touch);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; $('#view').appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color();
const camera = new THREE.PerspectiveCamera(62, 1, .1, 300); camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xffffff, 0x9a948a, 1); scene.add(hemi);
// the sun stands in the same direction as on the exterior page
const sun = new THREE.DirectionalLight(0xfff0d8, 3); sun.position.set(-95, 68, 110); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 75, bottom: -70, near: 5, far: 290 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun);
const points = [-22.5, 0, 22.5].map(x => { const l = new THREE.PointLight(0xffffff, 1, 45, 1.6); l.position.set(x, 14.5, 0); scene.add(l); return l; });
// planar reflection for the polished floor
const mirror = { target: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), matrix: new THREE.Matrix4(), camera: new THREE.PerspectiveCamera() };
mirror.camera.rotation.order = 'YXZ';
// closes the gap below the walls in the reflection, otherwise the blur picks up the sky there
const skirt = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x4a4038, side: THREE.BackSide })); skirt.visible = false; scene.add(skirt);
skirt.geometry.setIndex([...skirt.geometry.index.array].filter((_, i) => i < 12 || i >= 18)); // open at the top
const FRONT = ['granite', 'granitePaving', 'column']; let envHall;
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), pmrem = new THREE.PMREMGenerator(renderer); let env;

async function loadMaterials() {
  const load = async n => { const x = await new THREE.TextureLoader().loadAsync(`../textures/marble-${n}-2k.jpg`); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; return x; };
  const granite = new THREE.TextureLoader().loadAsync('../textures/granite002b-2k-color.jpg'), [gold, floor, pale] = await Promise.all(['gold', 'floor', 'light'].map(load)), grey = await granite, M = D.materials, std = o => new THREE.MeshStandardMaterial(o);
  grey.colorSpace = THREE.SRGBColorSpace; grey.wrapS = grey.wrapT = THREE.RepeatWrapping; grey.anisotropy = 8;
  rich = {
    granite: marble(grey, [3, 1.5], { lamps: false, tint: 0xe9eef3, roughness: .85, tile: .9, joint: .02 }), granitePaving: marble(grey, [3, 1.5], { lamps: false, tint: 0xc9d0d6, roughness: .8, tile: .9, joint: .02 }), column: Object.assign(std({ color: 0xa7a9aa, roughness: .85, normalMap: ribMap() }), { onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', NO_LAMPS); } }),
    pylon: marble(gold, M.pylon.slab, { tint: 0xf1f3f6, roughness: .28 }), stone: marble(pale, M.stone.slab, { tint: 0xe2e6ec, roughness: .4 }), light: marble(pale, M.light.slab, { tint: 0xffffff, roughness: .35, joint: .001 }),
    floor: marble(floor, M.floor.slab, { tint: 0xb9bcc0, roughness: .3, worldGrid: true, mirror: { texture: mirror.target.texture, matrix: mirror.matrix } }),
    metal: std({ color: 0x5a4630, metalness: .8, roughness: .5 }), ceiling: std({ color: 0xe9e4da, roughness: .95 }), mosaic: std({ color: 0xa9a294, roughness: .7 }), dark: std({ color: 0x1d1c1e, roughness: .9 }),
  };
}
const unit = new THREE.BoxGeometry(1, 1, 1), rod = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
// ribs of the columns: a normal map, no triangles
function ribMap(n = 128) {
  const h = i => { const d = Math.abs(((i % n + n) % n + .5) / n - .5) * 2, s = (a, b) => Math.min(1, Math.max(0, (d - a) / (b - a))); return .5 * s(.36, .44) + .5 * s(.62, .7); }, data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const slope = -(h(i + 1) - h(i - 1)) * n / 2 * .3, l = Math.hypot(slope, 1); data.set([(slope / l * .5 + .5) * 255, 128, (1 / l * .5 + .5) * 255, 255], i * 4); }
  const x = new THREE.DataTexture(data, n, 1); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(E.values.columnRibs.v, 1); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true; return x;
}
function build() {
  for (const m of items) { scene.remove(m); m.userData.plain.dispose(); m.dispose(); } if (lines) { scene.remove(lines); lines.geometry.dispose(); lines.material.dispose(); }
  boxes = roomParts(D, E, { end, front }); items = [];
  if (nav) nav.world = interiorWorld(boxes, D, front === 'hall', E.values.soffit.v); const groups = new Map(); for (const b of boxes) groups.set(b.look, [...(groups.get(b.look) || []), b]);
  for (const [look, list] of groups) {
    const m = new THREE.MeshStandardMaterial({ roughness: look === 'floor' ? .35 : .85 });
    if (look === 'glass') Object.assign(m, { transparent: true, opacity: .28 });
    const mesh = new THREE.InstancedMesh(look === 'column' ? rod : unit, m, list.length), M = new THREE.Matrix4();
    list.forEach((b, i) => { const s = b.max.map((v, k) => Math.max(v - b.min[k], .001) / (look === 'column' && k !== 1 ? 2 : 1)); mesh.setMatrixAt(i, M.makeScale(...s).setPosition(...b.max.map((v, k) => (v + b.min[k]) / 2))); });
    mesh.castShadow = look !== 'glass'; mesh.receiveShadow = true; mesh.userData = { list, look, plain: m }; mesh.computeBoundingSphere(); scene.add(mesh); items.push(mesh); if (look === 'floor') floorMesh = mesh;
  }
  // lines on edges keep a grey box readable without textures
  const e = new THREE.EdgesGeometry(unit).attributes.position, pts = [];
  for (const b of boxes) if (b.look !== 'column') for (let i = 0; i < e.count; i++) pts.push(...[e.getX(i), e.getY(i), e.getZ(i)].map((v, k) => (b.min[k] + b.max[k]) / 2 + v * (b.max[k] - b.min[k])));
  lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0x2c2c30, transparent: true, opacity: .35 })); scene.add(lines);
}
// colours, materials and lamps of the chosen look
function dress() {
  const c = new THREE.Color(), S = LIGHTS[light], materials = mode === 'materials';
  for (const m of items) {
    const { look, list, plain } = m.userData; m.material = materials && (finish === 'new' && trial?.looks[look] || rich[look]) || plain;
    list.forEach((b, i) => { c.set(m.material === plain ? LOOK[look] : 0xffffff); if (mode === 'sources' && look !== 'glow') c.lerp(new THREE.Color(LEVEL[b.level]), .62); m.setColorAt(i, c); }); m.instanceColor.needsUpdate = true;
    if (look === 'glow') { plain.color.set(0); plain.emissive.set(S.well); plain.emissiveIntensity = S.wellPower; }
  }
  // the light on the stone stays as it was accepted: visitors are hidden while the room is captured
  for (const c of crowds) { c.group.visible = false; c.setMode(mode); }
  if (trial) trial.group.visible = materials && finish === 'new'; if (mural) mural.visible = materials; lines.visible = !materials; scene.background = new THREE.Color(S.sky); sun.intensity = S.sun; hemi.intensity = materials ? S.hemi : S.hemi + 1; if (front === 'hall') hemi.color.set(light === 'day' ? 0xdbe9f8 : 0xffffff); renderer.toneMappingExposure = S.exposure;
  for (const p of points) { p.color.set(S.well); p.intensity = S.points; }
}
function paint() {
  dress(); const S = LIGHTS[light];
  renderer.shadowMap.needsUpdate = true; scene.environment = null; env?.dispose(); env = pmrem.fromScene(scene, .03, .1, 200, { size: 128, position: new THREE.Vector3(0, 6, 0) }); scene.environment = env.texture;
  // the front hall is lit by what is seen from inside it, not by the foyer lamps
  envHall?.dispose(); envHall = null; if (front === 'hall') { const warm = light === 'day' && hallLight === 'warm', cool = hemi.color.getHex(); if (light === 'day') scene.background = warm ? new THREE.Color(0xe9e2d4) : skyTexture('day'); if (warm) hemi.color.set(0xffecd2);
    envHall = pmrem.fromScene(scene, .03, .1, 300, { size: 128, position: new THREE.Vector3(0, 6, 28) }); if (warm) { hemi.color.setHex(cool); scene.background = skyTexture('day'); } } // warm: only what the hall stone reflects changes, the foyer stays as in v2
  for (const l of FRONT) if (rich[l]) { rich[l].envMap = envHall?.texture ?? null; rich[l].envMapIntensity = 1.2; rich[l].needsUpdate = true; } scene.environmentIntensity = S.env;
  showPeople(); document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode)); $('#legend').hidden = mode !== 'sources'; texts();
}
// New stone and ceiling, not accepted yet: loaded only when asked for. The accepted look stays the first one.
async function setFinish(f) {
  finish = f; if (f === 'new' && !trial) { trial = await loadTrial(D).catch(e => { console.warn('new finish not loaded', e); finish = 'accepted'; }); if (trial) scene.add(trial.group); }
}
// All shaders are built side by side before the first picture; one after another they held the page for three seconds.
// Each material has three of them: for the capture of the room, for the mirror in the floor and for the screen.
async function buildShaders() {
  const glow = Object.assign(new THREE.Texture(), { mapping: THREE.CubeUVReflectionMapping, image: { width: 384, height: 512 } }), guests = crowds.flatMap(c => c.group.children); // stands for the captured light: only its kind and height matter here
  const pass = (list, target, light) => { renderer.setRenderTarget(target); scene.environment = light; for (const l of FRONT) if (rich[l]) rich[l].envMap = light; for (const o of list) renderer.compile(o, camera, scene); };
  dress(); pass(items, mirror.target, null); pass([...items, ...guests, skirt], mirror.target, glow); pass([...items, ...guests], null, glow); scene.environment = null; for (const l of FRONT) if (rich[l]) rich[l].envMap = null;
  pmrem.fromScene(new THREE.Scene(), .03, .1, 1, { size: 128 }).dispose(); while (renderer.info.programs.some(p => !p.isReady())) await new Promise(r => setTimeout(r, 8));
}
function showPeople() { for (const c of crowds) c.group.visible = people; renderer.shadowMap.needsUpdate = true; }
function texts() {
  $('#people').dataset.t = people ? 'people.on' : 'people.off'; $('#people').hidden = !crowds.length;
  document.documentElement.lang = lang; document.title = t('title');
  $('#light').dataset.t = 'light.' + light; $('#hallLight').dataset.t = 'hallLight.' + hallLight; $('#hallLight').hidden = front !== 'hall' || light !== 'day'; $('#finish').dataset.t = 'finish.' + finish; $('#finish').hidden = mode !== 'materials'; $('#end').dataset.t = 'end.' + end; $('#endNote').dataset.t = 'endNote.' + end; $('#help').dataset.t = touch ? 'helpTouch' : 'help';
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = t(e.dataset.t)); $('#lang').textContent = lang === 'ru' ? 'EN' : 'RU';
  $('#outside').href = '../exterior/index.html?mode=colonnade&lang=' + lang; $('#start').href = '../index.html?lang=' + lang;
}
async function setLang(l) { lang = l === 'ru' ? 'ru' : 'en'; dict = await json(`./locales/${lang}.json`); texts(); shown = ''; label(); await hud.setLang(lang); }
function setEnd(e) {
  end = e; build(); paint(); const lim = D.values.length.v / 2 - .7; if (Math.abs(pos.x) > lim && pos.z < 15) nav.teleport({ ...nav.pose, x: Math.sign(pos.x) * lim }); // never leave the visitor inside the wall
}
function go(name) {
  view = VIEWS[name] ? name : 'centre'; const [x, z, deg, up] = VIEWS[view]; nav.teleport({ x, y: EYE, z, yaw: -deg * Math.PI / 180, pitch: up * Math.PI / 180 }); size();
}
const leaveView = () => { if (view) { view = ''; size(); } };
function size() {
  const w = innerWidth, h = innerHeight, k = touch ? .4 : .6; renderer.setSize(w, h); mirror.target.setSize(Math.round(w * k), Math.round(h * k)); camera.aspect = w / h;
  if (view === 'perspective') { // off-centre crop, like the drawing, so the pylons stay vertical
    const k = Math.max(SHEET.w / w, SHEET.h / h), W = w * k, H = h * k, l = (SHEET.w - W) / 2, tp = (SHEET.h - H) / 2, n = camera.near / SHEET.f;
    camera.projectionMatrix.makePerspective((l - SHEET.u) * n, (l + W - SHEET.u) * n, (SHEET.v - tp) * n, (SHEET.v - tp - H) * n, camera.near, camera.far, camera.coordinateSystem); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  } else camera.updateProjectionMatrix();
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
}
const ray = new THREE.Raycaster(), centre = new THREE.Vector2(); let shown = '';
function label() {
  if (!boxes) return; ray.setFromCamera(centre, camera); const hit = ray.intersectObjects(mural?.visible ? [...items, mural] : items)[0]; if (mural && hit?.object === mural) { if (shown !== 'bay5') { shown = 'bay5'; $('#label').textContent = `${t('item.mosaicBay5')}\n${t('level.assumed')}: ${t('mosaicBay5Note')}`; } return; } const b = hit && hit.object.userData.list[hit.instanceId]; if (!b) return;
  for (const c of crowds) { const p = c.hit(ray.ray.origin, ray.ray.direction, hit.distance); if (p) { const s = `${t('people.one')} · ${p.height.toFixed(2)} ${t('metres')}\n${t('level.assumed')}: ${t('people.note')}`; if (s !== shown) { shown = s; $('#label').textContent = s; } return; } }
  const d = D.values[b.key], size = b.max.map((v, k) => (v - b.min[k]).toFixed(1));
  let s = b.front ? `${t(b.id)} · ${t('front.note')}\n${t('level.' + b.level)}` : `${t('item.' + b.id)} · ${size[0]} × ${size[2]} × ${size[1]} ${t('metres')}\n`;
  if (!b.front) s += b.id === 'endWall' ? t('endNote.' + end) : `${t('level.' + b.level)}: ${d ? `${t('dim.' + b.key)} ${Math.abs(d.v)}${b.key === 'pylonsPerRow' ? '' : ' ' + t('metres')} - ${t('source.' + d.source)}` : t('placeOnly')}`;
  if (mode === 'materials' && !b.front) s += `\n${t('material')}: ${t('look.' + b.look + (finish === 'new' && dict['look.' + b.look + '.new'] ? '.new' : ''))} (${t('level.' + D.materials[b.look].level).toLowerCase()})`;
  if (s !== shown) { shown = s; $('#label').textContent = s; }
}
function render() {
  const inHall = pos.z > HALL_FROM; for (const m of items) m.renderOrder = FRONT.includes(m.userData.look) === inHall ? 0 : 1; // the near room first, it hides most of the other one
  nav.apply(camera); camera.updateMatrixWorld(); const { pitch, yaw } = pos;
  for (const c of crowds) { if (c.group.visible) c.update(camera, renderer.domElement.height); c.mesh.renderOrder = inHall ? 1 : 0; }
  if (mode === 'materials' && rich.floor) {
    const m = mirror.camera; m.position.set(pos.x, -camera.position.y, pos.z); m.rotation.set(-pitch, yaw, 0); m.projectionMatrix.copy(camera.projectionMatrix); m.projectionMatrix.elements[9] *= -1; m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); m.updateMatrixWorld();
    mirror.matrix.copy(BIAS).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    floorMesh.visible = false; skirt.visible = true; renderer.setRenderTarget(mirror.target); renderer.render(scene, m); renderer.setRenderTarget(null); floorMesh.visible = true; skirt.visible = false;
  }
  renderer.render(scene, camera);
}
// Movement: the same module as outside. The covered hall is open to the outside, there the visitor goes on to the exterior page.
const shot = () => { render(); return picture(renderer.domElement); };
function jump(id) { const q = findPlace(id); if (q.interior) return go(q.interior); leaving = true; jumpTo('exterior', q.exterior, nav.wanted, lang, shot(), hud.t('say.toOutside')); }
async function createNav() {
  hud = await createHud({ modes: ['walk', 'fly'], go: jump, language: () => setLang(lang === 'ru' ? 'en' : 'ru'), start: l => '../index.html?lang=' + l });
  nav = createNavigator({ canvas: renderer.domElement, stick: hud.stick, knob: hud.knob, world: interiorWorld(boxes, D, front === 'hall', E.values.soffit.v), modes: ['walk', 'fly'], speeds: SPEEDS,
    on: { ...hud.on, act: leaveView, step(to) { if (leaving || front !== 'hall' || !outOfHall(to, HALL)) return false; leaving = true; handOver('exterior', toExhibit({ ...nav.pose, mode: nav.wanted }, E), lang, shot(), hud.t('say.toOutside')); return true; } } });
  pos = nav.body; hud.attach(nav); await hud.setLang(lang); { const o = new ResizeObserver(rows); for (const e of [$('#top'), $('#bar'), hud.root.querySelector('.nav-box'), document.body]) o.observe(e); rows(); } addEventListener('pagehide', () => { if (!leaving) keep('interior', nav.pose); }); addEventListener('pageshow', e => { if (e.persisted) leaving = false; }); // back again from the browser's own memory
}
// The title, the buttons and the movement panel stand under each other. Their height depends on the language and the window, so it is measured.
function rows() {
  const top = $('#top'), bar = $('#bar'), box = hud.root.querySelector('.nav-box'), low = e => e.offsetTop + e.offsetHeight, set = (k, v) => document.body.style.setProperty(k, Math.round(v) + 'px'); if (top.classList.contains('open')) return;
  const small = getComputedStyle($('#about')).display !== 'none'; set('--bar-top', low(top) + 6); set('--nav-top', Math.max(low(bar), small ? low(top) : 0) + 8); if (!touch) return;
  const note = $('#label'), wide = note.offsetWidth > innerWidth - 40, room = innerHeight - 160 - low(box) - 24; note.style.maxHeight = wide ? Math.floor(room / 18) * 18 + 'px' : ''; note.style.visibility = wide && room < 36 ? 'hidden' : ''; // on a tall phone the note stands between the panel and the stick
}
let last = 0, frame = 0;
function loop(now) {
  requestAnimationFrame(loop); if (leaving) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
  nav.world.setExtra(peopleAround(crowds, nav.hull)); nav.update(dt); if (leaving) return;
  render(); if (frame++ % 10 === 0) { label(); hud.where(pos.y + E.values.floorY.v); }
}
const MODES = ['materials', 'grey', 'sources'];
addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey && !nav.paused) { mode = MODES[(MODES.indexOf(mode) + 1) % 3]; paint(); shown = ''; } }); addEventListener('resize', size);
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; paint(); shown = ''; b.blur(); });
$('#light').onclick = e => { light = light === 'day' ? 'evening' : 'day'; paint(); e.currentTarget.blur(); }; $('#hallLight').onclick = e => { hallLight = hallLight === 'v2' ? 'warm' : 'v2'; paint(); e.currentTarget.blur(); }; $('#end').onclick = e => { setEnd(end === 'portal' ? 'wall' : 'portal'); e.currentTarget.blur(); };
$('#finish').onclick = async e => { const b = e.currentTarget; b.blur(); b.disabled = true; await setFinish(finish === 'new' ? 'accepted' : 'new'); paint(); shown = ''; b.disabled = false; };
$('#people').onclick = e => { people = !people; showPeople(); texts(); shown = ''; e.currentTarget.blur(); };
$('#lang').onclick = () => setLang(lang === 'ru' ? 'en' : 'ru'); $('#about').onclick = () => $('#top').classList.toggle('open');
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { go(b.dataset.view); b.blur(); }); $('#outside').onclick = e => { e.preventDefault(); jump('entrance'); };
try {
  [D, E] = await Promise.all([json('../dimensions.json'), json('../entrance-dimensions.json')]); const accepted = D; D = withPylons(D, pylons); E = withEntrance(E, chosen(params)); dict = await json(`./locales/${lang = lang === 'ru' ? 'ru' : 'en'}.json`);
  const visitors = loadPeople('../people/', { small: touch }).catch(e => { console.warn('visitors not loaded', e); }); // the room works without them
  await loadMaterials().catch(e => { console.warn('marble textures not loaded, grey box only', e); mode = mode === 'sources' ? mode : 'grey'; });
  { const V = D.values, z0 = V.hallWallZ.v - .1, z1 = V.facadeInnerZ.v + .1; skirt.scale.set(V.length.v + .2, 6, z1 - z0); skirt.position.set(0, -2.99, (z0 + z1) / 2); }
  if (finish === 'new') await setFinish('new'); build(); await createNav();
  const who = await visitors; if (who) { reseat(who.people, accepted, pylons, E.values.foyerZ.v); crowds = [createCrowd(who, { zones: ['foyer'], origin: [0, MASSING.current.floor, E.values.foyerZ.v], cast: true })]; scene.add(crowds[0].group); }
  const at = arrival('interior', params), as = params.get('nav'); if (as) nav.begin(as); if (at) { nav.begin(at.mode); view = ''; nav.teleport(at); size(); } else go(view); if (at || as) dropAddress();
  await buildShaders(); paint(); label(); if (params.has('clean')) document.body.classList.add('clean'); requestAnimationFrame(loop); requestAnimationFrame(() => requestAnimationFrame(uncover)); window.__nav = nav;
  window.__foyer = { ready: true, get boxes() { return boxes; }, get solids() { return boxes; }, get state() { return { mode, light, end, front, hallLight, finish, yaw: pos.yaw, pitch: pos.pitch, people }; }, get crowds() { return crowds; }, pos, walk, go, bench: { renderer, render } };
} catch (e) { $('#label').textContent = String(e); window.__foyer.error = String(e); throw e; }
