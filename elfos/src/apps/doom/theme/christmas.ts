/**
 * Christmas reskin of Doom 95.
 *   walls    : workshop brick · ice block · candy-cane stripe · wreath exit
 *   enemies  : Grinch gremlin · evil snowman
 *   weapon   : candy-cane blaster
 *   pickups  : present (ammo) · cocoa (health)
 *
 * Wall textures are written straight into typed arrays (sampled during the cast).
 * Sprites use a real 2D context (curved shapes are far easier with path fills); they're
 * rasterized to typed arrays once at load, never per frame.
 */
import { rgb } from '../engine/types'
import { sfx } from '../../../lib/sfx'
import type { EnemyRecipe, SpriteDraw, Theme, WallRecipe } from './theme'

// ---- wall recipes ---------------------------------------------------------

const put = (out: Uint32Array, size: number, x: number, y: number, c: number) => {
  out[y * size + x] = c
}

/** Red workshop brick with mortar grid + per-pixel grime. */
const brick: WallRecipe = (out, size, rng) => {
  const brickH = size / 4
  const brickW = size / 2
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / brickH)
    const offset = row % 2 ? brickW / 2 : 0
    for (let x = 0; x < size; x++) {
      const bx = (x + offset) % brickW
      const mortar = y % brickH < 2 || bx < 2
      const n = 1 - rng() * 0.22
      let r = 150, g = 42, b = 48
      if (mortar) { r = 226; g = 226; b = 232 } // snowy mortar
      put(out, size, x, y, rgb(r * n, g * n, b * n))
    }
  }
}

/** Pale blue ice with diagonal cracks + specular sparkle. */
const ice: WallRecipe = (out, size, rng) => {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grad = 0.8 + (y / size) * 0.2
      let r = 150 * grad, g = 200 * grad, b = 235 * grad
      if ((x + y) % 23 < 2 || (x - y + size) % 29 < 2) { r += 40; g += 30; b += 20 } // cracks
      if (rng() > 0.985) { r = g = b = 255 } // sparkle
      put(out, size, x, y, rgb(Math.min(255, r), Math.min(255, g), Math.min(255, b)))
    }
  }
}

/** Diagonal red/white candy-cane stripes. */
const candy: WallRecipe = (out, size) => {
  const band = size / 8
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const stripe = Math.floor(((x + y) % (band * 2)) / band)
      const red = stripe === 0
      put(out, size, x, y, red ? rgb(201, 36, 48) : rgb(244, 244, 248))
    }
  }
}

/** Green wreath "exit" portal with a golden glow and red berries. */
const wreath: WallRecipe = (out, size, rng) => {
  const cx = size / 2, cy = size / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - cx, y - cy)
      let c: number
      if (d > size * 0.26 && d < size * 0.44) {
        const n = 0.7 + rng() * 0.3
        c = rng() > 0.9 ? rgb(214, 40, 40) : rgb(28 * n + 20, 110 * n, 44 * n) // foliage + berries
      } else if (d <= size * 0.26) {
        c = rgb(255, 214, 92) // golden core glow
      } else {
        c = rgb(18, 40, 24)
      }
      put(out, size, x, y, c)
    }
  }
}

/** Vertical-panelled gift-vault door with a golden wreath handle (texId doorTex). */
const doorTex: WallRecipe = (out, size) => {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // red panels split by a central gold seam + edge frame
      const panel = x < size * 0.5 ? 0 : 1
      let r = 170, g = 40, b = 48
      const seam = Math.abs(x - size / 2) < 2 || x < 2 || x > size - 3 || y < 2 || y > size - 3
      const inset = (y % (size / 4)) < 3
      if (seam) { r = 255; g = 206; b = 92 }
      else if (inset) { r = 120; g = 28; b = 34 }
      else if (panel === 1) { r = 150; g = 36; b = 44 }
      put(out, size, x, y, rgb(r, g, b))
    }
  }
  // gold handle knob near the seam
  const cx = Math.floor(size * 0.5), cy = Math.floor(size * 0.5)
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
    if (x * x + y * y <= 9) put(out, size, cx + x, cy + y, rgb(255, 214, 92))
  }
}

