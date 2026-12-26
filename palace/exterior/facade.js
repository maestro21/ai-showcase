// Second pass over the facade: the old 256 px textures give way to the granite that is already loaded. No new files.
// Call after applyStone(), before applyFlutes().
import { metreUV } from './stone-cladding.js';
// Trim: copings, portico base strips, sculpture pedestals. The 1939-1940 texts say the outside is light grey granite and
// the ground floor is labradorite, nothing about brown stone. The exact shade of the trim and the recesses is hypothetical.
const TRIM = /^(drum-\d|main-portico|facade-ornaments|entrance|statue-pedestal|entry-relief):?granite/;
function granite(target, source, tint, roughness) {
  const { map, normalMap, roughnessMap } = source; Object.assign(target, { map, normalMap, roughnessMap, bumpMap: null, metalness: 0, roughness });
  target.color.set(tint); target.normalScale.copy(source.normalScale); target.onBeforeCompile = source.onBeforeCompile; target.customProgramCacheKey = source.customProgramCacheKey; target.needsUpdate = true; return target;
}
export function applyFacade(model, materials, { trim = 'grey' } = {}) {
  const stone = materials.limestone, count = { wall: 0, trim: 0, hidden: 0 };
  granite(materials.wall, stone, 0x99a0a7, 1.2); // recessed strips beside the windows, darker so the depth still reads
  const grey = trim === 'grey' ? granite(materials.granite.clone(), stone, 0xc2c9d0, 1.1) : null;
  model.traverse(o => {
    if (!o.isMesh) return;
    if (o.material === materials.wall) { metreUV(o); count.wall++; }
    if (grey && o.material === materials.granite && TRIM.test(o.name)) { o.material = grey; metreUV(o); count.trim++; }
    // these windows lie 10 cm inside the solid wall and flicker through it as black teeth
    if (/^main-portico:?window/.test(o.name)) { o.visible = false; count.hidden++; }
  });
  return count;
}
