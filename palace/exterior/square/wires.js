// Overhead wires and thin poles: ribbons that always face the camera. Far away they stay one point wide and only get paler, so they don't flicker.
import * as THREE from 'three';
// list: [[x, y, z], [x, y, z], width, colour]
export function createWires(list, values) {
  const pos = [], other = [], side = [], tone = [], idx = [], c = new THREE.Color(); list.forEach(([a, b, w, hex = 0x363738], i) => { c.set(hex); for (const [p, q, s] of [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]]) { pos.push(...p); other.push(...q); side.push(s * w); tone.push(c.r, c.g, c.b); } const o = i * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('other', new THREE.Float32BufferAttribute(other, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { screen: values.screen, dusk: values.dusk, flatColour: values.flatColour }, vertexShader: `attribute vec3 other, tone; attribute float side; uniform vec2 screen; varying float vShow; varying vec3 vTone;
    void main() { vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.), b = projectionMatrix * modelViewMatrix * vec4(other, 1.); const float near = .3; if (a.w < near && b.w > near) a = mix(a, b, (near - a.w) / (b.w - a.w)); vec4 q = b; if (q.w < near && a.w > near) q = mix(b, a, (near - b.w) / (a.w - b.w));
      vec2 d = (q.xy / q.w - a.xy / a.w) * screen; d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.); float real = abs(side) * projectionMatrix[1][1] * screen.y * .5 / max(a.w, near), wide = max(real, 1.1); vShow = min(1., real / wide * 1.6); vTone = tone; gl_Position = a; gl_Position.xy += vec2(-d.y, d.x) * sign(side) * wide / screen * a.w; }`,
    fragmentShader: `uniform float dusk; uniform vec4 flatColour; varying float vShow; varying vec3 vTone; void main() { if (vShow < .02) discard; gl_FragColor = vec4(mix(vTone * mix(1., .6, dusk), flatColour.rgb, flatColour.a), vShow * .92);\n#include <colorspace_fragment>\n}` });
  const o = new THREE.Mesh(g, m); o.name = 'square:wires'; o.frustumCulled = false; return o;
}
