// Outer sizes of the Palace without its entrance, in two versions. Metres, 0, 0 is the centre of the Great Hall, +z the main front, y = 0 the square.
// current: the accepted model, read from palace-cinematic.glb. '1939': measured on the drawings and a model photo in the book of the 5th plenum of architects, 1939.
// Numbers and their sources: README.md, "Outline of 1939". No three.js here: the collisions and the checks use the same list.
const mirror = (id, x0, x1, ...rest) => [[id, x0, x1, ...rest], [id, -x1, -x0, ...rest]];
const arc = (r, zc, from, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (Math.PI - 2 * from) * i / n; return [r * Math.cos(a), zc - r * Math.sin(a)]; });
export const MASSING = {
  current: {
    floor: 7,
    boxes: [['stylobate', -117, 117, 0, 5, -97, 97], ['stylobate', -114, 114, 5, 7, -94, 94], ['tier', -106.2, 106.2, 7, 41.5, -85.2, 85.2], ['tier', -91.2, 91.2, 41, 63.5, -73.2, 73.2], ['tier', -76.7, 76.7, 63, 89.6, -61.2, 61.2]], // left, right, bottom, top, back, front
    rounds: [['tier', 78.6, 88, 119.2], ['tier', 66.6, 118, 158.1], ['tier', 52.5, 157, 211.1], ['tier', 38.5, 210, 302.9], ['tier', 22.2, 302, 315]], // radius, bottom, top
    rings: [],
  },
  1939: {
    floor: 9, // level 144.50 over 135.50
    boxes: [
      ['stylobate', -126.7, 126.7, 0, 9, -131.9, 97], ...mirror('stylobate', 110, 126.7, 0, 9, 97, 133.8), ...mirror('stylobate', 110, 121.7, 0, 9, 133.8, 141.4), ...mirror('stylobate', 105, 121, 0, 9, -217.3, -131.9), ['stylobate', -105, 105, 0, 9, -153.5, -131.9], // plan 135.50
      ['body', -119.4, 119.4, 9, 37.2, -82, 82], ...mirror('corner', 75, 111, 9, 35.7, 82, 112.5), // plans and scheme; from 75 to 89 it stands behind the wing
      ['step', -101.4, 101.4, 37.2, 55.7, -82, 82], ['step', -75, 75, 35.5, 55.7, 82, 117], ['step', -84.5, 84.5, 55.7, 70.6, -82, 59], ['step', -50, 50, 55.7, 70.6, 59, 91], // scheme and section; the widths of both front parts are fitted to the photo, the back is put on the line of the body (section: 4 m further)
      ['emblem', -12, 12, 55.7, 82, 95, 109], // section, width from the photo
      ['stage', -30, 30, 9, 55.5, -118, -82], ['smallHall', -45, 45, 35.5, 41, -182, -118], // heights from the section, widths are assumed
    ],
    rounds: [['ring', 75.5, 70.6, 90.9], ['ring', 63.4, 90.9, 128.3], ['ring', 41, 128.3, 187], ['ring', 26.6, 187, 267.5], ['ring', 22.1, 267.5, 300.1]], // mean of scheme and section
    rings: [['stylobate', 0, 9, arc(83, -136.8, .2, 12)], ['smallHall', 9, 35.5, [[71, -82], ...arc(71, -136, 0, 16), [-71, -82]]]], // rounded rear part with the Small Hall
    entrance: { floorY: 9, terraceHeight: 9, soffit: 16.3, top: 26.6, linkTop: 26.6 }, // replaces values of entrance-dimensions.json; heights over the main floor are read from the photo
    statue: { base: 300.1, height: 97.9 }, // feet to the top of the head, 96-99 m on the drawings. The figure is still ours, with a wrong gesture
  },
};
// ?massing=1939 on both pages
export const chosen = params => params.get('massing') === '1939' ? '1939' : 'current';
export function withEntrance(E, which) { const q = structuredClone(E); for (const [k, v] of Object.entries(MASSING[which].entrance || {})) q.values[k].v = v; return q; }
