// The 3D view. It is loaded only when somebody asks for it and draws a frame only when something changes.
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import * as THREE from './vendor/three/three.module.js';
import { t } from './i18n.js';
import { isShown, isTower, namedHouses, statusOf } from './status.js';

// Wall and roof colours for each status, the same meaning as on the plan.
const PAINT = {
  built: ['#dfe4e8', '#8d5a4c'], standing: ['#dfe4e8', '#8d5a4c'], unknown: ['#c3cad0', '#a3adb5'], quiet: ['#dde2e6', '#b4bdc5'],
  planned: ['#a9dcd2', '#0a7d6b'], going: ['#f3d9a8', '#c77700'], chosen: ['#f7b9a5', '#d4451f'],
};

async function download(url, size, onProgress) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`HTTP ${answer.status} for ${url}`);
  const parts = [], reader = answer.body.getReader();
  let done = 0;
  for (let step = await reader.read(); !step.done; step = await reader.read()) { parts.push(step.value); done += step.value.length; onProgress(Math.min(100, Math.round((done / size) * 100))); }
  return new Blob(parts).arrayBuffer();
}

export async function createModel(box, area, { onSelect, onProgress }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor('#d9e0e5');
  const { scene: model } = await new GLTFLoader().parseAsync(await download(`data/${area.files.area_glb.file}`, area.files.area_glb.bytes, onProgress), '');

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 5, 2200);
  scene.fog = new THREE.Fog('#d9e0e5', 700, 1500);
  scene.add(model, new THREE.HemisphereLight('#f4f8fb', '#a99f8f', 1.9));
  const sun = new THREE.DirectionalLight('#fff3df', 2.6);
  sun.position.set(-190, 230, 150);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -230, right: 200, top: 200, bottom: -200, near: 20, far: 620 });
  // Sunlit walls stand almost along the light: without this much offset they would shade themselves in stripes.
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = 1.4;
  scene.add(sun);

  const paint = Object.fromEntries(Object.entries(PAINT).map(([name, pair]) => [name, pair.map((color) => new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide }))]));
  // Roof lines are clear, wall lines faint: the scan cuts some fronts into many narrow strips.
  const inkLines = [0.2, 0.45].map((opacity) => new THREE.LineBasicMaterial({ color: '#2a3642', transparent: true, opacity }));
  const bare = new THREE.MeshLambertMaterial({ color: '#cdd4d9' }), sheet = new THREE.MeshLambertMaterial({ color: '#ffffff' });

  const known = new Map(area.structures.map((s) => [s.structure_id, s])), houses = new Map();
  let square = null;
  for (const node of [...model.children]) {
    const meshes = [];
    node.traverse((part) => { if (part.isMesh) meshes.push(part); });
    const id = node.userData.structure_id;
    if (!id) {
      for (const mesh of meshes) { mesh.receiveShadow = true; if (mesh.material.name === 'ground-square') square = mesh; mesh.material = bare; }
      continue;
    }
    if (!known.has(id)) throw new Error(`The 3D file has an unknown house ${id}`);
    for (const mesh of meshes) {
      mesh.userData = { id, part: mesh.material.name === 'roof' ? 1 : 0 };
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, mesh.userData.part ? 26 : 50), inkLines[mesh.userData.part]));
    }
    houses.set(id, { node, meshes });
  }

  box.append(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  const names = document.createElement('div');
  names.className = 'model-names';
  names.setAttribute('aria-hidden', 'true');
  box.append(names);
  const signs = namedHouses(area).filter((s) => houses.has(s.structure_id)).map((s) => {
    const text = names.appendChild(document.createElement('span'));
    return { house: s, text, wide: 0, at: new THREE.Vector3(s.centre[0], s.lod2.base_m + s.lod2.height_m + 4, -s.centre[1]) };
  });

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { maxPolarAngle: 1.5, minDistance: 60, maxDistance: 900, screenSpacePanning: false });
  const target = new THREE.Vector3(0, 12, 4), spot = new THREE.Vector3();

  let waiting = false, touched = false;
  function draw() {
    waiting = false;
    if (!box.clientWidth) return;
    renderer.render(scene, camera);
    // Important names first. A later one may neither cover them nor the roof of a tower: it moves a line down or a little
    // aside, to the nearest free place inside the view, and is left out if there is none.
    const taken = [], perMetre = box.clientHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (const sign of signs) {
      const { house, text } = sign, metre = perMetre / camera.position.distanceTo(sign.at);
      spot.copy(sign.at).project(camera);
      sign.wide ||= text.offsetWidth;
      const half = sign.wide / 2 + 3, x = ((spot.x + 1) / 2) * box.clientWidth, y = ((1 - spot.y) / 2) * box.clientHeight;
      const far = ([p, q]) => Math.abs(p - x) + Math.abs(q - y);
      const free = ([p, q]) => Math.abs(p - x) <= half && q >= y - 6 && q <= y + 26 && p >= half && p <= box.clientWidth - half && q >= 24 && !taken.some((b) => p - half < b.right - 0.1 && p + half > b.left + 0.1 && q - 24 < b.bottom - 0.1 && q > b.top + 0.1);
      const across = [x, half, box.clientWidth - half, ...taken.flatMap((b) => [b.left - half, b.right + half])], down = [y, ...taken.map((b) => b.bottom + 24)];
      const place = across.flatMap((p) => down.map((q) => [p, q])).filter(free).sort((a, b) => far(a) - far(b))[0];
      text.hidden = !houses.get(house.structure_id).node.visible || spot.z > 1 || !place;
      if (text.hidden) continue;
      const [p, q] = place, slim = Math.sqrt(house.area_m2) * 0.6 * metre;
      taken.push({ left: p - half, right: p + half, top: q - 24, bottom: q });
      if (isTower(house)) taken.push({ left: x - slim, right: x + slim, top: q, bottom: q + 18 * metre });
      text.style.transform = `translate(-50%, -100%) translate(${p.toFixed(1)}px, ${q.toFixed(1)}px)`;
    }
  }
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  controls.addEventListener('change', ask);
  controls.addEventListener('start', () => { touched = true; });

  function resize() {
    const { clientWidth: w, clientHeight: h } = box;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (touched) ask(); else fit();
  }
  function fit() {
    touched = false;
    // The nearer of the two view angles decides how far the camera stands, so a phone sees the whole square too.
    const up = THREE.MathUtils.degToRad(camera.fov / 2), side = Math.atan(Math.tan(up) * camera.aspect);
    camera.position.copy(target).addScaledVector(new THREE.Vector3(0.56, 0.66, 0.72).normalize(), 134 / Math.tan(Math.min(up, side)));
    controls.target.copy(target);
    controls.update();
    ask();
  }
  function zoom(factor) {
    touched = true;
    const way = camera.position.clone().sub(controls.target);
    camera.position.copy(controls.target).add(way.setLength(THREE.MathUtils.clamp(way.length() * factor, controls.minDistance, controls.maxDistance)));
    controls.update();
    ask();
  }
  function turn(degrees) {
    touched = true;
    camera.position.sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(degrees)).add(controls.target);
    controls.update();
    ask();
  }

  let press = null;
  const ray = new THREE.Raycaster(), canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (event) => { press = event.isPrimary ? [event.clientX, event.clientY] : null; });
  canvas.addEventListener('pointerup', (event) => {
    if (!press || Math.hypot(event.clientX - press[0], event.clientY - press[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - r.left) / r.width) * 2 - 1, 1 - ((event.clientY - r.top) / r.height) * 2), camera);
    const visible = [...houses.values()].filter((h) => h.node.visible).flatMap((h) => h.meshes);
    onSelect(ray.intersectObjects(visible, false)[0]?.object.userData.id ?? null);
  });

  resize();
  new ResizeObserver(resize).observe(box);
  return {
    fit, zoom, turn,
    update(state) {
      let shown = 0;
      for (const [id, { node, meshes }] of houses) {
        const status = statusOf(known.get(id), state, area);
        node.visible = isShown(status);
        if (node.visible) shown += 1;
        for (const mesh of meshes) mesh.material = paint[id === state.house ? 'chosen' : status]?.[mesh.userData.part] ?? mesh.material;
      }
      if (state.paper && !sheet.map) {
        sheet.map = new THREE.TextureLoader().load(`data/${area.plan.file}`, ask);
        sheet.map.colorSpace = THREE.SRGBColorSpace;
        sheet.map.flipY = false;
        sheet.map.anisotropy = 8;
      }
      square.material = state.paper ? sheet : bare;
      renderer.shadowMap.needsUpdate = true;
      ask();
      return shown;
    },
    speak(label) {
      canvas.setAttribute('aria-label', label);
      for (const sign of signs) { sign.text.hidden = false; sign.text.textContent = t(`place.${sign.house.place}`); sign.wide = sign.text.offsetWidth; }
      ask();
    },
  };
}
