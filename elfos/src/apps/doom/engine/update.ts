/**
 * Game orchestration: build initial state, and advance one frame (input → movement →
 * AI → combat → pickups → win/lose). Kept React-free; the component drives it via rAF.
 */
import { fireWeapon, switchWeapon } from './combat'
import { interact, tickDoors } from './doors'
import { tickEnemies } from './enemies'
import { buildEnemies, buildLevel, buildPickups } from './level'
import { rotate, tryMove } from './player'
import { buildSprites } from './sprites_art'
import { buildTextures } from './textures'
import { newInput, type AmmoType, type GameState, type HudSnapshot, type Player } from './types'
import type { Theme } from '../theme/theme'

const MOVE = 3.0 // world units / sec
const TURN = 2.6 // radians / sec

export function initGame(theme: Theme, image: ImageData): GameState {
  const map = buildLevel()
  map.ceiling = theme.palette.ceiling
  map.floor = theme.palette.floor

  const enemies = buildEnemies()
  for (const e of enemies) e.health = theme.enemies[e.kind].health

  const a = map.spawn.angle
  const player: Player = {
    x: map.spawn.x,
    y: map.spawn.y,
    dirX: Math.cos(a),
    dirY: Math.sin(a),
    planeX: -Math.sin(a) * 0.66,
    planeY: Math.cos(a) * 0.66,
    health: 100,
    armor: 50,
    ammo: { candy: 50, snow: 14, tinsel: 120, gift: 4 },
    maxAmmo: { candy: 150, snow: 40, tinsel: 300, gift: 12 },
    weapon: 1,
    owned: [false, true, true, true, true], // all four slots unlocked (index 0 unused)
    cooldown: 0,
    face: 'ok',
    faceTimer: 0,
    hurtTimer: 0,
  }

  // Distance→brightness LUT (indexed by Math.floor(perp*4)); clamps falloff.
  const shadeLut = new Float32Array(256)
  for (let i = 0; i < shadeLut.length; i++) {
    const d = i / 4
    shadeLut[i] = Math.max(0.25, Math.min(1, 3.2 / (d + 1.2)))
  }

  return {
    map,
    player,
    enemies,
    pickups: buildPickups(),
    tex: buildTextures(theme),
    sprites: buildSprites(theme),
    rw: image.width,
    rh: image.height,
    zbuf: new Float32Array(image.width),
    buf: new Uint32Array(image.data.buffer),
    image,
    input: newInput(),
    muzzle: 0,
    bob: 0,
    kick: 0,
    phase: 'playing',
    enemiesLeft: enemies.length,
    notified: false,
    shadeLut,
  }
}

export function updateGame(gs: GameState, dtMs: number, theme: Theme): void {
  if (gs.phase !== 'playing') return
  const dt = dtMs / 1000
  const p = gs.player
  const i = gs.input

  // --- movement ---
  let moving = false
  const m = MOVE * dt
  if (i.fwd) { tryMove(gs, p.dirX * m, p.dirY * m); moving = true }
  if (i.back) { tryMove(gs, -p.dirX * m, -p.dirY * m); moving = true }
  if (i.strafeL) { tryMove(gs, p.dirY * m, -p.dirX * m); moving = true }
  if (i.strafeR) { tryMove(gs, -p.dirY * m, p.dirX * m); moving = true }
  if (i.left) rotate(gs, -TURN * dt)
  if (i.right) rotate(gs, TURN * dt)

  // --- weapon bob + timers ---
  if (moving) gs.bob += dt * 10
  gs.muzzle = Math.max(0, gs.muzzle - dtMs)
  gs.kick = Math.max(0, gs.kick - dtMs * 0.08)
  p.cooldown = Math.max(0, p.cooldown - dtMs)
  p.hurtTimer = Math.max(0, p.hurtTimer - dtMs)
  p.faceTimer = Math.max(0, p.faceTimer - dtMs)
  if (p.faceTimer === 0 && p.face !== 'dead') p.face = 'ok'

  // --- weapon switch (1..4) ---
  if (i.switchTo !== null) { switchWeapon(gs, i.switchTo); i.switchTo = null }

  // --- use / open doors ---
  if (i.usePressed) { i.usePressed = false; interact(gs, theme) }

  // --- fire: auto weapons fire while held, others are edge-triggered ---
  const def = theme.weapons[p.weapon - 1]
  if (def?.auto) {
    if (i.fire) fireWeapon(gs, theme)
  } else if (i.firePressed) {
    fireWeapon(gs, theme)
  }
  i.firePressed = false

  // --- doors + enemies ---
  tickDoors(gs, dtMs, theme)
  tickEnemies(gs, dtMs, theme)

  // --- pickups ---
  for (const pk of gs.pickups) {
    if (pk.taken) continue
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < 0.5) {
      pk.taken = true
      if (pk.kind === 'ammo') {
        const t = pk.ammoType ?? 'candy'
        p.ammo[t] = Math.min(p.maxAmmo[t], p.ammo[t] + pk.amount)
      } else {
        p.health = Math.min(100, p.health + pk.amount)
      }
      theme.sfx.pickup()
    }
  }

  // --- win / lose ---
  if (p.health <= 0) {
    p.health = 0
    p.face = 'dead'
    gs.phase = 'lost'
  } else {
    const reachedExit = gs.map.exit && Math.floor(p.x) === gs.map.exit.x && Math.floor(p.y) === gs.map.exit.y
    if (gs.enemiesLeft <= 0 || reachedExit) gs.phase = 'won'
  }
}

export function readHud(gs: GameState, theme: Theme): HudSnapshot {
  const p = gs.player
  const type: AmmoType = theme.weapons[p.weapon - 1]?.ammo ?? 'candy'
  return {
    health: Math.max(0, Math.round(p.health)),
    armor: Math.round(p.armor),
    ammo: p.ammo[type],
    maxAmmo: p.maxAmmo[type],
    weapon: p.weapon,
    owned: p.owned,
    face: p.face,
    enemiesLeft: gs.enemiesLeft,
    phase: gs.phase,
  }
}

/** Swap in a new render buffer at a new resolution, preserving all gameplay state. */
export function resizeGame(gs: GameState, image: ImageData): void {
  gs.image = image
  gs.buf = new Uint32Array(image.data.buffer)
  gs.rw = image.width
  gs.rh = image.height
  gs.zbuf = new Float32Array(image.width)
}