/** Cozy log-cabin wall — warm timber planks (Santa's house). */
const cabin: WallRecipe = (out, size, rng) => {
  for (let y = 0; y < size; y++) {
    const plank = Math.floor(y / (size / 6))
    for (let x = 0; x < size; x++) {
      const seam = y % (size / 6) < 2
      const n = 1 - rng() * 0.16
      let r = 120, g = 78, b = 44
      if (plank % 2) { r = 134; g = 88; b = 50 }
      if (seam) { r = 70; g = 44; b = 24 }
      put(out, size, x, y, rgb(r * n, g * n, b * n))
    }
  }
}

/** Fireplace wall — stone hearth with a warm glowing fire. */
const hearth: WallRecipe = (out, size, rng) => {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = 0.85 + rng() * 0.15
      let r = 92 * n, g = 92 * n, b = 100 * n // grey stone
      // central arched fire opening
      const inOpening = x > size * 0.3 && x < size * 0.7 && y > size * 0.45
      if (inOpening) {
        const flick = 0.7 + rng() * 0.3
        r = 255 * flick; g = (120 + rng() * 80) * flick; b = 30 * flick // fire
      }
      put(out, size, x, y, rgb(Math.min(255, r), Math.min(255, g), Math.min(255, b)))
    }
  }
}

// ---- sprite helpers -------------------------------------------------------

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

// ---- Grinch gremlin -------------------------------------------------------

function gremlin(tint: string, mouth: 'snarl' | 'wide', lean: number): SpriteDraw {
  return (ctx, w, h) => {
    const cx = w / 2 + lean
    // body
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.ellipse(cx, h * 0.62, w * 0.26, h * 0.3, 0, 0, Math.PI * 2)
    ctx.fill()
    // head
    circle(ctx, cx, h * 0.32, w * 0.2, tint)
    // ears (pointy)
    ctx.beginPath()
    ctx.moveTo(cx - w * 0.2, h * 0.26)
    ctx.lineTo(cx - w * 0.34, h * 0.12)
    ctx.lineTo(cx - w * 0.08, h * 0.24)
    ctx.moveTo(cx + w * 0.2, h * 0.26)
    ctx.lineTo(cx + w * 0.34, h * 0.12)
    ctx.lineTo(cx + w * 0.08, h * 0.24)
    ctx.fillStyle = tint
    ctx.fill()
    // eyes
    circle(ctx, cx - w * 0.08, h * 0.3, w * 0.04, '#ffd23c')
    circle(ctx, cx + w * 0.08, h * 0.3, w * 0.04, '#ffd23c')
    circle(ctx, cx - w * 0.08, h * 0.3, w * 0.018, '#200')
    circle(ctx, cx + w * 0.08, h * 0.3, w * 0.018, '#200')
    // mouth
    ctx.strokeStyle = '#2a0b0b'
    ctx.lineWidth = Math.max(2, w * 0.03)
    ctx.beginPath()
    if (mouth === 'snarl') { ctx.moveTo(cx - w * 0.1, h * 0.4); ctx.lineTo(cx + w * 0.1, h * 0.38) }
    else { ctx.arc(cx, h * 0.38, w * 0.09, 0, Math.PI) }
    ctx.stroke()
    // feet
    ctx.fillStyle = '#163a1f'
    ctx.fillRect(cx - w * 0.2, h * 0.88, w * 0.14, h * 0.08)
    ctx.fillRect(cx + w * 0.06, h * 0.88, w * 0.14, h * 0.08)
  }
}

// ---- evil snowman ---------------------------------------------------------

