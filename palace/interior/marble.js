// Marble for axis-aligned boxes: slabs and joints are computed in metres from the world position, no UVs needed.
import * as THREE from 'three';
// vSeed is flat: interpolated, its rounding errors gave some slabs a barcode pattern.
// Lamps cast no shadows, so without this the foyer lamps would shine through the wall into the front hall.
export const NO_LAMPS = THREE.ShaderChunk.lights_fragment_begin.replaceAll('NUM_POINT_LIGHTS', '0');
const f = v => Number(v).toFixed(4);
// mirror: { texture, matrix } adds a planar reflection, for the polished floor
export function marble(texture, slab, { tint = 0xffffff, roughness = .3, tile = 2.4, joint = .006, worldGrid = false, mirror = null, lamps = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tMarble: { value: texture } }, mirror && { tMirror: { value: mirror.texture }, mirrorMatrix: { value: mirror.matrix } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vMetres; varying vec3 vFace; flat varying float vSeed; ${mirror ? 'uniform mat4 mirrorMatrix; varying vec4 vMirror;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wp = instanceMatrix * vec4(transformed, 1.); vec3 corner = (instanceMatrix * vec4(-.5, -.5, -.5, 1.)).xyz;
      vMetres = ${worldGrid ? 'wp.xyz' : 'wp.xyz - corner'}; vFace = abs(normal); vSeed = fract(dot(corner, vec3(.137, .311, .173)));
      ${mirror ? 'vMirror = mirrorMatrix * wp;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tMarble; varying vec3 vMetres; varying vec3 vFace; flat varying float vSeed; float gJoint;
      ${mirror ? 'uniform sampler2D tMirror; varying vec4 vMirror;' : ''}
      vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }`)
      .replace('#include <map_fragment>', `
      vec2 uvM = vFace.y > .5 ? vMetres.xz : vFace.x > .5 ? vMetres.zy : vMetres.xy, slab = vec2(${f(slab[0])}, ${f(slab[1])});
      vec2 dx = dFdx(uvM), dy = dFdy(uvM), cell = floor(uvM / slab), inSlab = uvM - cell * slab, rnd = hash2(cell + vSeed * 91.);
      vec2 flip = vec2(rnd.x > .5 ? 1. : -1., 1.) / ${f(tile)};
      diffuseColor.rgb *= textureGrad(tMarble, uvM * flip + rnd, dx * flip, dy * flip).rgb * (.93 + .14 * rnd.y);
      vec2 px = max(fwidth(uvM), vec2(1e-5)), edge = min(inSlab, slab - inSlab);
      vec2 cover = clamp((${f(joint / 2)} + .5 * px - edge) / px, 0., 1.) * min(vec2(1.), ${f(joint)} / px);
      gJoint = max(cover.x, cover.y); diffuseColor.rgb *= 1. - .6 * gJoint;`)
      .replace('#include <lights_fragment_begin>', lamps ? '#include <lights_fragment_begin>' : NO_LAMPS)
      // the lamps are hidden behind the ceiling glass, so they must not show up as bright spots on the polish
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular = vec3(0.);`)
      .replace('#include <opaque_fragment>', `${mirror ? `
      vec2 mUv = vMirror.xy / vMirror.w; vec3 refl = vec3(0.);
      for (int i = 0; i < 5; i++) refl += textureLod(tMirror, mUv + (float(i) - 2.) * vec2(0., .0022), 1.6).rgb * .2;
      float fres = .05 + .95 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 5.);
      outgoingLight = mix(outgoingLight, refl, min(.75, fres) * (1. - gJoint));` : ''}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `marble-${slab}-${tile}-${joint}-${worldGrid}-${!!mirror}-${lamps}`; return m;
}
