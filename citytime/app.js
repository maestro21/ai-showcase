// The page: one state (date, view, house, paper, language), everything on the screen is drawn from it.
import { currentLanguage, date, firstLanguage, has, number, setLanguage, t } from './i18n.js';
import {loadObjects,objectCard,makeUrl,text as objectText,name as objectName} from './object-photos.js';
import { createPlan } from './plan.js';
import { countHouses, erasAt, readHash, stopOf, writeHash } from './status.js';

const $ = (id) => document.getElementById(id);
const h = (name, attributes = {}, ...children) => {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    if (value === null || value === false || value === undefined) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'left') node.style.left = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return node;
};
const outside = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

let objectIndex,area, state, plan, model = null, modelComing = null;
const scale = h('li', { class: 'scale', 'aria-hidden': 'true' });
const houseOf = (id) => area.structures.find((s) => s.structure_id === id) ?? null;
const addressOf = ({ address }) => t('address.format', { street: t(`street.${address.street}`), house: address.house });
const nameOf = (house) => (house.place ? t(`place.${house.place}`) : addressOf(house));

// A year never stands without its doubt: a round one is "c.", a first mention is not a building date.
function whenOf(house) {
  if (house.time_from === null) return t('card.unknown');
  if (house.time_from_kind === 'first_mentioned') return t('card.first', { year: house.time_from });
  return house.confidence === 'high' ? String(house.time_from) : t('card.about', { year: house.time_from });
}

function select(id, focus = false) {
  state.house = id;
  render();
  $('side').scrollTop = 0;
  if (focus) (id ? $('card-title') : $('house-list'))?.focus();
}

function row(label, value) { return [h('dt', {}, label), h('dd', {}, value)]; }

function workItem(work, link) {
  const house = houseOf(work.structure_ids[0]);
  const key = `case.${work.case_no}`, title = t(has(key) ? key : 'case.other');
  const where = work.street ? t(`street.${work.street}`) : nameOf(house);
  const doubt = work.matched_by === 'name' ? t('works.by_name') : work.matched_by === 'hand' ? t('works.by_street') : null;
  return h('li', { class: `work is-${work.state === 'planned' ? 'planned' : 'going'}` },
    link && house ? h('button', { type: 'button', class: 'work-title', onclick: () => select(house.structure_id, true) }, `${where}: ${title}`) : h('p', { class: 'work-title' }, link ? `${where}: ${title}` : title),
    h('p', { class: 'small' }, [t(`works.scope.${work.scope}`), t('works.opened', { date: date(work.created) }), t('works.nodate'), doubt].filter(Boolean).join(' · ')),
    h('details', { class: 'small' }, h('summary', {}, work.case_no), h('p', {}, `${t('works.official')}: `, h('span', { lang: 'lv' }, work.title_lv))));
}