function snowman(angry: boolean, squash: number): SpriteDraw {
  return (ctx, w, h) => {
    const cx = w / 2
    const s = 1 - squash
    circle(ctx, cx, h * (0.78 + squash * 0.05), w * 0.3, '#f2f6ff')
    circle(ctx, cx, h * (0.5 + squash * 0.03), w * 0.24 * s + w * 0.24 * (1 - s), '#f2f6ff')
    circle(ctx, cx, h * 0.26, w * 0.18, '#f2f6ff')
    // coal eyes / mouth
    const eyeY = h * (angry ? 0.24 : 0.25)
    circle(ctx, cx - w * 0.07, eyeY, w * 0.028, '#111')
    circle(ctx, cx + w * 0.07, eyeY, w * 0.028, '#111')
    // angry brows
    if (angry) {
      ctx.strokeStyle = '#111'
      ctx.lineWidth = Math.max(2, w * 0.03)
      ctx.beginPath()
      ctx.moveTo(cx - w * 0.12, h * 0.19); ctx.lineTo(cx - w * 0.03, h * 0.23)
      ctx.moveTo(cx + w * 0.12, h * 0.19); ctx.lineTo(cx + w * 0.03, h * 0.23)
      ctx.stroke()
    }
    // carrot nose
    ctx.fillStyle = '#ff7a1a'
    ctx.beginPath()
    ctx.moveTo(cx, h * 0.28)
    ctx.lineTo(cx + w * 0.16, h * 0.3)
    ctx.lineTo(cx, h * 0.32)
    ctx.fill()
    // scarf
    ctx.fillStyle = '#c92430'
    ctx.fillRect(cx - w * 0.19, h * 0.34, w * 0.38, h * 0.05)
    // buttons
    for (let i = 0; i < 3; i++) circle(ctx, cx, h * (0.46 + i * 0.07), w * 0.02, '#111')
  }
}

// ---- pickups & weapon -----------------------------------------------------

const present: SpriteDraw = (ctx, w, h) => {
  ctx.fillStyle = '#2e9e6a'
  ctx.fillRect(w * 0.3, h * 0.45, w * 0.4, h * 0.4)
  ctx.fillStyle = '#ffd23c'
  ctx.fillRect(w * 0.46, h * 0.45, w * 0.08, h * 0.4)
  ctx.fillRect(w * 0.3, h * 0.6, w * 0.4, h * 0.08)
  // bow
  circle(ctx, w * 0.44, h * 0.44, w * 0.06, '#ffd23c')
  circle(ctx, w * 0.56, h * 0.44, w * 0.06, '#ffd23c')
}

const cocoa: SpriteDraw = (ctx, w, h) => {
  ctx.fillStyle = '#e8e2d0'
  ctx.fillRect(w * 0.34, h * 0.5, w * 0.3, h * 0.32)
  ctx.fillStyle = '#5a2d16'
  ctx.fillRect(w * 0.36, h * 0.52, w * 0.26, h * 0.1)
  // marshmallows
  circle(ctx, w * 0.43, h * 0.53, w * 0.03, '#fff')
  circle(ctx, w * 0.5, h * 0.52, w * 0.03, '#fff')
  circle(ctx, w * 0.57, h * 0.53, w * 0.03, '#fff')
  // handle
  ctx.strokeStyle = '#e8e2d0'
  ctx.lineWidth = Math.max(3, w * 0.04)
  ctx.beginPath()
  ctx.arc(w * 0.66, h * 0.64, w * 0.07, -Math.PI / 2, Math.PI / 2)
  ctx.stroke()
  // steam
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = Math.max(2, w * 0.02)
  ctx.beginPath()
  ctx.moveTo(w * 0.46, h * 0.48); ctx.quadraticCurveTo(w * 0.5, h * 0.42, w * 0.46, h * 0.36)
  ctx.stroke()
}

/** The candy-cane blaster, drawn bottom-center (first-person weapon). */
function blaster(flash: number): SpriteDraw {
  return (ctx, w, h) => {
    const bx = w * 0.62
    // hook/stock
    ctx.strokeStyle = '#c92430'
    ctx.lineWidth = w * 0.09
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(bx, h)
    ctx.lineTo(bx, h * 0.55)
    ctx.arc(bx - w * 0.1, h * 0.55, w * 0.1, 0, Math.PI, true)
    ctx.stroke()
    // white stripes along the cane
    ctx.strokeStyle = '#f4f4f8'
    ctx.lineWidth = w * 0.03
    for (let i = 0; i < 6; i++) {
      const y = h - i * h * 0.08
      ctx.beginPath(); ctx.moveTo(bx - w * 0.045, y); ctx.lineTo(bx + w * 0.045, y - h * 0.02); ctx.stroke()
    }
    // muzzle (the hook tip points left-up)
    const mx = bx - w * 0.2, my = h * 0.5
    if (flash > 0) {
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, w * 0.22 * flash)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(0.4, 'rgba(120,200,255,0.8)')
      g.addColorStop(1, 'rgba(120,200,255,0)')
      ctx.fillStyle = g
      circle(ctx, mx, my, w * 0.22 * flash, '')
      ctx.fill()
    }
  }
}

