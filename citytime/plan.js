// The plan: outlines from the land register in metres, north up, with the 1864 sheet under them.
import { t } from './i18n.js';
import { isThin, isTower, namedHouses, statusOf } from './status.js';

const NS = 'http://www.w3.org/2000/svg';
const make = (name, attributes, parent) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
};
const pathOf = (rings) => rings.map((ring) => `M${ring.map(([x, y]) => `${x},${(-y).toFixed(2)}`).join('L')}Z`).join('');
const limit = (value, low, high) => Math.min(high, Math.max(low, value));

export function createPlan(svg, area, { onSelect, onView }) {
  const half = area.size_m / 2, square = { x: -half, y: -half, width: area.size_m, height: area.size_m };
  const defs = make('defs', {}, svg);
  for (const id of ['hatch', 'hatch-paper']) {
    const hatch = make('pattern', { id, patternUnits: 'userSpaceOnUse', width: 2.6, height: 2.6, patternTransform: 'rotate(45)' }, defs);
    make('rect', { width: 2.6, height: 2.6, class: 'hatch-back' }, hatch);
    make('rect', { width: 0.9, height: 2.6, class: 'hatch-line' }, hatch);
  }

  const paper = make('image', { ...square, class: 'sheet', preserveAspectRatio: 'none' }, svg);
  make('rect', { ...square, class: 'frame' }, svg);
  const wedge = make('g', { class: 'wedge' }, svg), houses = make('g', {}, svg), texts = make('g', { class: 'texts' }, svg);

  // Big houses first, so a small one standing inside a yard stays on top and can be picked.
  const bySize = [...area.structures].sort((a, b) => b.area_m2 - a.area_m2);
  const paths = new Map(bySize.map((s) => [s.structure_id, make('path', { d: pathOf(s.outline), 'data-id': s.structure_id, 'fill-rule': 'evenodd' }, houses)]));

  const [spot] = area.viewpoints, tower = area.structures.find((s) => s.structure_id === spot.towards).centre;
  const angle = Math.atan2(-(tower[1] - spot.near[1]), tower[0] - spot.near[0]);
  const ray = (turn, long) => `${(spot.near[0] + long * Math.cos(angle + turn)).toFixed(1)},${(-spot.near[1] + long * Math.sin(angle + turn)).toFixed(1)}`;
  make('path', { d: `M${spot.near[0]},${-spot.near[1]}L${ray(-0.3, 62)}L${ray(0.3, 62)}Z`, class: 'wedge-area' }, wedge);
  make('circle', { cx: spot.near[0], cy: -spot.near[1], r: 3.2, class: 'wedge-dot' }, wedge);

  // All words on the plan, the important ones first: a later word that would touch an earlier one is left out.
  const label = (kind, at, text, more = {}) => ({ kind, at: [at[0], -at[1]], text, turn: 0, width: 0, node: make('text', { class: kind }, texts), ...more });
  const reach = (s) => { const xs = s.outline[0].map((p) => p[0]), ys = s.outline[0].map((p) => p[1]); return { wide: Math.max(...xs) - Math.min(...xs), top: -Math.max(...ys) }; };
  const nameOf = (s) => label('name', s.centre, () => t(`place.${s.place}`), { size: 14, house: s, tower: isTower(s), ...reach(s) }), named = namedHouses(area);
  const words = [
    label('view-name', [spot.near[0], spot.near[1] - 1], () => t('legend.view'), { size: 13, below: true }),
    ...named.filter((s) => !isThin(s)).map(nameOf),
    ...area.street_labels.map((l) => label('street', l.at, () => t(`street.${l.street}`), { size: 12, turn: l.turn })),
    ...named.filter(isThin).map(nameOf),
    ...bySize.filter((s) => !s.underground && !s.place).map((s) => label('number', s.centre, () => s.address.house, { size: 11, house: s })),
  ];
  const isLater = new Map();
  let atPostcard = false;

  const view = { x: 0, y: 0, scale: 0.5 };
  // Once somebody moved the plan, a change of the window (a card opens on a phone) must not throw their place away.
  let touched = false;

  // The length of a word in pixels, asked once for each language. A name can break at the space nearest to its middle.
  function measure(l) {
    const text = l.text(), length = (from, count) => l.node.getSubStringLength(from, count) / view.scale;
    l.node.classList.remove('off');
    l.node.textContent = text;
    l.rows = 1;
    l.width = l.node.getComputedTextLength() / view.scale;
    if (l.kind !== 'name') return;
    [l.cut] = [...text.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2));
    l.halves = l.cut ? [length(0, l.cut), length(l.cut + 1, text.length - l.cut - 1)] : [l.width];
  }
  function write(l, rows) {
    if (l.rows === rows) return;
    l.rows = rows;
    const text = l.text();
    if (rows === 1) l.node.textContent = text;
    else l.node.replaceChildren(...[text.slice(0, l.cut), text.slice(l.cut + 1)].map((part, i) => { const line = make('tspan', { x: 0, dy: i ? '1.15em' : '-0.575em' }); line.textContent = part; return line; }));
  }
  function arrange() {
    const { clientWidth: w, clientHeight: h } = svg, k = view.scale, onScreen = ([x, y]) => [(x - view.x) / k + w / 2, (y - view.y) / k + h / 2];
    // The towers are taken from the start: no word may cover them.
    const taken = named.filter(isTower).map((s) => [...onScreen([s.centre[0], -s.centre[1]]), Math.sqrt(s.area_m2) / 2 / k, s]);
    for (const l of words) {
      if (!l.width) measure(l);
      // A name stands on its house, in two lines if one is too long. A tower is too slim for that: its name is above it.
      const room = l.wide / k, above = l.tower && l.width > room, rows = l.kind !== 'name' || above || l.width <= room ? [l.width] : l.halves, longest = Math.max(...rows);
      const a = (l.turn * Math.PI) / 180, r = l.size * 0.6, y = l.below ? l.at[1] + 16 * k : above ? l.top - 11 * k : l.at[1];
      const spotsAt = (x) => rows.flatMap((width, i) => {
        const [px, py] = onScreen([x, y]), steps = Math.max(1, Math.round(width / l.size)), down = (i - (rows.length - 1) / 2) * 1.15 * l.size;
        return Array.from({ length: steps + 1 }, (_, j) => (j / steps - 0.5) * (width - r)).map((d) => [px + d * Math.cos(a) - down * Math.sin(a), py + d * Math.sin(a) + down * Math.cos(a)]);
      });
      const fits = (spots) => spots.every(([x, z]) => x > r && z > r && x < w - r && z < h - r && taken.every(([p, q, s, owner]) => (owner && owner === l.house) || Math.abs(p - x) > s + r || Math.abs(q - z) > s + r));
      const wanted = l.kind === 'view-name' ? atPostcard : !l.house || (!isLater.get(l.house.structure_id) && (l.kind === 'name' ? above || longest <= 1.9 * room : Math.sqrt(l.house.area_m2) / k > 24));
      // A name on its house may step a little aside to make room for its neighbour.
      const x = wanted ? (l.kind === 'name' && !above ? [0, -0.12, 0.12, -0.24, 0.24] : [0]).map((part) => l.at[0] + part * longest * k).find((at) => fits(spotsAt(at))) : undefined;
      l.node.classList.toggle('off', x === undefined);
      if (x === undefined) continue;
      write(l, rows.length);
      l.node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${l.turn})`);
      taken.push(...spotsAt(x).map((spot) => [...spot, r]));
    }
  }
  function show() {
    const { clientWidth: w, clientHeight: h } = svg;
    if (!w || !h) return;
    view.x = limit(view.x, -190, 150);
    view.y = limit(view.y, -140, 140);
    svg.setAttribute('viewBox', `${view.x - (w * view.scale) / 2} ${view.y - (h * view.scale) / 2} ${w * view.scale} ${h * view.scale}`);
    svg.style.setProperty('--unit', view.scale);
    arrange();
    onView(view.scale);
  }
  function fit() {
    // The big year stands beside the square when there is room for it, and above the square when there is not.
    const { clientWidth: w, clientHeight: h } = svg, beside = w >= h + 360, above = beside ? 0 : 92;
    if (!w || !h) return; // hidden behind the 3D view
    touched = false;
    view.scale = Math.max((area.size_m + 14) / w, (area.size_m + 14) / Math.max(120, h - above));
    view.x = beside ? -45 * view.scale : 0;
    view.y = (-above / 2) * view.scale;
    show();
  }
  function zoom(factor, [px, py] = [svg.clientWidth / 2, svg.clientHeight / 2]) {
    touched = true;
    const next = limit(view.scale * factor, 0.04, 1.4), dx = px - svg.clientWidth / 2, dy = py - svg.clientHeight / 2;
    view.x += dx * (view.scale - next);
    view.y += dy * (view.scale - next);
    view.scale = next;
    show();
  }

  // One finger or the mouse moves the plan, two fingers zoom; a press without a move picks a house.
  const fingers = new Map();
  let moved = 0;
  const place = (event) => { const r = svg.getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  svg.addEventListener('pointerdown', (event) => { if (!fingers.size) moved = 0; fingers.set(event.pointerId, place(event)); svg.setPointerCapture(event.pointerId); });
  svg.addEventListener('pointermove', (event) => {
    const before = fingers.get(event.pointerId);
    if (!before) return;
    const now = place(event), other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    moved += Math.hypot(now[0] - before[0], now[1] - before[1]);
    if (other) {
      const far = Math.hypot(now[0] - other[0], now[1] - other[1]) || 1;
      zoom((Math.hypot(before[0] - other[0], before[1] - other[1]) || 1) / far, [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2]);
    } else if (moved > 4) { touched = true; view.x -= (now[0] - before[0]) * view.scale; view.y -= (now[1] - before[1]) * view.scale; show(); }
    fingers.set(event.pointerId, now);
  });
  svg.addEventListener('pointercancel', (event) => fingers.delete(event.pointerId));
  svg.addEventListener('pointerup', (event) => {
    if (!fingers.delete(event.pointerId) || moved > 4 || fingers.size) return;
    onSelect(document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-id]')?.dataset.id ?? null);
  });
  svg.addEventListener('wheel', (event) => { event.preventDefault(); zoom(Math.exp(limit(event.deltaY, -240, 240) * 0.0016), place(event)); }, { passive: false });
  new ResizeObserver(() => (touched ? show() : fit())).observe(svg);

  return {
    fit, zoom,
    update(state, stop) {
      if (state.paper && !paper.hasAttribute('href')) paper.setAttribute('href', `data/${area.plan.file}`);
      paper.classList.toggle('off', !state.paper);
      svg.classList.toggle('on-paper', state.paper);
      atPostcard = stop === 'postcard';
      wedge.classList.toggle('off', !atPostcard);
      for (const s of area.structures) {
        const chosen = s.structure_id === state.house, status = statusOf(s, state, area);
        isLater.set(s.structure_id, status === 'later');
        paths.get(s.structure_id).setAttribute('class', `house is-${status}${chosen ? ' chosen' : ''}`);
        if (chosen) houses.append(paths.get(s.structure_id));
      }
      show();
    },
    speak() {
      for (const l of words) l.width = 0;
      show();
    },
  };
}
