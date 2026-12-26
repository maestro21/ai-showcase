// The pylons of the main foyer in two versions. accepted: as the exhibit has shown them so far. 1939: measured again on the drawing and on both plans of the same book.
// ?pylons=1939 on both pages. Evidence: README.md, "Pylons of the foyer". No three.js here: the checks use the same numbers.
const check = 'shaft: 17 edges of the drawing, mean error 6 px of 1905; with the plinth 1.95 x 2.60 m, the plans at 144.50 and 153.50 show 1.95 x 2.59 m';
export const PYLONS = { accepted: {}, 1939: { pylonX: { v: 1.25, level: 'derived', source: 'perspective', check }, pylonZ: { v: 1.9, level: 'derived', source: 'perspective', check } } };
// the 1939 sheet, 1905 x 1223 px: vanishing point, focal length and the place of the artist's eye (x, z) that belong to each version
export const SHEETS = { accepted: { w: 1905, h: 1223, u: 1709, v: 1080, f: 1733, eye: [-26.9, 6.5] }, 1939: { w: 1905, h: 1223, u: 1717, v: 1085, f: 1733, eye: [-28.43, 6.97] } };
export const pylonsOf = params => params.get('pylons') === '1939' ? '1939' : 'accepted';
export const withPylons = (D, which) => ({ ...D, values: { ...D.values, ...PYLONS[which] } });
// Who sits on the bench of a pylon moves with its edge. foyerZ: middle of the foyer in the list of places. Call it once
export function reseat(people, D, which, foyerZ) { const by = D.values.pylonZ.v / 2 - (PYLONS[which].pylonZ ?? D.values.pylonZ).v / 2; if (by) for (const p of people) if (p.zone === 'foyer' && p.info.sit) p.z += Math.sign(p.z - foyerZ) * by; return people; }
