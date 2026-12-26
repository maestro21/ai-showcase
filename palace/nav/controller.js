// Free movement for both pages: Walk (gravity, stairs, walls), Fly (three directions, walls can be switched off) and Orbit, if the page offers it.
// Mouse: drag to look, wheel for speed. Keys: WASD or arrows, Q / E down and up, Shift faster, 1 2 3 or F for the mode, X for walls, Esc for the menu.
// Touch: one finger on the picture looks around, another one drives the stick. All positions are positions of the eye, in metres.
import { STEP, BODY, walkStep, flyStep } from './world.js';
export const EYE = 1.7;
const KEYS = { KeyW: ['f', 1], ArrowUp: ['f', 1], KeyS: ['f', -1], ArrowDown: ['f', -1], KeyD: ['r', 1], ArrowRight: ['r', 1], KeyA: ['r', -1], ArrowLeft: ['r', -1], KeyE: ['u', 1], KeyQ: ['u', -1] };
const MODE_KEYS = { Digit1: 'walk', Digit2: 'fly', Digit3: 'orbit' }, SMOOTH = { walk: .08, fly: .16 }, FAST = { walk: 2.7, fly: 3 }, TOP = { walk: 1.35, fly: 1.5 };
const typing = e => e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox';

// modes: in the order of the keys. speeds: { mode: { steps: [m/s], start: index } }. fov: { mode: degrees }, or null when the page owns the lens.
// orbit: { enter(pose, target), leave(), pose(), enable(flag) }. on: callbacks, see the calls below.
export function createNavigator({ canvas, stick, knob, world, modes = ['walk', 'fly'], start = modes[0], speeds, fov = null, orbit = null, on = {} }) {
  const p = { x: 0, y: EYE, z: 0, yaw: 0, pitch: 0 }, v = { x: 0, y: 0, z: 0 }, keys = new Set(), pad = { x: 0, y: 0 }, level = Object.fromEntries(Object.entries(speeds).map(([k, s]) => [k, s.start]));
  // wanted: the mode the visitor chose. mode: the one in use, it differs only while a walking visitor looks from a place in the air
  let mode = start, wanted = start, paused = false, ghost = false, flip = 1, lift = 0, landing = null, grounded = false, zoom = fov?.[start] ?? null, up = 0, look = null, finger = null, stuck = 0, wheel = 0, fast = false;
  const stop = () => { v.x = v.y = v.z = 0; lift = 0; stuck = 0; }, change = (m, quiet) => { mode = m; on.mode?.(m, quiet); on.speed?.(nav.speed); };
  const nav = {
    modes, body: p, get mode() { return mode; }, get wanted() { return wanted; }, get paused() { return paused; }, get ghost() { return ghost; }, get flipped() { return flip < 0; }, get grounded() { return grounded; }, get landing() { return !!landing; }, get world() { return world; }, set world(w) { world = w; },
    // the space the visitor fills now: on foot from the shoes up, in the air half a metre above and below the eye
    get hull() { const fly = mode === 'fly'; return { x: p.x, z: p.z, y0: fly ? p.y - .5 : p.y - EYE, y1: fly ? p.y + .5 : p.y - EYE + BODY }; },
    get pose() { return { ...(mode === 'orbit' ? orbit.pose() : p), mode, wanted }; }, get speed() { return speeds[mode] ? speeds[mode].steps[level[mode]] : null; }, key: code => keys.has(code),
    // the visitor picks a mode; the place stays, except that walking starts on the floor below
    setMode(m) {
      if (!modes.includes(m)) return false; const at = mode === 'orbit' ? orbit.pose() : p; if (m === mode) { wanted = m; return true; }
      if (m === 'walk') { const to = world.landing(at.x, at.z, at.y - EYE + STEP); if (!to) { on.message?.('noPlace'); return false; } landing = to; } else landing = null;
      p.y += lift; if (mode === 'orbit') { Object.assign(p, at); orbit.leave(); } stop(); if (m === 'fly' && !ghost) Object.assign(p, world.clear(p.x, p.y, p.z)); if (m === 'orbit') orbit.enter(p);
      wanted = m; change(m); on.free?.(); on.move?.(p); return true;
    },
    // Moves the visitor and leaves the mode as it was. q: eye position with yaw and pitch, or with a target to look at.
    // air: nobody can stand there, so a walking visitor flies until the next place on the ground.
    teleport(q, { fov: f = null, air = false } = {}) {
      landing = null; stop(); on.free?.(); p.x = q.x; p.y = q.y; p.z = q.z;
      if (q.target) { const [dx, dy, dz] = [q.target[0] - q.x, q.target[1] - q.y, q.target[2] - q.z]; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); } else { p.yaw = q.yaw ?? p.yaw; p.pitch = q.pitch ?? p.pitch; }
      const to = wanted === 'walk' && !air ? world.landing(p.x, p.z, p.y - EYE + 1) : null, m = wanted === 'walk' && !to ? 'fly' : wanted; if (m !== mode) change(m, true); if (wanted === 'walk' && air) on.message?.('toFly');
      if (to) { Object.assign(p, { x: to.x, y: to.y + EYE, z: to.z }); grounded = true; } if (mode === 'orbit') orbit.enter(p, q.target); zoom = f ?? fov?.[mode] ?? zoom; on.move?.(p);
    },
    // for a start on this page: the mode comes with the place
    begin(m) { if (modes.includes(m) && m !== mode) { wanted = m; change(m, true); } },
    look(dx, dy, type) { if (!dx && !dy) return; const k = (type === 'touch' ? .005 : .003) * (zoom ? Math.min(1, zoom / 55) : 1), top = TOP[mode] ?? 1.5; p.yaw -= dx * k; p.pitch = Math.max(-top, Math.min(top, p.pitch + dy * k * flip)); on.act?.(); },
    changeSpeed(d) { if (!speeds[mode]) return; level[mode] = Math.max(0, Math.min(speeds[mode].steps.length - 1, level[mode] + d)); on.speed?.(nav.speed); },
    setGhost(flag) { ghost = flag; if (!ghost && mode === 'fly') Object.assign(p, world.clear(p.x, p.y, p.z)); on.walls?.(ghost); }, setFlip(flag) { flip = flag ? -1 : 1; }, setLift(u) { up = u; },
    release() { keys.clear(); fast = false; look = finger = null; up = pad.x = pad.y = 0; if (knob) knob.style.transform = ''; canvas.classList.remove('dragging'); },
    pause(flag = !paused) { if (flag === paused) return; paused = flag; nav.release(); stop(); if (mode === 'orbit') orbit.enable(!paused); on.pause?.(paused); },
    update(dt) {
      if (paused || mode === 'orbit' || !dt) return; const fly = mode === 'fly'; let f = pad.y, r = pad.x, u = up; for (const k of keys) if (KEYS[k]) { const [a, s] = KEYS[k]; if (a === 'f') f += s; else if (a === 'r') r += s; else u += s; }
      const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; } u = fly ? Math.max(-1, Math.min(1, u)) : 0; const pushing = !!(f || r || u);
      if (pushing) { on.act?.(); if (fov) zoom += (fov[mode] - zoom) * (1 - Math.exp(-dt * 4)); } if (landing) return fall(dt);
      // forward goes where the visitor looks, in the air also up and down
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw), cp = fly ? Math.cos(p.pitch) : 1, speed = nav.speed * (fast ? FAST[mode] : 1), k = 1 - Math.exp(-dt / SMOOTH[mode]), want = { x: (r * c - f * s * cp) * speed, y: fly ? (f * Math.sin(p.pitch) + u) * speed : 0, z: (-r * s - f * c * cp) * speed };
      for (const a of ['x', 'y', 'z']) { v[a] += (want[a] - v[a]) * k; if (!want[a] && Math.abs(v[a]) < .01) v[a] = 0; }
      const d = Math.hypot(v.x, v.y, v.z) * dt, n = Math.max(1, Math.ceil(d / (fly ? .5 : .15))), from = { ...p }; let hit = null; if (d) for (let i = 0; i < n; i++) {
        const was = { x: p.x, y: p.y, z: p.z }, q = fly ? flyStep(world, p, v.x * dt / n, v.y * dt / n, v.z * dt / n, { ghost }) : walkStep(world, { x: p.x, y: p.y - EYE, z: p.z }, v.x * dt / n, v.z * dt / n); hit ??= q.hit;
        if (!fly) { q.y += EYE; lift = Math.max(-1, Math.min(1, lift + p.y - q.y)); } p.x = q.x; p.y = q.y; p.z = q.z; if (on.step?.(p, was)) return;
      }
      if (!fly) { const g = world.support(p.x, p.z, p.y - EYE); grounded = g.y !== null && Math.abs(p.y - EYE - g.y) < .02; if (!grounded) landing = world.landing(p.x, p.z, p.y - EYE + STEP); lift *= Math.exp(-dt * 11); if (Math.abs(lift) < 5e-4) lift = 0; } else grounded = false;
      // tells what is in the way only when the visitor keeps pushing and hardly moves
      const went = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z); stuck = pushing && hit && d > 1e-4 && went < d * .5 ? stuck + dt : 0; if (stuck > .15) { on.hit?.(hit, mode); stuck = .05; } else if (pushing && !hit) on.free?.(); if (went) on.move?.(p);
    },
    apply(camera) { if (mode === 'orbit') return; camera.position.set(p.x, p.y + lift, p.z); camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); if (zoom && Math.abs(camera.fov - zoom) > .01) { camera.fov = zoom; camera.updateProjectionMatrix(); } },
    get eye() { return { x: p.x, y: p.y + lift, z: p.z }; },
  };
  // from the air to the floor: fast at first, soft at the end
  function fall(dt) {
    const k = 1 - Math.exp(-dt * 4), floor = landing.y + EYE, down = p.y - floor; p.x += (landing.x - p.x) * k; p.z += (landing.z - p.z) * k; p.y = Math.max(floor, p.y - Math.max(4, 2.4 * down) * dt); grounded = false;
    if (p.y <= floor && Math.hypot(landing.x - p.x, landing.z - p.z) < .05) { p.x = landing.x; p.z = landing.z; p.y = floor; landing = null; grounded = true; } on.move?.(p);
  }

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { on.touch?.(e.pointerType); if (paused || mode === 'orbit' || look || e.button === 1) return; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', e => { if (look?.id !== e.pointerId) return; nav.look(e.clientX - look.x, e.clientY - look.y, e.pointerType); look.x = e.clientX; look.y = e.clientY; });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => { if (look?.id === e.pointerId) { look = null; canvas.classList.remove('dragging'); } });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { if (mode === 'orbit' || paused) return; e.preventDefault(); const d = e.deltaY * (e.deltaMode ? 33 : 1); if (d * wheel < 0) wheel = 0; wheel += d; if (Math.abs(wheel) >= 60) { nav.changeSpeed(wheel < 0 ? 1 : -1); wheel = 0; } }, { passive: false });
  if (stick) {
    stick.style.touchAction = 'none'; const set = e => { const b = stick.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left) / R - 1, y = (e.clientY - b.top) / R - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; const dead = l < .15; pad.x = dead ? 0 : x; pad.y = dead ? 0 : -y; };
    stick.addEventListener('pointerdown', e => { if (finger !== null || paused) return; finger = e.pointerId; stick.setPointerCapture(finger); set(e); e.preventDefault(); }); stick.addEventListener('pointermove', e => { if (e.pointerId === finger) set(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, e => { if (e.pointerId !== finger) return; finger = null; pad.x = pad.y = 0; knob.style.transform = ''; });
  }
  // Shift is read from every key event: it stays held on the next page and never gets stuck
  const shift = e => { fast = e.shiftKey; };
  addEventListener('keydown', e => {
    shift(e); if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape') { if (!e.repeat) nav.pause(); return; } if (paused) return;
    if (KEYS[e.code]) { keys.add(e.code); e.preventDefault(); if (mode === 'orbit') on.act?.(); else if (mode === 'walk' && KEYS[e.code][0] === 'u' && !e.repeat) on.message?.('onlyFly'); return; }
    if (e.repeat) return; if (MODE_KEYS[e.code]) nav.setMode(MODE_KEYS[e.code]); if (e.code === 'KeyF') nav.setMode(mode === 'fly' ? 'walk' : 'fly'); if (e.code === 'KeyX' && mode === 'fly') nav.setGhost(!ghost);
  });
  addEventListener('keyup', e => { shift(e); keys.delete(e.code); }); addEventListener('blur', () => nav.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) nav.release(); });
  return nav;
}