function houseCard(house) {
  const works = area.works.filter((w) => w.structure_ids.includes(house.structure_id));
  const doubts = [house.dates_disagree && 'card.disagree', house.time_from_rounded && 'card.rounded', house.time_from_copied && 'card.copied', !house.dates.some((d) => d.kind === 'register') && 'card.nodate', area.plan.on_ramparts.includes(house.structure_id) && 'card.ramparts'].filter(Boolean);
  const [lon, lat] = house.lonlat, fit = house.lod2?.fit_m?.register_to_model.mean;
  return h('article', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { id: 'card-title', tabindex: '-1' }, nameOf(house), h('span', { class: 'when' }, whenOf(house))),
      h('button', { type: 'button', class: 'quiet close', onclick: () => select(null, true) }, t('card.close'))),
    h('p', { class: 'small' }, house.place ? `${addressOf(house)} · ` : '', h('span', { lang: 'lv' }, house.address.official)),
    house.dates.length ? h('section', {}, h('h3', {}, t('card.dates')),
      h('ul', { class: 'dates' }, house.dates.map((d) => h('li', {}, h('b', {}, String(d.year)), h('span', {}, t(`date.${d.kind}`), h('br'), outside(d.url, t(`publisher.${d.publisher}`))))))) : null,
    doubts.map((key) => h('p', { class: 'doubt' }, t(key))),
    house.remark ? h('p', { class: 'doubt' }, t(`remark.${house.remark.id}`), ' ', outside(house.remark.url, t(`publisher.${house.remark.publisher}`))) : null,
    works.length ? h('section', {}, h('h3', {}, t('works.title')), h('ul', { class: 'works' }, works.map((w) => workItem(w, false)))) : null,
    h('section', {}, h('h3', {}, t('card.data')), h('dl', {},
      row(t('card.use'), house.underground ? t('legend.cellar') : t(`use.${house.use}`)),
      house.floors ? row(t('card.floors'), number(house.floors)) : null,
      house.lod2 ? row(t('card.height'), t('card.height.value', { n: number(house.lod2.height_m, 1) })) : null,
      row(t('card.area'), t('card.area.value', { n: number(house.area_m2) })),
      house.works_accepted.length ? row(t('card.accepted'), house.works_accepted.join(', ')) : null,
      row(t('card.confidence'), t(`confidence.${house.confidence}`)),
      row(t('card.fit'), house.lod2 ? t('card.fit.value', { n: number(fit, 2) }) : t('card.no3d')),
      row(t('card.id'), h('code', {}, house.structure_id)))),
    h('p', { class: 'small' }, house.source_ref.map((id) => area.sources.find((s) => s.id === id)).map((s, i) => [i ? ' · ' : '', outside(s.page, t(`source.${s.id}`)), ` (${s.license})`]).flat()),
    h('p', {}, outside(`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`, t('card.google'))));
}

function houseList() {
  const above = area.structures.filter((s) => !s.underground).map((s) => ({ id: s.structure_id, name: s.place ? `${nameOf(s)}, ${addressOf(s)}` : nameOf(s) }));
  above.sort((a, b) => a.name.localeCompare(b.name, currentLanguage(), { numeric: true }));
  // Several buildings can share one address: they get a number, so each line leads to its own house.
  const seen = new Map();
  for (const a of above) { const n = (seen.get(a.name) ?? 0) + 1; seen.set(a.name, n); a.text = n > 1 ? `${a.name} (${n})` : a.name; }
  return h('label', { class: 'pick' }, t('card.list'),
    h('select', { id: 'house-list', onchange: (event) => select(event.target.value || null, true) }, h('option', { value: '' }, t('card.list.empty')), above.map((a) => h('option', { value: a.id }, a.text))));
}

// Nothing is chosen yet: the places with a name of their own are a good start.
function startCard() {
  const named = area.structures.filter((s) => s.place).sort((a, b) => (a.time_from ?? 0) - (b.time_from ?? 0));
  return h('article', { class: 'card' }, h('p', {}, t('card.pick')), h('h3', {}, t('card.known')),
    h('ul', { class: 'known' }, named.map((s) => h('li', {}, h('button', { type: 'button', onclick: () => select(s.structure_id, true) }, h('b', {}, nameOf(s)), h('span', {}, whenOf(s)))))), houseList());
}

function worksCard() {
  const part = (which, key) => { const list = area.works.filter((w) => w.state === which); return [h('h3', {}, `${t(key)}: ${list.length}`), h('ul', { class: 'works' }, list.map((w) => workItem(w, true)))]; };
  const c = area.register_check;
  return h('article', { class: 'card' }, h('h2', {}, t('works.title')), h('p', { class: 'small' }, t('works.intro')), part('planned', 'works.planned'), part('under_construction', 'works.going'),
    h('p', { class: 'small' }, t('works.hidden', { n: c.permits_older_than_limit, intent: c.applications_without_permit })), houseList());
}

function note(stop) {
  const c = area.register_check, counts = countHouses(area, state), dated = { year: state.year, n: counts.dated, total: counts.total };
  const text = {
    plan: () => t('note.plan', { ...dated, points: area.plan.points, error: number(area.plan.rmse_m, 1) }),
    postcard: () => [t('note.postcard', dated), ' ', outside(area.viewpoints[0].url, t('note.postcard.link'))],
    today: () => t('note.today', { n: counts.total, date: date(area.data_date) }),
    planned: () => `${t('note.planned', { date: date(area.works_checked_on) })} ${c.new_buildings_in_the_square ? t('note.planned.new', { n: c.new_buildings_in_the_square }) : t('note.planned.none')}`,
  }[stop];
  return [text ? text() : t('note.past', dated)].flat();
}

