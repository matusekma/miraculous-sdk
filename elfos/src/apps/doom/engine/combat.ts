/**
 * Weapons. `fireWeapon` dispatches on the current weapon's kind (single / spread / auto /
 * splash), reusing one `hitscan` helper for the ray weapons and `splash` for the gift-bomb.
 * All solidity checks go through `cellSolid` so shots respect doors.
 */
import { cellSolid } from './doors'
import type { Enemy, GameState } from './types'
import type { Theme, WeaponDef } from '../theme/theme'

/** Distance to the first solid cell straight ahead (so we don't shoot through walls/closed doors). */
function wallDistAhead(gs: GameState): number {
  const { map, player: p } = gs
  let x = p.x
  let y = p.y
  const stepX = p.dirX * 0.05
  const stepY = p.dirY * 0.05
  for (let i = 0; i < 400; i++) {
    x += stepX
    y += stepY
    if (cellSolid(map, Math.floor(x), Math.floor(y))) break
  }
  return Math.hypot(x - p.x, y - p.y)
}

/** Apply weapon damage/state to an enemy; handles death bookkeeping. */
function damageEnemy(gs: GameState, theme: Theme, e: Enemy, dmg: number): void {
  e.health -= dmg
  e.anim = 0
  if (e.health <= 0) {
    e.state = 'dying'
    e.frame = 0
    gs.enemiesLeft--
    gs.player.face = 'grin'
    gs.player.faceTimer = 700
    theme.sfx.kill()
  } else {
    e.state = 'hurt'
  }
}

/** One hitscan ray offset from the crosshair by `coneOffset` (0 = dead center). */
function hitscan(gs: GameState, theme: Theme, def: WeaponDef, coneOffset: number): void {
  const p = gs.player
  const wall = wallDistAhead(gs)
  const invDet = 1 / (p.planeX * p.dirY - p.dirX * p.planeY)
  let best: Enemy | null = null
  let bestDepth = Infinity
  for (const e of gs.enemies) {
    if (e.state === 'dead' || e.state === 'dying') continue
    const dx = e.x - p.x
    const dy = e.y - p.y
    const tX = invDet * (p.dirY * dx - p.dirX * dy)
    const tY = invDet * (-p.planeY * dx + p.planeX * dy) // depth
    if (tY <= 0.2 || tY > wall) continue
    // Offset the aim cone for spread pellets; tighter cone the farther the enemy.
    if (Math.abs(tX / tY - coneOffset) > 0.18) continue
    if (tY < bestDepth) { bestDepth = tY; best = e }
  }
  if (best) damageEnemy(gs, theme, best, def.damage)
}

/** Lobbed splash: find the impact point ahead, damage every enemy within the blast radius. */
function splash(gs: GameState, theme: Theme, def: WeaponDef): void {
  const p = gs.player
  const dist = wallDistAhead(gs)
  const ix = p.x + p.dirX * dist
  const iy = p.y + p.dirY * dist
  const r = def.splashRadius ?? 2
  for (const e of gs.enemies) {
    if (e.state === 'dead' || e.state === 'dying') continue
    if (Math.hypot(e.x - ix, e.y - iy) <= r) damageEnemy(gs, theme, e, def.damage)
  }
}

/** Fire the current weapon if off cooldown and ammo remains. */
export function fireWeapon(gs: GameState, theme: Theme): void {
  const p = gs.player
  const def = theme.weapons[p.weapon - 1]
  if (!def || p.cooldown > 0) return
  const cost = def.ammoPerShot ?? 1
  if (p.ammo[def.ammo] < cost) { def.sfx.empty(); return }
  p.ammo[def.ammo] -= cost
  p.cooldown = def.cooldownMs
  gs.muzzle = 120
  gs.kick = def.kind === 'splash' ? 22 : 14
  def.sfx.fire()

  switch (def.kind) {
    case 'spread': {
      const n = def.pellets ?? 3
      const s = def.spread ?? 0.12
      for (let k = 0; k < n; k++) hitscan(gs, theme, def, (k - (n - 1) / 2) * s)
      break
    }
    case 'splash':
      splash(gs, theme, def)
      break
    default: // single + auto
      hitscan(gs, theme, def, 0)
  }
}

/** Switch to weapon `slot` (1..4) if owned. */
export function switchWeapon(gs: GameState, slot: number): void {
  const p = gs.player
  if (slot < 1 || slot > 4 || !p.owned[slot]) return
  if (p.weapon === slot) return
  p.weapon = slot
  p.cooldown = Math.max(p.cooldown, 150) // brief raise delay
}