/** Snowball scattergun — a stubby frosted barrel firing a 3-pellet spread. */
function scattergun(flash: number): SpriteDraw {
  return (ctx, w, h) => {
    const bx = w * 0.6
    // twin frosted barrels
    ctx.fillStyle = '#bfe3ff'
    ctx.fillRect(bx - w * 0.1, h * 0.5, w * 0.08, h * 0.5)
    ctx.fillRect(bx + w * 0.02, h * 0.5, w * 0.08, h * 0.5)
    // snowy stock
    ctx.fillStyle = '#f2f6ff'
    ctx.fillRect(bx - w * 0.14, h * 0.78, w * 0.3, h * 0.22)
    ctx.strokeStyle = '#8fb8d8'
    ctx.lineWidth = w * 0.015
    ctx.strokeRect(bx - w * 0.14, h * 0.78, w * 0.3, h * 0.22)
    if (flash > 0) {
      for (const mx of [bx - w * 0.06, bx + w * 0.06]) {
        const g = ctx.createRadialGradient(mx, h * 0.48, 0, mx, h * 0.48, w * 0.18 * flash)
        g.addColorStop(0, 'rgba(255,255,255,0.95)')
        g.addColorStop(1, 'rgba(160,220,255,0)')
        ctx.fillStyle = g
        circle(ctx, mx, h * 0.48, w * 0.18 * flash, '')
        ctx.fill()
      }
    }
  }
}

/** Tinsel chaingun — a spinning multi-barrel wrapped in glittering tinsel. */
function chaingun(flash: number): SpriteDraw {
  return (ctx, w, h) => {
    const bx = w * 0.58
    // barrel cluster
    ctx.fillStyle = '#c9a227'
    for (let i = 0; i < 4; i++) ctx.fillRect(bx - w * 0.14 + i * w * 0.07, h * 0.52, w * 0.045, h * 0.46)
    // tinsel wrap
    ctx.strokeStyle = '#4de0c5'
    ctx.lineWidth = w * 0.03
    for (let i = 0; i < 5; i++) {
      const y = h * 0.6 + i * h * 0.08
      ctx.beginPath(); ctx.moveTo(bx - w * 0.16, y); ctx.lineTo(bx + w * 0.16, y - h * 0.02); ctx.stroke()
    }
    // body
    ctx.fillStyle = '#7a1f1f'
    ctx.fillRect(bx - w * 0.18, h * 0.82, w * 0.4, h * 0.18)
    if (flash > 0) {
      const g = ctx.createRadialGradient(bx, h * 0.5, 0, bx, h * 0.5, w * 0.24 * flash)
      g.addColorStop(0, 'rgba(255,240,180,0.95)')
      g.addColorStop(1, 'rgba(255,200,60,0)')
      ctx.fillStyle = g
      circle(ctx, bx, h * 0.5, w * 0.24 * flash, '')
      ctx.fill()
    }
  }
}

/** Gift-bomb launcher — a wide festive tube lobbing wrapped presents. */
function launcher(flash: number): SpriteDraw {
  return (ctx, w, h) => {
    const bx = w * 0.58
    // wide tube
    ctx.fillStyle = '#2e9e6a'
    ctx.fillRect(bx - w * 0.16, h * 0.55, w * 0.34, h * 0.45)
    // gold rings
    ctx.fillStyle = '#ffd23c'
    ctx.fillRect(bx - w * 0.16, h * 0.6, w * 0.34, h * 0.04)
    ctx.fillRect(bx - w * 0.16, h * 0.72, w * 0.34, h * 0.04)
    // muzzle ring
    ctx.strokeStyle = '#c92430'
    ctx.lineWidth = w * 0.03
    ctx.beginPath(); ctx.ellipse(bx + w * 0.01, h * 0.55, w * 0.17, h * 0.05, 0, 0, Math.PI * 2); ctx.stroke()
    if (flash > 0) {
      const g = ctx.createRadialGradient(bx, h * 0.5, 0, bx, h * 0.5, w * 0.3 * flash)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(0.4, 'rgba(255,120,80,0.8)')
      g.addColorStop(1, 'rgba(255,120,80,0)')
      ctx.fillStyle = g
      circle(ctx, bx, h * 0.5, w * 0.3 * flash, '')
      ctx.fill()
    }
  }
}

