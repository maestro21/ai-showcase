// A second look for the foyer, for comparison only: golden marble without a seam, a relief ceiling, frames and a star in the light wells.
import * as THREE from 'three';
import { marble } from './marble.js';
import { loadCeiling, createCeiling } from './decor/ceiling.js';
export async function loadTrial(D) {
  const [gold, relief] = await Promise.all([new THREE.TextureLoader().loadAsync('../textures/marble-gold-v2.jpg'), loadCeiling('./decor/')]);
  gold.colorSpace = THREE.SRGBColorSpace; gold.wrapS = gold.wrapT = THREE.RepeatWrapping; gold.anisotropy = 8;
  return { looks: { pylon: marble(gold, D.materials.pylon.slab, { tint: 0xdfe6fa, roughness: .28 }) }, group: createCeiling(D, relief).group };
}
