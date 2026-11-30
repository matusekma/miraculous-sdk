/**
 * Doors: a door is a wall cell carrying the sentinel texId `map.doorTex`, plus an entry in
 * `map.doors` and a mirrored open-amount in `map.openAmt`. One shared `cellSolid()` answers
 * "is this tile solid?" for the raycaster, player collision, hitscan, and enemy AI — so a
 * door blocks/passes all of them consistently.
 */
import { AUTO_CLOSE_MS, DOOR_SPEED, PASS_THRESHOLD, type Door, type GameState, type LevelMap } from './types'
import type { Theme } from '../theme/theme'

/** Is tile (mx,my) solid? Out-of-bounds counts as solid; doors are solid until mostly open. */
export function cellSolid(map: LevelMap, mx: number, my: number): boolean {
  if (mx < 0 || my < 0 || mx >= map.w || my >= map.h) return true
  const i = my * map.w + mx
  const id = map.cells[i]
  if (id === 0) return false
  if (id === map.doorTex) return map.openAmt[i] < PASS_THRESHOLD
  return true
}

/** The door at tile (mx,my), or null. */
export function doorAt(map: LevelMap, mx: number, my: number): Door | null {
  if (mx < 0 || my < 0 || mx >= map.w || my >= map.h) return null
  const i = my * map.w + mx
  if (map.cells[i] !== map.doorTex) return null
  return map.doors.find((d) => d.cell === i) ?? null
}

/** Nobody standing in the doorway? (player tile ≠ door tile, and no living enemy there). */
function doorwayClear(gs: GameState, d: Door): boolean {
  const p = gs.player
  if (Math.floor(p.x) === d.mx && Math.floor(p.y) === d.my) return false
  for (const e of gs.enemies) {
    if (e.state === 'dead') continue
    if (Math.floor(e.x) === d.mx && Math.floor(e.y) === d.my) return false
  }
  return true
}

/** Advance door animations + auto-close logic. */
export function tickDoors(gs: GameState, dtMs: number, theme: Theme): void {
  const map = gs.map
  for (const d of map.doors) {
    const dir = Math.sign(d.target - d.open)
    if (dir !== 0) {
      d.open = Math.max(0, Math.min(1, d.open + dir * DOOR_SPEED * dtMs))
      map.openAmt[d.cell] = d.open
    }
    if (d.target === 1 && d.open >= 1) {
      if (doorwayClear(gs, d)) {
        d.timer -= dtMs
        if (d.timer <= 0) { d.target = 0; theme.sfx.doorClose() }
      } else {
        d.timer = AUTO_CLOSE_MS
      }
    }
  }
}

/** Toggle the nearest door the player is facing (within ~1.3 tiles). */
export function interact(gs: GameState, theme: Theme): void {
  const p = gs.player
  for (const reach of [0.6, 1.0, 1.3]) {
    const d = doorAt(gs.map, Math.floor(p.x + p.dirX * reach), Math.floor(p.y + p.dirY * reach))
    if (d) {
      d.target = d.target === 1 ? 0 : 1
      d.timer = AUTO_CLOSE_MS
      if (d.target === 1) theme.sfx.doorOpen()
      else theme.sfx.doorClose()
      return
    }
  }
}
