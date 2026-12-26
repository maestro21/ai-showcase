// Builds the list of boxes for the main foyer from dimensions.json. No rendering here, so checks can use it too.
// end: 'portal' as on the 1939 perspective, or 'wall' as on the 1939 plan
export function buildBoxes(D, end = 'portal') {
  const V = Object.fromEntries(Object.entries(D.values).map(([k, d]) => [k, d.v])), boxes = [];
  // key = the dimension this element is shown for; its level colours the element
  const add = (id, key, x0, x1, y0, y1, z0, z1, o = {}) => boxes.push({ id, key, level: D.values[key]?.level ?? 'assumed',
    min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)], solid: true, look: 'stone', ...o });
  const L = V.length / 2, B = V.bays / 2, R = V.rowOffset, px = V.pylonX / 2, pz = V.pylonZ / 2, H = V.height;
  const hall = V.hallWallZ, fin = V.facadeInnerZ, fout = V.facadeOuterZ, W = V.wellHalfWidth;
  add('floor', 'length', -L - 1, L + 1, -.4, 0, hall - 1.2, fout, { look: 'floor', solid: false });
  // two rows of pylons with plinths, benches and tablets
  for (const s of [-1, 1]) {
    for (let i = 0; i < V.pylonsPerRow; i++) {
      const x = (i - (V.pylonsPerRow - 1) / 2) * V.pitch, z = s * R, g = .35, b = V.benchDepth;
      add('pylon', 'pitch', x - px, x + px, V.plinthHeight, V.beamSoffit, z - pz, z + pz, { look: 'pylon' });
      add('plinth', 'plinthHeight', x - px - g, x + px + g, 0, V.plinthHeight, z - pz - g, z + pz + g);
      add('bench', 'benchHeight', x - px - g - b, x + px + g + b, 0, V.benchHeight, z - pz - g - b, z + pz + g + b);
      for (const e of [-1, 1]) add('tablet', 'tabletTop', x + e * px, x + e * (px + .15), V.plinthHeight, V.tabletTop, z - V.tabletWidth / 2, z + V.tabletWidth / 2, { look: 'light' });
    }
    for (const e of [-1, 1]) add('endPilaster', 'bays', e * (B - px), e * L, 0, V.beamSoffit, s * R - pz, s * R + pz, { look: 'pylon' });
    add('beam', 'beamSoffit', -L, L, V.beamSoffit, H, s * R - pz, s * R + pz, { solid: false });
    for (let k = 0; k < 3; k++) add('cornice', 'beamSoffit', -L, L, H - .45 * (k + 1), H - .45 * k, s * (R - pz), s * (R - pz - .75 + .25 * k), { solid: false });
  }
  add('aisleCeiling', 'aisleCeiling', -L, L, V.aisleCeiling, H, hall, -R - pz, { solid: false, look: 'ceiling' });
  add('aisleCeiling', 'aisleCeiling', -L, L, V.aisleCeiling, H, R + pz, fout, { solid: false, look: 'ceiling' });
  // central ceiling with three light wells
  const top = H + V.wellDepth, c = (x0, x1, z0, z1) => add('ceiling', 'height', x0, x1, H, top, z0, z1, { solid: false, look: 'ceiling' });
  c(-L, L, -R - pz, -W); c(-L, L, W, R + pz);
  for (const s of [-1, 1]) { c(s * V.bigWellHalf, s * V.smallWellFrom, -W, W); c(s * V.smallWellTo, s * L, -W, W); add('lightWell', 'smallWellFrom', s * V.smallWellFrom, s * V.smallWellTo, top, top + .1, -W, W, { solid: false, look: 'glow' }); }
  add('lightWell', 'bigWellHalf', -V.bigWellHalf, V.bigWellHalf, top, top + .1, -W, W, { solid: false, look: 'glow' });
  // wall to the Great Hall: doors every second bay, mosaic zone above
  const doors = [[-V.doorSideX, V.doorSideWidth], [0, V.doorAxisWidth], [V.doorSideX, V.doorSideWidth]], t = 1.2; let from = -L;
  for (const [x, w] of doors) {
    add('hallWall', 'hallWallZ', from, x - w / 2, 0, V.aisleCeiling, hall - t, hall); from = x + w / 2;
    add('hallWall', 'doorHeight', x - w / 2, x + w / 2, V.doorHeight, V.aisleCeiling, hall - t, hall);
    add('closedDoor', 'doorHeight', x - w / 2, x + w / 2, 0, V.doorHeight, hall - t, hall - t + .2, { look: 'metal' });
    for (const e of [-1, 1]) add('doorFrame', 'doorHeight', x + e * w / 2, x + e * (w / 2 + .5), 0, V.doorHeight + .9, hall, hall + .25, { look: 'light' });
    add('doorFrame', 'doorHeight', x - w / 2, x + w / 2, V.doorHeight, V.doorHeight + .9, hall, hall + .25, { look: 'light' });
  }
  add('hallWall', 'hallWallZ', from, L, 0, V.aisleCeiling, hall - t, hall);
  add('mosaic', 'mosaicBottom', -B, B, V.mosaicBottom, 14.5, hall, hall + .06, { look: 'mosaic', solid: false });
  // facade: massive piers, tall windows between them
  from = -L;
  for (let i = -2; i <= 2; i++) {
    const x = i * V.windowPitch, w = V.windowWidth / 2;
    add('facadePier', 'facadeInnerZ', from, x - w, 0, V.aisleCeiling, fin, fout); from = x + w;
    add('facadePier', 'windowTop', x - w, x + w, V.windowTop, V.aisleCeiling, fin, fout);
    add('window', 'windowWidth', x - w, x + w, 0, V.windowTop, fout - .9, fout - .8, { look: 'glass' });
  }
  add('facadePier', 'facadeInnerZ', from, L, 0, V.aisleCeiling, fin, fout);
  // end walls with a portal; the aisles go on to the escalators, closed here
  for (const s of [-1, 1]) {
    const w = V.portalWidth / 2, h = V.portalHeight, x = s * L, o = s * (L + 1), m = V.emblemWidth / 2;
    if (end === 'portal') {
      add('endWall', 'length', x, o, 0, top, -R - pz, -w, { level: 'uncertain' }); add('endWall', 'length', x, o, 0, top, w, R + pz, { level: 'uncertain' }); add('endWall', 'length', x, o, h, top, -w, w, { level: 'uncertain' });
      add('closedDoor', 'portalHeight', s * (L + .8), o, 0, h, -w, w, { look: 'metal' });
      for (const e of [-1, 1]) add('portalFrame', 'portalWidth', x, x - s * .3, 0, h + .7, e * w, e * (w + .55), { look: 'light' });
      add('portalFrame', 'portalHeight', x, x - s * .3, h, h + .7, -w, w, { look: 'light' });
      add('emblem', 'emblemBottom', x, x - s * .2, V.emblemBottom, V.emblemTop, -m, m, { look: 'light', solid: false });
    } else add('endWall', 'length', x, o, 0, top, -R - pz, R + pz, { level: 'uncertain' });
    add('beam', 'beamSoffit', s * (B - px), x, V.beamSoffit, H, -R + pz, R - pz, { solid: false });
    for (const e of [-1, 1]) add('text', 'textFrom', x, x - s * .06, V.textBottom, V.textTop, e * V.textFrom, e * V.textTo, { look: 'light', solid: false });
    add('passage', 'passagePlace', x, o, 0, V.aisleCeiling, hall, -R - pz, { look: 'dark' }); add('passage', 'passagePlace', x, o, 0, V.aisleCeiling, R + pz, fout, { look: 'dark' });
  }
  return boxes;
}
// Walls are boxes, the visitor is a circle on the floor plan. Moves axis by axis, so the visitor slides along walls.
export function walk(boxes, pos, dx, dz, radius = .35, eye = 1.7) {
  const blocked = (x, z) => boxes.some(b => b.solid && b.min[1] < eye && b.max[1] > .1 &&
    Math.hypot(x - Math.max(b.min[0], Math.min(x, b.max[0])), z - Math.max(b.min[2], Math.min(z, b.max[2]))) < radius);
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .2)); let { x, z } = pos;
  for (let i = 0; i < steps; i++) { if (!blocked(x + dx / steps, z)) x += dx / steps; if (!blocked(x, z + dz / steps)) z += dz / steps; }
  return { x, z };
}
