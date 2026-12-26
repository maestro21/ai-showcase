// Grey box of the 1939 entrance: front hall, colonnade, two wings, terrace, stairs. Sizes come from entrance-dimensions.json.
// Returns boxes { id, level, min, max } and columns { id, level, x, z, r, y0, y1 }. No rendering here.
export function buildEntrance(D) {
  const V = Object.fromEntries(Object.entries(D.values).map(([k, d]) => [k, d.v])), boxes = [], columns = [];
  const add = (id, key, x0, x1, y0, y1, z0, z1) => boxes.push({ id, level: D.values[key].level, min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)] });
  const F = V.floorY, S = F + V.soffit, T = F + V.top, [b0, b1] = V.backWallZ, [p0, p1] = V.pierZ, r = V.columnDiameter / 2;
  const column = (x, z) => columns.push({ id: 'column', level: 'derived', x, z, r, y0: F, y1: S });
  // colonnade: six piers, each with two pairs of columns
  for (const k of [-2.5, -1.5, -.5, .5, 1.5, 2.5]) {
    const x = k * V.bay; add('pier', 'pierZ', x - V.pierWidth / 2, x + V.pierWidth / 2, F, S, p0, p1);
    for (const e of [-1, 1]) for (const z of V.columnZ) column(x + e * V.columnOffset, z);
  }
  add('colonnadeTop', 'top', -V.wingInnerX, V.wingInnerX, S, T, p0, p1);
  add('frontHallRoof', 'soffit', -V.wingInnerX, V.wingInnerX, S, S + 1.5, b1, p0);
  add('backWallTop', 'soffit', -38.5, 38.5, F + 16, T, b0 + .05, b1 - .05); // over the foyer, whose own model ends at 16 m
  add('terrace', 'terraceHeight', -V.terraceX, V.terraceX, 0, F, 97, V.stairZ[0]);
  add('link', 'linkTop', -V.linkX, V.linkX, F + 18.3, F + V.linkTop - .05, 82, b0);
  for (const s of [-1, 1]) {
    add('link', 'linkTop', s * 38.9, s * V.linkX, F, F + 18.3, 82, b0);
    // the foyer front wall goes on behind the wings; the foyer model has only the middle part
    const g = 3 * V.bay, w = V.gapWidth / 2;
    add('backWall', 'backWallZ', s * 38.5, s * (g - w), F, S, b0, b1); add('backWall', 'backWallZ', s * (g + w), s * V.backWallX, F, S, b0, b1); add('backWallTop', 'soffit', s * 38.5, s * V.backWallX, S, T, b0, b1);
    for (const z of V.columnZ) column(s * (3.5 * V.bay - V.columnOffset), z); // the pair next to the corner
    add('wingCorner', 'wingInnerX', s * 51.9, s * 58.7, F, S, 133.7, 139.7);
    for (const z of [141.9, 149.5, 157.8, 165.1]) for (const x of [53.9, 57.7]) column(s * x, z);
    add('wingPier', 'wingInnerX', s * V.wingInnerX, s * 58.7, F, S, 152.2, 156);
    add('wingFrontPier', 'wingFrontZ', s * 52.9, s * 61.9, F, S, 167.3, V.wingFrontZ); add('wingFrontPier', 'wingFrontZ', s * 68.9, s * 77.6, F, S, 165.3, V.wingFrontZ);
    for (const [z0, z1] of [[132.4, 143.7], [149.2, 158.8], [164.3, 167]]) add('wingWall', 'wingWallX', s * 72, s * 73.2, F, S, z0, z1);
    add('backWall', 'backWallZ', s * V.backWallX, s * V.wingOuterX, F, T - 2, b0, b1);
    let from = b1; const slot = V.sideSlotWidth / 2;
    for (const z of V.sideSlotZ) { add('wingOuterWall', 'wingOuterX', s * 86.5, s * V.wingOuterX, F, S, from, z - slot); add('sideSlot', 'sideSlotZ', s * 86.6, s * 87, F, S, z - slot, z + slot); from = z + slot; }
    add('wingOuterWall', 'wingOuterX', s * 86.5, s * V.wingOuterX, F, S, from, V.wingRoomFrontZ); add('wingOuterWall', 'wingRoomFrontZ', s * 73.2, s * 86.5, F, S, 164.8, V.wingRoomFrontZ);
    add('wingTop', 'top', s * V.wingInnerX, s * 77.6, S, T, b1, V.wingFrontZ); add('wingRoomTop', 'top', s * 77.6, s * V.wingOuterX, S, T - 2, b1, V.wingRoomFrontZ);
    add('stairSide', 'stairX', s * V.stairX, s * V.stairSideX, 0, F, ...V.stairZ);
  }
  // four flights with three landings
  const [z0, z1] = V.stairZ, n = V.stepsPerFlight, rise = F / (4 * n), step = V.flightDepth / n, start = (z1 - z0 - V.flightDepth) / 3;
  for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) {
    const y = F - rise * (f * n + i + 1), z = z0 + f * start + i * step;
    if (y > .01) add('stairs', 'stairZ', -V.stairX, V.stairX, 0, y, z, i < n - 1 ? z + step : z0 + (f + 1) * start);
  }
  return { boxes, columns };
}