// ---- assemble -------------------------------------------------------------

const gremlinRecipe: EnemyRecipe = {
  health: 40, speed: 1.5, damage: 7, scale: 0.9,
  idle: [gremlin('#2f8f3f', 'snarl', 0), gremlin('#2f8f3f', 'snarl', 1.5)],
  hurt: [gremlin('#8fd08f', 'wide', 0)],
  dying: [gremlin('#2f8f3f', 'wide', 0), gremlin('#2f8f3f', 'wide', 4), gremlin('#1c5a26', 'wide', 8)],
}

const snowmanRecipe: EnemyRecipe = {
  health: 70, speed: 1.0, damage: 11, scale: 1.05,
  idle: [snowman(true, 0), snowman(true, 0.04)],
  hurt: [snowman(false, 0.1)],
  dying: [snowman(true, 0.2), snowman(true, 0.4), snowman(false, 0.7)],
}

export const christmas: Theme = {
  title: 'Sleigh Doom',
  palette: {
    ceiling: rgb(28, 24, 46), // night-sky indigo
    floor: rgb(60, 48, 40), // workshop timber
    damage: [220, 40, 40],
  },
  // texIds (1-based): 1 brick · 2 ice · 3 candy · 4 wreath(exit) · 5 door · 6 cabin · 7 hearth
  walls: [brick, ice, candy, wreath, doorTex, cabin, hearth],
  enemies: [gremlinRecipe, snowmanRecipe],
  pickups: { ammo: present, health: cocoa },
  weapons: [
    {
      name: 'Candy-Cane Blaster', slot: 1, kind: 'single', ammo: 'candy', damage: 25, cooldownMs: 220, auto: false, scale: 1,
      idle: blaster(0), fire: [blaster(1), blaster(0.6), blaster(0.3)],
      sfx: { fire: () => sfx.snowball(), empty: () => sfx.pop() },
    },
    {
      name: 'Snowball Scattergun', slot: 2, kind: 'spread', ammo: 'snow', damage: 18, cooldownMs: 650, auto: false, pellets: 3, spread: 0.12, scale: 1,
      idle: scattergun(0), fire: [scattergun(1), scattergun(0.5)],
      sfx: { fire: () => sfx.whoosh(), empty: () => sfx.pop() },
    },
    {
      name: 'Tinsel Chaingun', slot: 3, kind: 'auto', ammo: 'tinsel', damage: 12, cooldownMs: 90, auto: true, scale: 1,
      idle: chaingun(0), fire: [chaingun(1), chaingun(0.5)],
      sfx: { fire: () => sfx.zap(), empty: () => sfx.pop() },
    },
    {
      name: 'Gift-Bomb Launcher', slot: 4, kind: 'splash', ammo: 'gift', damage: 60, cooldownMs: 900, auto: false, splashRadius: 2.2, scale: 1,
      idle: launcher(0), fire: [launcher(1), launcher(0.6), launcher(0.3)],
      sfx: { fire: () => sfx.shake(), empty: () => sfx.pop() },
    },
  ],
  labels: { ammo: 'PRESENTS', health: 'SPIRIT', armor: 'FROST' },
  sfx: {
    hurt: () => sfx.thud(),
    kill: () => sfx.wrap(),
    pickup: () => sfx.open(),
    win: () => sfx.jingle(),
    lose: () => sfx.alarm(),
    doorOpen: () => sfx.whoosh(),
    doorClose: () => sfx.close(),
  },
}

export const THEME = christmas
