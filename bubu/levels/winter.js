// Level pack "winter": one level built from a seed. No drawing and no game state here.
// The same seed always gives the same level. test-winter.cjs proves that it can be finished.
;(() => {
const SEED = 20261225

// mulberry32: small, integer-only, the same in every browser
function randomFrom(seed) {
  let state = seed >>> 0
  return () => {
    state = state + 0x6d2b79f5 >>> 0
    let value = Math.imul(state ^ state >>> 15, state | 1)
    value ^= value + Math.imul(value ^ value >>> 7, value | 61)
    return ((value ^ value >>> 14) >>> 0) / 4294967296
  }
}

const LOW = 420, HIGH = 340 // the camera shows shelves between these heights
// Four stages, each one harder: wider gaps, higher steps, faster snowballs.
const STAGES = [
  { gap: [60, 72], rise: 30, parts: ['field', 'planks', 'steps'] },
  { gap: [84, 98], rise: 40, parts: ['steps', 'pillars', 'planks'] },
  { gap: [106, 120], rise: 45, roll: 250, parts: ['snowball', 'field', 'pillars'] },
  { gap: [128, 142], rise: 35, roll: 190, parts: ['river', 'snowball', 'pillars', 'field'] },
]

function makeWinterLevel(seed = SEED) {
  const random = randomFrom(seed)
  const int = (from, to) => from + Math.floor(random() * (to - from + 1))
  const pick = list => list[int(0, list.length - 1)]
  const shuffle = list => {
    const result = list.slice()
    for (let i = result.length - 1; i > 0; i--) { const j = int(0, i); [result[i], result[j]] = [result[j], result[i]] }
    return result
  }
  const shelves = [], obstacles = [], treats = [], water = []
  let end = 0, y = LOW, stage = 0

  // A shelf is [x, y, width] like in the bakery, with extra properties.
  function add(gap, height, width, kind = 'snow', more) {
    y = height
    const shelf = Object.assign([end + gap, y, width], { kind, stage, solid: kind === 'snow' || kind === 'ice', ...more })
    end = shelf[0] + width
    shelves.push(shelf)
    return shelf
  }
  const gap = () => int(...STAGES[stage].gap)
  const nextHeight = () => Math.max(HIGH, Math.min(LOW, y + pick([-1, -.5, .5, 1]) * STAGES[stage].rise))
  const treat = (x, height) => treats.push({ x, y: height, shelf: shelves.length - 1 })

  const parts = {
    // Wide ground with one or two things to jump over.
    field() {
      const boxes = stage ? 2 : 1
      const [x, top, width] = add(gap(), nextHeight(), 350 + boxes * 175 + int(0, 40))
      for (let i = 0; i < boxes; i++) {
        const at = x + 200 + i * 180 + int(0, 20)
        obstacles.push({ x: at, y: top, kind: pick(['stump', 'snowman', 'logs']) })
        if (i === boxes - 1) treat(at + 8, top - 106)
      }
      treat(x + width - 60, top - 57)
    },
    // Ground with a wooden bridge above it: the lower way is shorter, the upper one has a treat.
    planks() {
      const [x, top] = add(gap(), LOW, 570 + int(0, 40))
      const from = x + 190 + int(0, 30)
      obstacles.push({ x: from + 75, y: top, kind: pick(['stump', 'logs']) })
      treat(from + 180, top - 40)
      const floor = end
      shelves.push(Object.assign([from, top - 80, 150], { kind: 'plank', stage, optional: true }))
      treat(from + 75, top - 80 - 57)
      end = floor
    },
    // Blocks without gaps: each one is a wall until you jump on it.
    steps() {
      const rise = STAGES[stage].rise
      add(gap(), LOW, 150 + int(0, 30))
      add(0, LOW - rise, 150 + int(0, 20))
      const [x, top, width] = add(0, LOW - rise * 2, 180 + int(0, 30))
      treat(x + width * .5, top - 57)
      if (random() < .5) add(0, LOW - rise, 240)
    },
    pillars() {
      for (let i = 0; i < 3; i++) {
        const before = shelves.findLast(shelf => !shelf.optional)
        const [x, top, width] = add(gap(), nextHeight(), 165 - stage * 8 + int(0, 12))
        if (i === 1) treat(x + width / 2, top - 57)
        else if (!before.swing) treats.push({ x: (before[0] + before[2] + x) / 2, y: Math.min(before[1], top) - 92, shelf: shelves.indexOf(before) })
      }
    },
    snowball() {
      const [x, top, width] = add(gap(), nextHeight(), 590 + int(0, 60), stage > 2 ? 'ice' : 'snow')
      obstacles.push({ x: x + 220, y: top, kind: 'snowball', swing: { from: x + 220, to: x + width - 180, period: STAGES[stage].roll, phase: random() } })
      treat(x + width - 60, top - 57)
    },
    // Ice floes drift from side to side. Wait on the shore for a good moment.
    river() {
      const from = end
      for (let i = 0; i < 3; i++) {
        const x = end + gap()
        const reach = 24 + int(0, 8)
        const floe = add(x - end, LOW, 150, 'floe', { swing: { from: x - reach, to: x + reach, period: int(230, 280), phase: random() } })
        if (i === 1) treats.push({ x: x + 75, y: LOW - 57, shelf: shelves.indexOf(floe) })
      }
      add(gap(), LOW, 300)
      water.push([from, shelves.at(-1)[0]])
    },
  }

  add(0, LOW, 420)
  treat(300, LOW - 57)
  STAGES.forEach((settings, index) => {
    stage = index
    for (const name of shuffle(settings.parts)) parts[name]()
  })
  add(gap(), LOW, 480)
  treat(shelves.at(-1)[0] + 250, LOW - 57)
  return { seed, shelves, obstacles, treats, water }
}

// Where a drifting floe or a rolling snowball is at a given step.
const swingAt = ({ from, to, period, phase }, step) => from + (to - from) * (1 - Math.cos((step / period + phase) * 2 * Math.PI)) / 2

globalThis.winterPack = { SEED, stages: STAGES.length, makeWinterLevel, swingAt }
})()
