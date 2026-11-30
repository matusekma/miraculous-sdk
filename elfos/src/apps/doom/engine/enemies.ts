/**
 * Enemy AI: a tiny state machine — idle until it sees the player, then chase and melee
 * on contact. Hurt/dying states play their animation then settle. All timing is dt-scaled.
 */
import type { Enemy, GameState, LevelMap } from './types'
import { cellSolid } from './doors'
import type { Theme } from '../theme/theme'

/** True if nothing solid lies on the straight segment a→b (sampled). */
function lineOfSight(map: LevelMap, ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax
  const dy = by - ay
  const dist = Math.hypot(dx, dy)
  const steps = Math.ceil(dist * 4)
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (cellSolid(map, Math.floor(ax + dx * t), Math.floor(ay + dy * t))) return false
  }
  return true
}

function step(map: LevelMap, e: Enemy, dx: number, dy: number): void {
  const nx = e.x + dx
  if (!cellSolid(map, Math.floor(nx), Math.floor(e.y))) e.x = nx
  const ny = e.y + dy
  if (!cellSolid(map, Math.floor(e.x), Math.floor(ny))) e.y = ny
}

export function tickEnemies(gs: GameState, dtMs: number, theme: Theme): void {
  const dt = dtMs / 1000
  const p = gs.player
  for (const e of gs.enemies) {
    if (e.state === 'dead') continue
    const rec = theme.enemies[e.kind]
    e.anim += dtMs
    if (e.attackCd > 0) e.attackCd -= dtMs

    if (e.state === 'dying') {
      const frames = gs.sprites[`${e.kind}:dying`].length
      e.frame = Math.min(frames - 1, Math.floor(e.anim / 110))
      if (e.anim > frames * 110) e.state = 'dead'
      continue
    }

    if (e.state === 'hurt') {
      e.frame = 0
      if (e.anim > 160) { e.state = 'chase'; e.anim = 0 }
      continue
    }

    const dx = p.x - e.x
    const dy = p.y - e.y
    const dist = Math.hypot(dx, dy)

    if (e.state === 'idle') {
      if (dist < 9 && lineOfSight(gs.map, e.x, e.y, p.x, p.y)) e.state = 'chase'
      e.frame = Math.floor(e.anim / 500) % gs.sprites[`${e.kind}:idle`].length
      continue
    }

    // chase
    e.frame = Math.floor(e.anim / 220) % gs.sprites[`${e.kind}:idle`].length
    if (dist > 0.7) {
      const speed = rec.speed * dt
      step(gs.map, e, (dx / dist) * speed, (dy / dist) * speed)
    } else if (e.attackCd <= 0) {
      // Melee contact.
      e.attackCd = 900
      p.health -= rec.damage
      p.hurtTimer = 420
      p.face = 'hurt'
      p.faceTimer = 500
      theme.sfx.hurt()
    }
  }
}
