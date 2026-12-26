// Where the sun draws its shadows. The box of the light has a fixed size. Near the Palace it stays at its old place; in the streets it follows the visitor in big steps, so the shadows are drawn again only now and then.
// No three.js here: checks/facade.mjs tests it without a browser. dir: from the target to the sun. The axes of the light are r (level) and u, like those of its camera.
export const BOX = { left: -380, right: 640, bottom: -345, top: 420 }, MID = [(BOX.left + BOX.right) / 2, (BOX.bottom + BOX.top) / 2];
const LEAVE = 90, RETURN = 150, FREE = [200, 150]; // metres to the edge of the old box: leave it, come back to it; how far the visitor may go from the middle of a moved box
export const axes = ([x, y, z]) => { const l = Math.hypot(x, y, z), h = Math.hypot(x, z), r = [z / h, 0, -x / h], d = [x / l, y / l, z / l]; return { r, u: [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]] }; };
// place of a point in the picture of the light when its target stands at [x, z]
export const seen = ({ r, u }, aim, [x, z], [px, py, pz]) => [r[0] * (px - x) + r[2] * (pz - z), u[0] * (px - x) + u[1] * (py - aim) + u[2] * (pz - z)];
const within = ([a, b], m) => a > BOX.left + m && a < BOX.right - m && b > BOX.bottom + m && b < BOX.top - m;
// now: where the target stands, p: the visitor, points: size of the shadow picture. Returns the new place of the target, or the same array when nothing changes
export function follow(dir, aim, now, p, points) {
  const A = axes(dir), home = now[0] === 0 && now[1] === 0; if (within(seen(A, aim, [0, 0], p), home ? LEAVE : RETURN)) return home ? now : [0, 0];
  const [a, b] = seen(A, aim, now, p); if (!home && Math.abs(a - MID[0]) < FREE[0] && Math.abs(b - MID[1]) < FREE[1]) return now;
  // whole points of the shadow picture, so the edges of the shadows stay where they are
  const { r, u } = A, flat = u[0] * u[0] + u[2] * u[2], step = (v, size) => Math.round(v / (size / points)) * (size / points), x = step(r[0] * p[0] + r[2] * p[2] - MID[0], BOX.right - BOX.left), y = step(u[0] * p[0] + u[2] * p[2] + u[1] * (p[1] - aim) - MID[1], BOX.top - BOX.bottom);
  return [r[0] * x + u[0] * y / flat, r[2] * x + u[2] * y / flat];
}