const LEGEND = {
  planned: [['planned', 'legend.planned'], ['going', 'legend.going'], ['quiet', 'legend.quiet']],
  today: [['standing', 'legend.standing']],
  past: [['built', 'legend.built'], ['later', 'legend.later'], ['unknown', 'legend.unknown']],
};

function render() {
  const stop = stopOf(area, state), counts = countHouses(area, state), planned = state.mode === 'planned';
  history.replaceState(null, '', writeHash(state));
  Object.assign(document.body.dataset, { year: planned ? 'planned' : state.year, view: state.view, house: state.house ?? '', paper: state.paper });

  const year = planned ? t('now.planned') : String(state.year);
  $('now-year').textContent = year;
  $('now-era').textContent = planned ? t('count.planned', { n: counts.planned, going: counts.going }) : erasAt(area, state.year).map((id) => t(`era.${id}`)).join(' · ');
  document.title = `${t('app.name')}: ${t('app.place')}, ${year}`;
  $('note').replaceChildren(...note(stop));
  const lines = [...LEGEND[planned ? 'planned' : stop === 'today' ? 'today' : 'past']];
  if (state.view === 'plan') lines.push(['cellar', 'legend.cellar']);
  $('legend').replaceChildren(...lines.filter(([kind]) => state.view === 'plan' || kind !== 'later').map(([kind, key]) => h('li', { class: `is-${kind}` }, t(key))), scale);

  $('year').value = state.year;
  $('year').setAttribute('aria-valuetext', year);
  for (const button of document.querySelectorAll('button[data-stop]')) button.setAttribute('aria-pressed', button.dataset.stop === stop);
  for (const button of document.querySelectorAll('button[data-view]')) button.setAttribute('aria-pressed', button.dataset.view === state.view);
  for (const button of document.querySelectorAll('button[data-lang]')) button.setAttribute('aria-pressed', button.dataset.lang === currentLanguage());
  $('paper').checked = state.paper;
  $('plan').toggleAttribute('hidden', state.view !== 'plan');
  $('model').hidden = state.view !== 'model' || !model;

  plan.update(state, stop);
  if (model) { $('stage').dataset.shown = model.update(state); model.speak(t('view.model.label', { year })); }
  const house = houseOf(state.house),lang=currentLanguage(),yearForLink=planned?2030:state.year;
  const site=objectIndex?.sites.find(s=>s.structureId===house?.structure_id);
  $('side').replaceChildren(house ? houseCard(house) : planned ? worksCard() : startCard());
  const nav=h('section',{class:'object-card'},h('a',{href:makeUrl('3d',site,yearForLink)},objectText('view3d',lang)),' / ',h('a',{href:makeUrl('map',site,yearForLink)},objectText('viewMap',lang)));
  if(site)nav.append(objectCard(site,yearForLink,lang,{links:false}));else if(!house)nav.append(h('ul',{},objectIndex?.sites.map(s=>h('li',{},h('a',{href:makeUrl('3d',s,yearForLink)},objectName(s,lang))))??[]));
  $('side').append(nav);
  document.querySelector('.georiga-link').href=makeUrl('3d',site,yearForLink);
}

async function showModel() {
  state.view = 'model';
  render();
  if (model) return;
  const status = $('stage-status');
  try {
    status.textContent = t('view.model.loading', { percent: 0 });
    modelComing ??= import('./model.js').then(({ createModel }) => { $('model').hidden = false; return createModel($('model'), area, { onSelect: (id) => select(id), onProgress: (percent) => { status.textContent = t('view.model.loading', { percent }); } }); });
    model = await modelComing;
    status.textContent = '';
    $('stage').dataset.model = 'ready';
  } catch (error) {
    console.error(error);
    modelComing = null;
    state.view = 'plan';
    status.textContent = t('view.model.failed');
  }
  render();
}

