// The movement on the screen, the same on both pages: mode buttons, speed, messages, the label under the middle of the picture, touch controls and the pause menu.
import { PLACES, gallery } from './places.js';
const make = (tag, o = {}, ...kids) => { const e = document.createElement(tag), { data, ...rest } = o; Object.assign(e, rest); Object.assign(e.dataset, data); e.append(...kids); return e; };
const DOORS = { closedDoor: 'door', passage: 'sideDoor' }, SOLID = { edge: 'edge', narrow: 'wall', river: 'river', border: 'border', shell: 'border' }, QUIET = new Set(['floor', 'bank', 'person']);
const saved = k => { try { return localStorage.getItem(k); } catch { return null; } }, save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };

// modes: names in the order of the keys 1 2 3. go(id): jump to a place. back(): open the full panel, only on touch screens. label: show the label of this module
export async function createHud({ modes, go, language, start, panel = null }) {
  let dict = {}, nav = null, lang = 'en', hide = 0, said = '', labelKey = ''; const t = k => dict[k] ?? k, texts = [];
  const text = (e, key) => { texts.push([e, key]); return e; }, button = (key, o, click) => { const b = text(make('button', { type: 'button', ...o }), key); b.onclick = () => { click(); b.blur(); }; return b; };
  const mode = Object.fromEntries(modes.map(m => [m, button(m, { data: { nav: m } }, () => nav.setMode(m))])), slower = make('button', { type: 'button', textContent: '−' }), faster = make('button', { type: 'button', textContent: '+' }), value = make('output', { id: 'navSpeed' });
  slower.onclick = () => { nav.changeSpeed(-1); slower.blur(); }; faster.onclick = () => { nav.changeSpeed(1); faster.blur(); };
  const speed = make('div', { className: 'nav-line' }, text(make('span'), 'speed'), slower, value, faster), walls = button('walls.solid', { id: 'navWalls' }, () => nav.setGhost(!nav.ghost)), menu = button('menu', { id: 'navMenu', title: 'Esc' }, () => nav.pause(true)), where = make('div', { className: 'nav-where' });
  const label = make('div', { className: 'nav-label', hidden: true }, make('b'), make('span')), group = make('div', { className: 'nav-modes', role: 'group' }, ...Object.values(mode)), say = make('div', { className: 'nav-say', hidden: true }); say.setAttribute('role', 'status');
  const knob = make('div', { id: 'knob' }), stick = make('div', { id: 'stick' }, knob); stick.setAttribute('role', 'application');
  const arrow = (u, sign) => { const b = make('button', { type: 'button', textContent: sign, data: { lift: u } }), off = () => nav.setLift(0); b.style.touchAction = 'none'; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); nav.setLift(u); e.preventDefault(); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off; b.oncontextmenu = e => e.preventDefault(); return b; }, up = arrow(1, '▲'), down = arrow(-1, '▼');
  const jump = id => button('place.' + id, { data: { place: id } }, () => { nav.pause(false); go(id); }), row = (key, ids) => make('div', { className: 'nav-row' }, text(make('span'), key), make('div', {}, ...ids.map(jump)));
  const line = (cls, key, does) => [text(make('dt', { className: cls }), key), text(make('dd', { className: cls }), does)], two = modes.length < 3 ? 'Two' : '';
  const flip = make('input', { type: 'checkbox', id: 'navFlip', checked: saved('palace.flip') === '1' }); flip.onchange = () => { nav.setFlip(flip.checked); save('palace.flip', flip.checked ? '1' : '0'); };
  const close = button('continue', { className: 'nav-main', id: 'navContinue' }, () => nav.pause(false)), tongue = make('button', { type: 'button', onclick: () => language() }), home = text(make('a', { id: 'navStart' }), 'start'), drawings = text(make('a', { id: 'navDrawings' }), 'drawings'), title = text(make('h2', { id: 'navTitle' }), 'pause');
  const missing = make('p', { className: 'nav-missing' }, text(make('span'), 'missing'), ': ', ...PLACES.missing.flatMap((id, i) => [i ? ', ' : '', text(PLACES.drawn[id] ? make('a', { data: { drawn: PLACES.drawn[id] } }) : make('i'), 'place.' + id)]));
  const card = make('div', { className: 'nav-card' }, make('header', {}, title, tongue), close, text(make('h3'), 'goTo'), row('outside', PLACES.outside.map(q => q.id)), row('inside', PLACES.inside.map(q => q.id)), missing, text(make('h3'), 'controls'),
    make('dl', {}, ...line('by-mouse', 'key.move', 'do.move'), ...line('by-touch', 'touch.move', 'do.move'), ...line('by-mouse', 'key.look', 'do.look'), ...line('by-touch', 'touch.look', 'do.look'), ...line('by-mouse', 'key.lift', 'do.lift'), ...line('by-touch', 'touch.lift', 'do.lift'), ...line('by-mouse', 'key.speed', 'do.speed'), ...line('by-mouse', 'key.modes' + two, 'do.modes' + two), ...line('by-mouse', 'key.walls', 'do.walls'), ...line('by-mouse', 'key.menu', 'do.menu')),
    make('label', {}, flip, text(make('span'), 'flip')), make('footer', {}, ...(panel ? [button('panel', { className: 'by-touch' }, () => { nav.pause(false); panel(); })] : []), home, drawings), text(make('p', { className: 'nav-years' }), 'years'));
  const pause = make('div', { className: 'nav-pause', hidden: true }, card); pause.setAttribute('role', 'dialog'); pause.setAttribute('aria-modal', 'true'); pause.setAttribute('aria-labelledby', 'navTitle');
  const root = make('div', { className: 'nav' }, make('div', { className: 'nav-dot' }), say, make('div', { className: 'nav-box' }, label, where, group, speed, walls, menu), stick, make('div', { className: 'nav-lift' }, up, down), pause); document.body.append(root);

  const wallText = () => t((nav.ghost ? 'walls.open' : 'walls.solid') + (document.body.classList.contains('touch') ? 'Short' : '')), hud = {
    root, stick, knob, t: k => t(k),
    async setLang(l) { lang = l; dict = await fetch(`../nav/locales/${l}.json`).then(r => r.json()); for (const [e, k] of texts) e.textContent = t(k); tongue.textContent = l === 'ru' ? 'EN' : 'RU'; tongue.lang = l === 'ru' ? 'en' : 'ru'; home.href = start(l); drawings.href = gallery(l); for (const a of missing.querySelectorAll('a')) a.href = gallery(l, a.dataset.drawn); for (const [e, k] of [[group, 'modes'], [slower, 'slower'], [faster, 'faster'], [up, 'up'], [down, 'down'], [stick, 'stick']]) e.setAttribute('aria-label', t(k)); labelKey = ''; hud.refresh(); },
    attach(n) { nav = n; nav.setFlip(flip.checked); hud.refresh(); },
    refresh() {
      if (!nav) return; for (const [m, b] of Object.entries(mode)) { b.classList.toggle('on', m === nav.mode); b.setAttribute('aria-pressed', m === nav.mode); } root.dataset.now = nav.mode;
      const v = nav.speed; speed.hidden = v === null; value.textContent = v === null ? '' : `${v.toLocaleString(lang)} ${t('speed.unit')}`; walls.hidden = nav.mode !== 'fly'; walls.textContent = wallText(); walls.classList.toggle('on', nav.ghost); walls.setAttribute('aria-pressed', nav.ghost);
    },
    say(key, time = 3200) { said = key; say.textContent = t('say.' + key); say.hidden = false; clearTimeout(hide); hide = setTimeout(() => { say.hidden = true; said = ''; }, time); },
    where(metres) { const s = nav.mode === 'walk' ? '' : `${t('height')}: ${Math.round(metres).toLocaleString(lang)} ${t('metres')}`; if (where.textContent !== s) where.textContent = s; },
    label(key, title, note) { if (key === labelKey) return; labelKey = key; label.hidden = !title; label.children[0].textContent = title || ''; label.children[1].textContent = note || ''; },
    // callbacks for the navigator
    on: {
      mode() { hud.refresh(); }, speed() { hud.refresh(); }, walls() { hud.refresh(); }, message(k) { hud.say(k); },
      hit(h, m) { const id = (h.id || '').replace('front.', ''); if (QUIET.has(id)) return; const key = id === 'closedDoor' && Math.abs(h.box?.[0] ?? 0) > 36 ? 'sideDoor' : DOORS[id] || SOLID[id]; if (m === 'walk') { if (key && key !== 'wall') hud.say(key, 1800); return; } root.classList.add('at-wall'); hud.say(key && key !== 'wall' && key !== 'edge' ? key : document.body.classList.contains('touch') ? 'wallTouch' : 'wall', 1400); },
      free() { root.classList.remove('at-wall'); if (said === 'wall' || said === 'wallTouch') { say.hidden = true; said = ''; } },
      pause(flag) { pause.hidden = !flag; document.body.classList.toggle('paused', flag); if (flag) close.focus({ preventScroll: true }); else document.activeElement?.blur?.(); },
      touch(type) { if (type === 'touch' && !document.body.classList.contains('touch')) { document.body.classList.add('touch'); hud.refresh(); } },
    },
  };
  pause.addEventListener('pointerdown', e => { if (e.target === pause) nav.pause(false); }); pause.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...pause.querySelectorAll('button,a[href],input')].filter(q => q.offsetParent), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length]?.focus(); });
  document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches); return hud;
}

// The last frame of a page goes to the next one, see arrival.js. Call picture() right after a render, uncover() when the new model is on the screen.
export function picture(canvas, max = 1600) { const k = Math.min(1, max / canvas.width), c = make('canvas', { width: Math.round(canvas.width * k), height: Math.round(canvas.height * k) }); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85); }
export function uncover() { const box = document.querySelector('#arrival'); if (box) { box.classList.add('gone'); setTimeout(() => box.remove(), 900); } }
