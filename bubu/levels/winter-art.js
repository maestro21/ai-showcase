// Pictures of the winter pack, all drawn by code. Every function gets the canvas context first.
globalThis.winterArt = (() => {
const INK = '#26335c'
const layerOf = (width, height, paint, alpha = true) => {
  const layer = document.createElement('canvas')
  layer.width = Math.ceil(width); layer.height = Math.ceil(height)
  paint(layer.getContext('2d', { alpha }))
  return layer
}
// Detailed pictures are painted once and reused, the oldest ones are forgotten.
const sprites = new Map()
function sprite(g, name, x, y, width, height, paint) {
  const scale = Math.ceil(g.getTransform().a * 2) / 2, key = name + '@' + scale
  let layer = sprites.get(key)
  if (layer) sprites.delete(key)
  else layer = layerOf(width * scale, height * scale, g => { g.scale(scale, scale); paint(g) })
  sprites.set(key, layer)
  if (sprites.size > 60) sprites.delete(sprites.keys().next().value)
  g.drawImage(layer, x, y, layer.width / scale, layer.height / scale)
}
// Fixed scatter for stars, trees and snowflakes.
const scatter = index => { const value = Math.sin(index * 127.1 + 11.7) * 43758.5453; return value - Math.floor(value) }
function shape(g, points, fill, line = 2.4) {
  g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.closePath()
  g.fillStyle = fill; g.fill()
  if (line) { g.lineWidth = line; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke() }
}
function round(g, x, y, width, height, radius, fill, line = 2.4) {
  g.beginPath(); g.roundRect(x, y, width, height, radius); g.fillStyle = fill; g.fill()
  if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke() }
}
function ball(g, x, y, radius, fill, line = 2.4) {
  g.beginPath(); g.arc(x, y, radius, 0, 7); g.fillStyle = fill; g.fill()
  if (line) { g.lineWidth = line; g.strokeStyle = INK; g.stroke() }
}
function pine(g, x, base, height, green, snow, line = 0) {
  shape(g, [[x - height * .05, base], [x - height * .05, base - height * .2], [x + height * .05, base - height * .2], [x + height * .05, base]], '#5b4350', line)
  for (const [from, to, half] of [[.12, .56, .31], [.36, .78, .24], [.6, 1, .16]]) {
    const low = base - height * from, top = base - height * to
    shape(g, [[x, top], [x + height * half, low], [x - height * half, low]], green, line)
    if (snow) shape(g, [[x, top], [x + height * half * .5, top + (low - top) * .5], [x + height * half * .16, top + (low - top) * .4], [x - height * half * .1, top + (low - top) * .56], [x - height * half * .45, top + (low - top) * .45]], snow, 0)
  }
}
function cottage(g, x, base, size) {
  round(g, x, base - size * .6, size, size * .6, 3, '#7a4b57', 0)
  shape(g, [[x - size * .12, base - size * .56], [x + size * .5, base - size * 1.02], [x + size * 1.12, base - size * .56]], '#eef5ff', 0)
  round(g, x + size * .72, base - size * 1.08, size * .14, size * .3, 1, '#7a4b57', 0)
  for (const dx of [.16, .6]) {
    round(g, x + size * dx, base - size * .42, size * .24, size * .22, 2, '#ffd678', 0)
    g.fillStyle = '#7a4b57'; g.fillRect(x + size * (dx + .11), base - size * .42, size * .02, size * .22)
  }
}

let layers = {}
// Painted once per canvas size: one solid picture for everything far away and a band with the near forest.
// More or larger see-through layers cost a slow phone half of its frames.
function backdrop(g, canvas, screenW, screenH, progress) {
  const key = canvas.width + 'x' + canvas.height
  const scale = canvas.width / screenW
  if (layers.key !== key) {
    const strip = (share, top, paint, alpha) => layerOf(canvas.width * share, canvas.height - Math.floor(top * scale), g => { g.scale(scale, scale); g.translate(0, -Math.floor(top * scale) / scale); paint(g, screenW * share) }, alpha)
    const hill = (g, width, base, wave, color) => {
      g.beginPath(); g.moveTo(0, screenH)
      for (let x = 0; x <= width + 20; x += 20) g.lineTo(x, base + Math.sin(x / 130) * wave + Math.sin(x / 57 + 2) * wave * .35)
      g.lineTo(width, screenH); g.fillStyle = color; g.fill()
    }
    const far = strip(1.2, 0, (g, width) => {
      const light = g.createLinearGradient(0, 0, 0, screenH)
      light.addColorStop(0, '#1b2a5c'); light.addColorStop(.5, '#44619f'); light.addColorStop(.82, '#c89fc0'); light.addColorStop(1, '#f2c3b8')
      g.fillStyle = light; g.fillRect(0, 0, width, screenH)
      for (let i = 0; i < 70; i++) ball(g, scatter(i) * width, scatter(i + 99) * screenH * .5, .8 + scatter(i + 7) * 1.3, '#fff6d8', 0)
      const moonX = screenW * .8, moonY = Math.max(100, screenH * .24)
      ball(g, moonX, moonY, 62, '#fff3c81c', 0); ball(g, moonX, moonY, 46, '#fff3c830', 0); ball(g, moonX, moonY, 32, '#fff3cf', 0)
      ball(g, moonX - 9, moonY - 6, 6, '#f1dfae', 0); ball(g, moonX + 10, moonY + 9, 4, '#f1dfae', 0)
      for (let x = -80, i = 0; x < width; x += 150, i++) {
        const top = screenH * (.42 + scatter(i + 3) * .14)
        shape(g, [[x, screenH], [x + 130, top], [x + 270, screenH]], '#6f82b8', 0)
        shape(g, [[x + 130, top], [x + 154, top + 44], [x + 138, top + 34], [x + 124, top + 48], [x + 108, top + 40]], '#dfe8fa', 0)
      }
      hill(g, width, screenH * .74, 16, '#8fa3d0')
      for (let i = 0; i < width / 34; i++) pine(g, i * 34 + scatter(i) * 20, screenH * .77, 34 + scatter(i + 40) * 26, '#5d77a9')
    }, false)
    const base = screenH * .86, nearTop = base - 124
    const near = strip(1.9, nearTop, (g, width) => {
      for (let i = 0; i < width / 88; i++) {
        const x = 30 + i * 88 + scatter(i + 20) * 34
        if (i % 6 === 2) cottage(g, x - 30, base + 10, 62)
        else pine(g, x, base + 12, 78 + scatter(i + 60) * 54, '#3f6a86', '#cfe0f5')
      }
      hill(g, width, base, 9, '#a9bce0')
    })
    layers = { key, far, near }
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0)
  for (const layer of [layers.far, layers.near]) g.drawImage(layer, Math.round((canvas.width - layer.width) * progress), canvas.height - layer.height)
  g.restore()
}

function snowCap(g, x, y, width) {
  g.beginPath(); g.moveTo(x - 3, y + 8); g.quadraticCurveTo(x - 3, y - 2, x + 9, y - 2)
  g.lineTo(x + width - 9, y - 2); g.quadraticCurveTo(x + width + 3, y - 2, x + width + 3, y + 8)
  const count = Math.max(2, Math.round(width / 30)), step = (width + 6) / count
  for (let i = 0; i < count; i++) {
    const right = x + width + 3 - i * step
    g.quadraticCurveTo(right - step / 2, y + 14 + scatter(i + Math.round(width)) * 14, right - step, y + 8)
  }
  g.closePath(); g.fillStyle = '#fbfdff'; g.fill()
  g.lineWidth = 2.4; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke()
}
function shelf(g, [x, y, width], kind, bottom) {
  if (kind === 'floe' || kind === 'plank') return sprite(g, kind + width, x - 5, y - 5, width + 10, 50, g => shelfBody(g, 5, 5, width, kind))
  return shelfBody(g, x, y, width, kind, bottom)
}
function shelfBody(g, x, y, width, kind, bottom) {
  if (kind === 'snow' || kind === 'ice') {
    const ice = kind === 'ice'
    g.fillStyle = INK; g.fillRect(x - 1.2, y + 5, width + 2.4, bottom - y)
    g.fillStyle = ice ? '#8cc7e6' : '#7387b9'; g.fillRect(x + 1.2, y + 5, width - 2.4, bottom - y)
    for (let i = 0; i < width / 62 - 1; i++) {
      const left = x + 14 + i * 62, top = y + 34 + i % 2 * 24
      if (ice) shape(g, [[left, top + 20], [left + 16, top], [left + 24, top], [left + 8, top + 20]], '#c5e9f8', 0)
      else { g.fillStyle = '#8a9dca'; g.fillRect(left, top, 34, 14) }
    }
    if (!ice) return sprite(g, 'cap' + width, x - 6, y - 5, width + 12, 34, g => snowCap(g, 6, 5, width))
    round(g, x - 2, y - 1, width + 4, 13, 6, '#e4f8ff')
    g.lineWidth = 2; g.strokeStyle = '#8cc7e6'; g.beginPath()
    for (let left = x + 26; left < x + width - 30; left += 74) { g.moveTo(left, y + 7); g.lineTo(left + 22, y + 7) }
    return g.stroke()
  }
  if (kind === 'floe') {
    shape(g, [[x + 3, y + 2], [x + width - 3, y + 2], [x + width - 16, y + 24], [x + width * .6, y + 32], [x + 18, y + 24]], '#8cc7e6')
    return round(g, x, y - 1, width, 13, 6, '#f1fbff')
  }
  round(g, x, y + 2, width, 16, 4, '#a9704f')
  g.lineWidth = 1.6; g.strokeStyle = '#7d4d3c'; g.beginPath(); g.moveTo(x + 10, y + 13); g.lineTo(x + width - 10, y + 13); g.stroke()
  // A string of lights under the bridge.
  g.strokeStyle = INK; g.beginPath(); g.moveTo(x + 6, y + 18); g.quadraticCurveTo(x + width / 2, y + 42, x + width - 6, y + 18); g.stroke()
  for (let i = 1; i < 7; i++) {
    const part = i / 7
    ball(g, x + 6 + (width - 12) * part, y + 21 + 48 * part * (1 - part), 3.6, ['#ffd24d', '#f27c7c', '#7fd6a2'][i % 3], 1.2)
  }
  round(g, x - 2, y - 2, width + 4, 8, 4, '#fbfdff', 2)
}
// A gap gets darker towards the bottom, so it never looks like ground.
function pit(g, from, to, top, bottom) {
  if (to - from < 2) return // the blocks touch
  sprite(g, 'pit' + Math.round(to - from), from, top - 26, Math.round(to - from), 67, g => {
    const shade = g.createLinearGradient(0, 0, 0, 66)
    shade.addColorStop(0, '#1b2a5c00'); shade.addColorStop(.6, '#1b2a5cd0'); shade.addColorStop(1, '#141f47')
    g.fillStyle = shade; g.fillRect(0, 0, 999, 67)
  })
  g.fillStyle = '#141f47'; g.fillRect(from, top + 40, to - from, bottom - top)
}
function water(g, from, to, bottom, t) {
  const top = 446
  g.beginPath(); g.moveTo(from, bottom + 20)
  for (let x = from; x < to; x += 12) g.lineTo(x, top + Math.sin(x * .05 + t * .04) * 3)
  g.lineTo(to, top); g.lineTo(to, bottom + 20)
  g.fillStyle = '#2d5a94'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = '#a9d8f2'; g.stroke()
}
function obstacle(g, { x, y, kind }) {
  if (kind === 'snowball') {
    ball(g, x, y - 17, 17, '#f5faff')
    g.save(); g.translate(x, y - 17); g.rotate(x / 17)
    g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = '#9db7de'; g.beginPath()
    g.arc(0, 0, 10, .2, 1.5); g.moveTo(-9, -3); g.arc(0, 0, 9.5, 3.5, 4.6); g.stroke(); g.restore()
  } else if (kind === 'snowman') {
    ball(g, x, y - 12, 13, '#fbfdff'); ball(g, x, y - 30, 9, '#fbfdff')
    round(g, x - 9, y - 26, 18, 5, 2, '#e2606b', 1.6)
    ball(g, x - 3, y - 33, 1.4, INK, 0); ball(g, x + 3, y - 33, 1.4, INK, 0)
    shape(g, [[x - 1, y - 31], [x - 9, y - 29], [x - 1, y - 28]], '#f39a45', 1)
    round(g, x - 7, y - 44, 14, 7, 2, '#5b6fa8', 1.8)
  } else if (kind === 'logs') {
    for (const [dx, dy] of [[-10, -9], [10, -9], [0, -23]]) { ball(g, x + dx, y + dy, 9.5, '#a9704f'); ball(g, x + dx, y + dy, 4.5, '#dba877', 0) }
    round(g, x - 9, y - 34, 18, 6, 3, '#fbfdff', 1.8)
  } else {
    shape(g, [[x - 18, y - 1], [x - 13, y - 26], [x + 13, y - 26], [x + 18, y - 1]], '#8f5f4b')
    g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - 5, y - 6); g.lineTo(x - 4, y - 17); g.moveTo(x + 6, y - 5); g.lineTo(x + 5, y - 13); g.stroke()
    round(g, x - 16, y - 32, 32, 10, 5, '#fbfdff')
  }
}
// Gingerbread heart, candy cane, mug of cocoa.
const treat = (g, x, y, type) => sprite(g, 'treat' + type, x - 32, y - 32, 64, 64, g => paintTreat(g, 32, 32, type))
function paintTreat(g, x, y, type) {
  g.save(); g.translate(x, y); g.lineJoin = g.lineCap = 'round'
  if (type === 0) {
    const heart = size => { g.beginPath(); g.moveTo(0, 20 * size); g.bezierCurveTo(-34 * size, -4 * size, -18 * size, -28 * size, 0, -11 * size); g.bezierCurveTo(18 * size, -28 * size, 34 * size, -4 * size, 0, 20 * size) }
    heart(1.1); g.fillStyle = '#c17a45'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = '#4a2a22'; g.stroke()
    heart(.78); g.lineWidth = 2.2; g.strokeStyle = '#fff6e6'; g.stroke()
    ball(g, -6, -4, 2.6, '#f27c7c', 0); ball(g, 6, -4, 2.6, '#7fd6a2', 0); ball(g, 0, 5, 2.6, '#ffd24d', 0)
  } else if (type === 1) {
    g.rotate(.18)
    const cane = () => { g.beginPath(); g.moveTo(-5, 23); g.lineTo(-5, -9); g.arc(4, -9, 9, Math.PI, 0) }
    cane(); g.lineWidth = 14; g.strokeStyle = '#4a2a22'; g.stroke()
    cane(); g.lineWidth = 9.5; g.strokeStyle = '#fffaf2'; g.stroke()
    g.setLineDash([5, 9]); g.lineCap = 'butt'; cane(); g.strokeStyle = '#e2505e'; g.stroke()
  } else {
    g.lineWidth = 7.5; g.strokeStyle = '#4a2a22'; g.beginPath(); g.arc(17, 3, 8, -1.4, 1.5); g.stroke()
    g.lineWidth = 3; g.strokeStyle = '#e2606b'; g.stroke()
    g.strokeStyle = '#4a2a22'; g.lineWidth = 2.6; g.fillStyle = '#e2606b'; g.beginPath(); g.roundRect(-18, -12, 34, 32, [3, 3, 11, 11]); g.fill(); g.stroke()
    for (const [dx, dy] of [[-10, -14], [0, -17], [9, -14]]) { g.fillStyle = '#fffaf2'; g.beginPath(); g.roundRect(dx - 6, dy - 5, 12, 11, 4); g.fill(); g.lineWidth = 2; g.stroke() }
    g.fillStyle = '#fffaf2'; g.fillRect(-16, 3, 30, 4)
  }
  g.restore()
}
function tree(g, x, y, t) {
  pine(g, x, y, 152, '#3f8f6d', '#fbfdff', 2.4)
  ;[[-24, -34], [4, -30], [28, -36], [-14, -66], [16, -70], [0, -100]].forEach(([dx, dy], i) =>
    ball(g, x + dx, y + dy, 5 + Math.sin(t * .08 + i * 2) * .8, ['#ffd24d', '#f27c7c', '#9fd8ff'][i % 3], 1.6))
  const points = []
  for (let i = 0; i < 10; i++) { const reach = i % 2 ? 5.5 : 13; points.push([x + Math.sin(i * Math.PI / 5) * reach, y - 155 - Math.cos(i * Math.PI / 5) * reach]) }
  shape(g, points, '#ffd24d', 2)
}
function snowfall(g, screenW, screenH, cam, t) {
  g.fillStyle = '#ffffffc0'; g.beginPath()
  for (let i = 0; i < 32; i++) {
    const depth = .5 + scatter(i) * .9
    const drift = scatter(i + 50) * screenW + Math.sin(t * .012 + i) * 24 - cam * depth * .5
    const x = (drift % screenW + screenW) % screenW, y = (scatter(i + 80) * screenH + t * depth) % screenH
    const radius = 1 + depth * 1.3
    g.moveTo(x + radius, y); g.arc(x, y, radius, 0, 7)
  }
  g.fill()
}
return { backdrop, shelf, pit, water, obstacle, treat, tree, snowfall, trail: '#eaf3ff' }
})()