function drawAxis() {
  const first = area.first_year, long = area.today - first, count = new Map();
  for (const s of area.structures) if (!s.underground && s.time_from >= first) count.set(s.time_from, (count.get(s.time_from) ?? 0) + 1);
  const most = Math.max(...count.values()), NS = 'http://www.w3.org/2000/svg';
  $('ticks').setAttribute('viewBox', `0 0 ${long} 10`);
  $('ticks').replaceChildren(...[...count].map(([year, n]) => { const line = document.createElementNS(NS, 'line'), top = 7.5 - 7.5 * Math.sqrt(n / most); for (const [k, v] of Object.entries({ x1: year - first, x2: year - first, y1: top, y2: 10 })) line.setAttribute(k, v); return line; }));
  Object.assign($('year'), { min: first, max: area.today });
  const years = [];
  for (let y = first; y <= area.today - 20; y += 50) years.push(y);
  $('axis-labels').replaceChildren(...[...years, area.today].map((y) => h('span', { left: `${(((y - first) / long) * 100).toFixed(2)}%`, class: y !== area.today && (y % 100 || area.today - y < 40) ? 'half' : null }, String(y))));
}

function drawFixedTexts() {
  $('stops').replaceChildren(...area.stops.map((s) => h('button', { type: 'button', 'data-stop': s.id, onclick: () => { Object.assign(state, s.year ? { mode: 'year', year: s.year } : { mode: 'planned' }, { paper: s.id === 'plan' }); render(); } }, t(`stop.${s.id}`))));
  $('sources-body').replaceChildren(h('p', {}, t('sources.intro')),
    h('ul', {}, area.sources.map((s) => h('li', {}, h('b', {}, t(`source.${s.id}`)), h('br'), `${s.publisher}. `, outside(s.license_url, s.license), ' · ', outside(s.page, t('sources.original')), ` · ${t('sources.taken', { date: date(s.fetched_on) })}`))),
    h('p', {}, t('sources.google')), h('p', {}, t('sources.three', { version: area.three })));
  plan.speak();
}

async function start() {
  $('stage-status').textContent = '…';
  await setLanguage(firstLanguage());
  $('stage-status').textContent = t('app.loading');
  const answer = await fetch('data/area.json');
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  area = await answer.json();
  objectIndex=await loadObjects();
  area.three = (await (await fetch('vendor/three/version.json')).json()).version;
  state = readHash(location.hash, area);
  plan = createPlan($('plan'), area, { onSelect: (id) => select(id), onView: (metres) => { const step = [10, 20, 50, 100].find((n) => n / metres > 56) ?? 100; scale.style.setProperty('--bar', `${step / metres}px`); scale.textContent = t('scale.metres', { n: step }); } });
  drawAxis();
  drawFixedTexts();
  $('stage-status').textContent = '';

  $('year').addEventListener('input', (event) => { Object.assign(state, { mode: 'year', year: Number(event.target.value) }); render(); });
  $('paper').addEventListener('change', (event) => { state.paper = event.target.checked; render(); });
  for (const button of document.querySelectorAll('button[data-view]')) button.addEventListener('click', () => { if (button.dataset.view === 'model') showModel(); else { state.view = 'plan'; render(); plan.fit(); } });
  for (const button of document.querySelectorAll('button[data-lang]')) button.addEventListener('click', async () => { await setLanguage(button.dataset.lang); drawFixedTexts(); render(); });
  const zooms = { in: (v) => v.zoom(0.75), out: (v) => v.zoom(1.333), reset: (v) => v.fit(), left: () => model.turn(30), right: () => model.turn(-30) };
  for (const button of document.querySelectorAll('button[data-zoom]')) button.addEventListener('click', () => { const v = state.view === 'model' ? model : plan; if (v) zooms[button.dataset.zoom](v); });
  $('sources-open').addEventListener('click', () => $('sources').showModal());
  $('sources-close').addEventListener('click', () => $('sources').close());
  window.addEventListener('hashchange', () => { state = readHash(location.hash, area); if (state.view === 'model') showModel(); else render(); });

  render();
  plan.fit();
  if (state.view === 'model') await showModel();
  document.body.dataset.ready = 'true';
}

start().catch((error) => { console.error(error); $('stage-status').textContent = has('app.failed') ? t('app.failed') : 'CityTime did not load.'; });
