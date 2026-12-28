// What a house is at the chosen moment. Pure functions, shared by the plan, the 3D view and the tests.

// state.mode is 'year' or 'planned'; state.year is a number.
export function statusOf(house, state, area) {
  if (house.underground) return 'cellar';
  if (state.mode === 'planned') {
    const works = area.works.filter((w) => w.structure_ids.includes(house.structure_id));
    if (works.some((w) => w.state === 'planned')) return 'planned';
    return works.length ? 'going' : 'quiet';
  }
  if (state.year >= area.today) return 'standing';
  if (house.time_from === null) return 'unknown';
  return house.time_from <= state.year ? 'built' : 'later';
}

// A house that is dated later, or a cellar, has nothing to show above the ground.
export const isShown = (status) => status !== 'later' && status !== 'cellar';

// Houses with a name of their own, in the order in which the names get a place: high houses first. A wall is too thin to
// carry its name, so it comes last. Half of the way around, times the depth, gives the area of a long thin shape.
export const isThin = ({ area_m2, outline: [ring] }) => area_m2 / (ring.slice(1).reduce((way, [x, y], i) => way + Math.hypot(x - ring[i][0], y - ring[i][1]), 0) / 2) < 3;
// A tower is much higher than wide: its name stands above it and no other name may cover it.
export const isTower = (house) => !isThin(house) && (house.lod2?.height_m ?? 0) > 2 * Math.sqrt(house.area_m2);
export const namedHouses = (area) => area.structures.filter((s) => s.place).sort((a, b) => isThin(a) - isThin(b) || (b.lod2?.height_m ?? 0) - (a.lod2?.height_m ?? 0));

export function countHouses(area, state) {
  const above = area.structures.filter((s) => !s.underground);
  const dated = above.filter((s) => s.time_from !== null && s.time_from <= state.year);
  return {
    total: above.length, dated: state.year >= area.today ? above.length : dated.length,
    planned: area.works.filter((w) => w.state === 'planned').length, going: area.works.filter((w) => w.state === 'under_construction').length,
  };
}

// Neighbouring eras may share years, so the answer is a list.
export const erasAt = (area, year) => area.eras.filter((e) => e.from !== null && year >= e.from && (e.to === null || year <= e.to)).map((e) => e.id);

// The stop that the state stands on, if any: a named date keeps its own note.
export function stopOf(area, state) {
  if (state.mode === 'planned') return 'planned';
  return area.stops.find((s) => s.year === state.year)?.id ?? null;
}

export function readHash(hash, area) {
  const q = new URLSearchParams(hash.replace(/^#/, '')), first = area.first_year;
  const year = Number(q.get('year'));
  return {
    mode: q.get('year') === 'planned' ? 'planned' : 'year',
    year: Number.isInteger(year) && year >= first && year <= area.today ? year : area.today,
    view: q.get('view') === 'model' ? 'model' : 'plan',
    house: area.structures.some((s) => s.structure_id === q.get('house')) ? q.get('house') : null,
    paper: q.has('paper') ? q.get('paper') === '1' : year === area.plan.year,
  };
}

export function writeHash(state) {
  const q = new URLSearchParams({ year: state.mode === 'planned' ? 'planned' : String(state.year) });
  if (state.view === 'model') q.set('view', 'model');
  if (state.house) q.set('house', state.house);
  q.set('paper', state.paper ? '1' : '0');
  return `#${q}`;
}
