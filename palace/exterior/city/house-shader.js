// How a wall of a house is drawn. Plain GLSL text without three.js: checks/facade.mjs tests the types and paints a street with this very text on the processor.
// One sheet has 2 window columns and 4 floors: ground floor, two typical ones, top. The wall is put together from its cells, every window comes from another cell.
export const VERTEX_HEAD = `
attribute vec3 grow, tone, cover; attribute vec4 face, house; // house: floors, seed, brick 0 or 1, additions: 0 none, 1 pilasters, 2 strips of stair windows, 3 corner stones
uniform vec3 trim; varying vec4 vWall, vHouse, vTone; varying float vExtra;`;
export const VERTEX_SIZE = `
vec3 houseSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
float houseColumns = max(1., floor((face.y < 1.5 ? houseSize.x : houseSize.z) / 3.3 + .5));
vWall = vec4(face.x * houseColumns, position.y * house.x, face.z, house.y + face.y * 37.);
vHouse = vec4(house.x, house.z, houseColumns, houseSize.y / house.x); vExtra = house.w;
vTone = vec4(face.z < .5 ? tone : face.z < 1.5 ? trim : cover, face.y < 1.5 ? floor(houseColumns * .5) : -1.);`;
export const VERTEX_PLACE = `
transformed += grow / houseSize;
transformed.x -= sign(position.x) * face.w * min(houseSize.x * .49, houseSize.z * .5) / houseSize.x;
transformed.y += face.w * .22 * houseSize.z / houseSize.y;`;
export const BRICKS = `
float dice(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
// bricks and joints as a factor for the colour. m: place in metres, size: one brick with its joint, pixel: metres of one pixel. Far away only the mean is left
float bricks(vec2 m, vec2 size, float pixel) {
  vec2 b = m / size; b.x += .5 * mod(floor(b.y), 2.); vec2 e = (.5 - abs(fract(b) - .5)) * size; float close = clamp(1.6 - 1.4 * pixel / size.y, 0., 1.);
  return 1. + close * ((dice(floor(b)) - .5) * .34 + .42 * (1. - smoothstep(.003, .009 + pixel, min(e.x, e.y))) - .06);
}`;
export const FRAGMENT_HEAD = `
varying vec4 vWall, vHouse, vTone; varying float vExtra; uniform vec4 opening, shop; uniform vec3 door, trim; uniform float dusk;` + BRICKS + `
// p: window columns and floors from the left bottom corner of the wall; gx, gy: how they change to the next pixel
void drawWall(vec2 p, vec2 gx, vec2 gy, out vec3 colour, out vec3 rough, out vec3 bump, out float lamp) {
  float seed = floor(vWall.w + .5), floors = floor(vHouse.x + .5), columns = floor(vHouse.z + .5), high = vHouse.w, // rounded: a number that comes from the corners is never exact
    pixel = 3.3 * max(length(gx), length(gy)), close = clamp(1.7 - 3. * max(length(gx), length(gy)), 0., 1.);
  vec2 cell = clamp(floor(p), vec2(0.), vec2(columns, floors) - 1.), q = p - cell; bool ground = cell.y < .5; float luck = dice(cell + seed);
  float column = mod(cell.x, 2.), row = ground ? 0. : cell.y > floors - 1.5 ? 3. : 2. - mod(cell.y, 2.); vec4 o = ground ? shop : opening; bool window = q.x > o.x && q.y > o.y && q.x < o.z && q.y < o.w;
  if (window) { column = floor(luck * 2.); if (!ground) row = 1. + floor(fract(luck * 13.) * 3.); } // the frame hides the change
  vec2 at = vec2((column + q.x) * .5, (row + q.y) * .25), dx = gx * vec2(.5, .25), dy = gy * vec2(.5, .25);
  colour = textureGrad(map, at, dx, dy).rgb; rough = textureGrad(roughnessMap, at, dx, dy).rgb; bump = textureGrad(normalMap, at, dx, dy).xyz * 2. - 1.;
  colour *= mix(vec3(1.), vTone.rgb * (vHouse.y > .5 ? bricks(vec2(p.x * 3.3, p.y * high), vec2(.26, .077), pixel) : 1.), rough.b);
  float glass = 1. - smoothstep(.26, .42, rough.g); lamp = mix(.05, glass * step(.66, fract(luck * 29.)) * (.45 + .55 * fract(luck * 97.)), close);
  vec2 m = vec2(abs(q.x - .5) * 3.3, q.y * high); // metres from the middle of the column and from the ground
  float end = min(p.x, columns - p.x) * 3.3, soft = .02 + pixel * .5; // metres to the nearer end of the wall
  if (vExtra > .5 && vExtra < 1.5 && floors > 4.5) { // pilasters between the windows from the third floor up to the last but one, a ledge under and over them
    float side = (.5 - abs(q.x - .5)) * 3.3, y = p.y * high, foot = 2. * high, top = (floors - 1.) * high, tall = step(foot, y) * step(y, top), wide = y > top - .5 || y < foot + .35 ? .5 : .4, on = tall * (1. - smoothstep(wide - soft, wide + soft, side)), ledge = max(1. - smoothstep(.16, .16 + soft * 2., abs(y - foot + .1)), 1. - smoothstep(.2, .2 + soft * 2., abs(y - top - .1)));
    float under = max(1. - smoothstep(0., .3, abs(y - foot + .45)), 1. - smoothstep(0., .35, abs(y - top + .3))) * (1. - ledge), by = tall * (1. - smoothstep(0., .12, abs(side - wide - .08))) * close;
    colour = mix(colour * (1. - .35 * under * (1. - on)) * (1. - .42 * by), trim * 1.06, max(on, ledge) * .92); rough.g = mix(rough.g, .85, max(on, ledge)); lamp *= 1. - max(on, ledge);
    bump = mix(bump, normalize(vec3((q.x < .5 ? 1. : -1.) * smoothstep(wide - .1, wide, side) * .8, 0., 1.)), max(on, ledge) * close);
  } else if (vExtra > 1.5 && vExtra < 2.5 && !ground && mod(cell.x + seed, 6.) < .5) { // the staircase: glass from floor to floor with thin bars
    float strip = 1. - smoothstep(.62 - soft, .62 + soft, m.x), bars = max(1. - smoothstep(.03, .03 + soft, abs(fract(p.y * high / .82) - .5) * .82), 1. - smoothstep(.03, .03 + soft, m.x)), frame = strip * max(bars, smoothstep(.54 - soft, .54, m.x));
    float open = step(p.y, floors - .35); colour = mix(colour, mix(vec3(.025, .035, .045), vec3(.2, .19, .17), frame), strip * open); rough.g = mix(rough.g, mix(.16, .6, frame), strip * open); bump = mix(bump, vec3(0., 0., 1.), strip * open); lamp = (1. - frame) * .5 * strip * open;
    colour = mix(colour, vTone.rgb * .36, (1. - strip * open) * (1. - smoothstep(1.3, 1.4, m.x)));
  } else if (vExtra > 2.5) { // corner stones, long and short in turn
    float stone = p.y * high / .46, wide = mod(floor(stone), 2.) < .5 ? .78 : .5, on = (1. - smoothstep(wide - soft, wide + soft, end)) * step(.7, p.y * high), joint = (1. - smoothstep(.02, .02 + soft, abs(fract(stone) - .5) * .46 - .2)) * close; colour = mix(colour, trim * (1. - .4 * (1. - joint) * close), on * .95); rough.g = mix(rough.g, .85, on);
  }
  if (ground && abs(cell.x - vTone.w) < .5 && m.x < door.x && m.y < door.y) { // the entrance: stone frame, two leaves, a window over them
    bool leaf = m.x < door.z && m.y < door.y - .28, light = m.y > 2.12, panel = m.x > .1 && m.x < door.z - .12 && (m.y > .25 && m.y < .95 || m.y > 1.1 && m.y < 1.98);
    vec3 paint = !leaf ? vec3(.5, .45, .37) : light ? vec3(.02, .03, .04) : m.x < .012 ? vec3(.02, .012, .01) : panel ? vec3(.085, .045, .025) : vec3(.12, .065, .035);
    colour = mix(colour, paint, close); rough.g = mix(rough.g, leaf && light ? .15 : .7, close); bump = mix(bump, vec3(0., 0., 1.), close); lamp *= leaf && light ? 1. : 0.;
  }
  colour *= (1. - .42 * exp((p.y - floors) * high * 2.2)) * (1. - .2 * exp(-p.y * high * 3.)); // shade of the cornice, dirt of the street
}`;
// inside of main()
export const FRAGMENT_COLOUR = `
vec3 houseRough = vec3(1., .85, 0.), houseBump = vec3(0., 0., 1.); float houseLamp = 0.; vec2 houseX = dFdx(vWall.xy), houseY = dFdy(vWall.xy);
if (vWall.z < .5) { vec3 c; drawWall(vWall.xy, houseX, houseY, c, houseRough, houseBump, houseLamp); diffuseColor.rgb *= c; } else diffuseColor.rgb *= vTone.rgb;`;
export const FRAGMENT_ROUGH = `
float roughnessFactor = roughness * houseRough.g;`;
export const FRAGMENT_NORMAL = `
normal = normalize(tbn * houseBump);`;
export const FRAGMENT_LAMP = `
totalEmissiveRadiance += dusk * houseLamp * vec3(1., .56, .22) * .8;`;
// The Kremlin and the real buildings are one plain mesh. Its uv says what a surface is: x over 2500 = a wall with a simple pattern of windows, uv in columns and floors; x over 5 = brickwork, uv in metres; x under -5 = a star with a light inside; 0 = plain
export const PLAIN_HEAD = `
uniform float dusk;` + BRICKS + `
// 1 between two edges, soft over one pixel
float between(float v, float low, float high, float soft) { return smoothstep(low - soft, low + soft, v) * (1. - smoothstep(high - soft, high + soft, v)); }`;
export const PLAIN_COLOUR = `
vec2 plainX = dFdx(vUv), plainY = dFdy(vUv), plainSoft = min(vec2(.5), abs(plainX) + abs(plainY)) * .6 + .004; float plainGlass = 0.;
if (vUv.x > 2500.) {
  vec2 c = fract(vUv); float frame = between(c.x, .25, .75, plainSoft.x) * between(c.y, .2, .8, plainSoft.y), ledge = between(c.y, .0, .035, plainSoft.y), bar = between(c.x, .488, .512, plainSoft.x) + between(c.y, .56, .58, plainSoft.y);
  plainGlass = between(c.x, .31, .69, plainSoft.x) * between(c.y, .24, .74, plainSoft.y) * (1. - min(1., bar)); diffuseColor.rgb *= 1. + .22 * frame + .14 * ledge; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .045, .055), plainGlass);
} else if (vUv.x > 5.) diffuseColor.rgb *= bricks(vUv, vec2(.32, .15), max(length(plainX), length(plainY)));`;
export const PLAIN_ROUGH = `
roughnessFactor = mix(roughnessFactor, .2, plainGlass);`;
export const PLAIN_LAMP = `
if (vUv.x < -5.) totalEmissiveRadiance += (.12 + .9 * dusk) * vec3(.85, .02, .02);
totalEmissiveRadiance += dusk * plainGlass * step(.7, dice(floor(vUv))) * vec3(1., .56, .22) * .45;`;
