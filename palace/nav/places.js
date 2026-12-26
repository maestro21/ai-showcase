// The way between the two pages and the places to jump to. One set of coordinates for both: the axes of the exhibit, metres, y = 0 is the square.
export const FRONT_WALL = 118; // z of the foyer front wall, inside its openings: here the outside page hands over to the foyer page
// exterior, interior: name of the preset on that page. air: nobody can stand there, so a walking visitor flies for a while
export const PLACES = {
  outside: [{ id: 'panorama', exterior: 'hero' }, { id: 'square', exterior: 'ground' }, { id: 'stairs', exterior: 'steps' }, { id: 'entrance', exterior: 'colonnade' }],
  inside: [{ id: 'hall', exterior: 'hall', interior: 'hall' }, { id: 'foyer', interior: 'entrance' }],
  missing: ['greatHall', 'smallHall', 'upperFloors'], // on the 1939 drawings, not modelled
  drawn: { greatHall: 'great-hall', smallHall: 'small-hall-a' }, // their pictures in the gallery
};
export const toExhibit = (p, E) => ({ ...p, y: p.y + E.values.floorY.v, z: p.z + E.values.foyerZ.v });
export const toFoyer = (p, E) => ({ ...p, y: p.y - E.values.floorY.v, z: p.z - E.values.foyerZ.v });
// true when a step goes from the covered hall through one of the five openings into the foyer
export const intoFoyer = (from, to, D, E) => { const V = D.values, F = E.values.floorY.v; return from.z >= FRONT_WALL && to.z < FRONT_WALL && to.y > F && to.y < F + V.windowTop.v && [-2, -1, 0, 1, 2].some(i => Math.abs(to.x - i * V.windowPitch.v) < V.windowWidth.v / 2); };
// true when a step leaves the covered hall between the columns or into a wing
export const outOfHall = (to, hall) => to.z > hall.z || (Math.abs(to.x) > hall.x && to.z > 20);

// The place, the direction and the mode go to the next page through the session storage; a copy in the address works without it.
const KEY = 'palace.visit', store = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, drop(k) { try { sessionStorage.removeItem(k); } catch { /* private window */ } } };
const FIELDS = ['x', 'y', 'z', 'yaw', 'pitch'], good = p => p && FIELDS.every(k => Number.isFinite(p[k]));
const along = () => { const q = new URLSearchParams(globalThis.location?.search); return Object.fromEntries(['massing', 'pylons'].filter(k => q.get(k)).map(k => [k, q.get(k)])); }; // the chosen outline and foyer go along
export const address = (page, pose, lang, more = {}) => `../${page}/index.html?${new URLSearchParams({ lang, ...along(), ...(pose ? { at: FIELDS.map(k => +pose[k].toFixed(k.length > 1 ? 5 : 3)).join(','), nav: pose.mode } : {}), ...more })}`;
export const gallery = (lang, id) => `../../palace-gallery/${lang === 'ru' ? 'index.ru.html' : ''}${id ? '#interior' : ''}`;
export function keep(page, pose) { store.set(KEY, { page, pose, more: along() }); }
export const kept = () => { const v = store.get(KEY); return v && good(v.pose) ? v : null; };
// picture: the last frame of this page, shown by the next one until its model is ready
export function handOver(page, pose, lang, picture, note, more) { store.drop('palace.picture'); store.set('palace.picture', { picture, note }); keep(page, pose); location.replace(address(page, pose, lang, more)); }
// a jump to a named place of the other page
export function jumpTo(page, preset, mode, lang, picture, note) { store.drop('palace.picture'); store.set('palace.picture', { picture, note }); location.href = address(page, null, lang, { [page === 'interior' ? 'view' : 'mode']: preset, nav: mode }); }
export const findPlace = id => [...PLACES.outside, ...PLACES.inside].find(q => q.id === id);
// where to start on this page: the address wins, then a return with the Back button, a reload or "Continue"
export function arrival(page, params) {
  const at = params.get('at')?.split(',').map(Number), pose = at && Object.fromEntries(FIELDS.map((k, i) => [k, at[i]])), mode = params.get('nav'); if (good(pose)) return { ...pose, mode };
  const type = performance.getEntriesByType('navigation')[0]?.type, v = kept(); return (params.has('resume') || (['reload', 'back_forward'].includes(type) && !params.has('clean'))) && v?.page === page ? v.pose : null;
}
export function dropAddress() { const u = new URL(location.href); for (const k of ['at', 'nav', 'resume']) u.searchParams.delete(k); history.replaceState(null, '', u); }
