// What the Kremlin gets beyond the data of city.json. No three.js here: the page, the collisions and the checks use the same numbers.
// From texts: 1045 two-horned merlons (one text says 1044), up to 2 m wide, 0.65 to 0.72 m thick, 2 to 2.5 m high; stars of ruby glass on five towers since November 1937, from point to point 3 to 3.75 m.
// Ours: exact width of a merlon, size of a brick, thickness of a star, height of the wall (12 m everywhere, in truth 5 to 19 m).
// ru.wikipedia.org: articles about the wall and about the Kremlin; ria.ru/20221102/kreml-1828228679.html
export const MERLON = { count: 1045, wide: 1.48, deep: .68, high: 2.2, notch: .65, out: 2.15 }, WALL = 5;
export const STARS = { spasskaya: 3.75, nikolskaya: 3.75, troitskaya: 3.5, borovitskaya: 3.2, vodovzvodnaya: 3 }, THICK = .64; // metres
const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// the straight pieces of the wall: middle, length, angle, number of merlons, side of the outer edge
export function wallSides(kremlin) {
  const W = kremlin.wall, out = area(W) > 0 ? -1 : 1, list = W.map((p, i) => { const q = W[(i + 1) % W.length]; return { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, l: Math.hypot(q[0] - p[0], q[1] - p[1]), a: Math.atan2(-(q[1] - p[1]), q[0] - p[0]), out }; }), all = list.reduce((s, q) => s + q.l, 0); let used = 0, sum = 0;
  for (const q of list) { sum += q.l; q.merlons = Math.round(MERLON.count * sum / all) - used; used += q.merlons; } return list;
}
// The height of a tower in the data includes its star, so the spire has to end under it. Returns the parts of the tower and its star: middle, span, radius of the points, height of the middle and of the foot of the pole over the street
export function crowned(q) {
  const span = STARS[q.id]; if (!span) return { parts: q.parts, star: null }; const radius = span / 1.902, top = q.parts.filter(p => p.r === 'pyramidal').sort((a, b) => b.h - a.h)[0], limit = q.h - span, mid = k => { const v = top.o[0].map(p => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; };
  return { parts: q.parts.map(p => p.h > limit && p.r ? { ...p, h: limit, rh: p.rh - (p.h - limit) } : p), star: { x: mid(0), z: mid(1), span, radius, y: q.h - radius, foot: Math.min(top.h, limit) - 1 } };
}
