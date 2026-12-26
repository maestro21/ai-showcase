// Materials for the own models: every corner carries its colour, its gloss and what it is (see shape.js), so no pictures are needed.
// The colour of an instance is laid over the dye parts; in a batch its alpha says if the lights are on.
import * as THREE from 'three';
const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
// one set of values for everything on the square
export const createValues = () => ({ time: { value: 0 }, dusk: { value: 0 }, flatColour: { value: new THREE.Vector4(1, 1, 1, 0) }, slope: { value: new THREE.Vector2() }, wind: { value: new THREE.Vector2(.94, .34) }, screen: { value: new THREE.Vector2(1, 1) } });
export function toGeometry(shape, crease) {
  const m = shape.mesh(crease), g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(m.position, 3)); g.setAttribute('normal', f(m.normal, 3)); g.setAttribute('look', f(m.look.map((v, i) => i % 4 < 3 ? linear(v) : v), 4)); g.setIndex(m.index); return g;
}
export function lookMaterial(values) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = s => {
    s.uniforms.dusk = values.dusk; s.uniforms.flatColour = values.flatColour;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 look; varying vec4 vLook;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLook; uniform float dusk; uniform vec4 flatColour;')
      .replace('#include <color_fragment>', `float kind = floor(vLook.a), gloss = (vLook.a - kind - .05) / .9, lit = 1.; diffuseColor.rgb = vLook.rgb;
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
          if (kind == 1.) diffuseColor.rgb *= vColor.rgb;
        #endif
        #ifdef USE_COLOR_ALPHA
          lit = vColor.a;
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, flatColour.rgb, flatColour.a);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.95, .14, gloss), .9, flatColour.a);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kind == 2. ? 1. - flatColour.a : 0.;')
      .replace('#include <emissivemap_fragment>', 'if (kind == 3.) totalEmissiveRadiance += vLook.rgb * mix(.18, 3.2, dusk * lit) * (1. - flatColour.a); if (kind == 4.) totalEmissiveRadiance += vec3(1., .74, .4) * .55 * dusk * lit * (1. - flatColour.a);');
  }; m.customProgramCacheKey = () => 'square-look'; return m;
}
// Sharp shadow on the flat ground: the shape is pressed along the ray of the sun. The shadow map of the page has points of 37 cm, too coarse for a pole or a car.
// The stencil keeps crossing parts from getting darker twice, the people use the same mark.
export function shadowMaterial(values, patch = null, name = '') {
  const m = new THREE.MeshBasicMaterial({ color: 0x0a1018, side: THREE.DoubleSide, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 2, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  m.onBeforeCompile = s => { s.uniforms.slope = values.slope; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 slope;').replace('#include <project_vertex>', `vec4 at = vec4(transformed, 1.); float ground = GROUND;
    #ifdef USE_BATCHING
      at = batchingMatrix * at; ground = batchingMatrix[3].y;
    #endif
    #ifdef USE_INSTANCING
      at = instanceMatrix * at; ground = instanceMatrix[3].y;
    #endif
    float above = max(0., at.y - ground); at.xz -= slope * above; at.y = ground + .012; vec4 mvPosition = viewMatrix * at; gl_Position = projectionMatrix * mvPosition;`).replaceAll('GROUND', '-.1'); patch?.(s); };
  m.customProgramCacheKey = () => 'square-shadow' + name; return m;
}
// soft dark patch where something touches the ground
export function contactTexture(n = 64, power = 2.2) { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = Math.abs(i % n + .5 - n / 2) / (n / 2), y = Math.abs(Math.floor(i / n) + .5 - n / 2) / (n / 2), a = Math.max(0, 1 - x ** power) * Math.max(0, 1 - y ** power); d[i * 4 + 3] = 255 * a * a * (3 - 2 * a); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
