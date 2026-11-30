/**
 * Player movement + collision. Axis-separated so you slide along walls instead of sticking,
 * with a small radius buffer so you can't clip through corners. Turning rotates both the
 * direction and the camera-plane vectors by the same angle.
 */
import { cellSolid } from './doors'
import type { GameState, LevelMap } from './types'

const RADIUS = 0.22

function blocked(map: LevelMap, x: number, y: number): boolean {
  return cellSolid(map, Math.floor(x), Math.floor(y))
}

/** Move the player by (dx, dy) world units, resolving X and Y independently. */
export function tryMove(gs: GameState, dx: number, dy: number): void {
  const { map, player: p } = gs
  const nx = p.x + dx
  if (!blocked(map, nx + Math.sign(dx) * RADIUS, p.y)) p.x = nx
  const ny = p.y + dy
  if (!blocked(map, p.x, ny + Math.sign(dy) * RADIUS)) p.y = ny
}

/** Rotate facing by `a` radians (positive = turn right). */
export function rotate(gs: GameState, a: number): void {
  const p = gs.player
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const dx = p.dirX
  p.dirX = dx * cos - p.dirY * sin
  p.dirY = dx * sin + p.dirY * cos
  const px = p.planeX
  p.planeX = px * cos - p.planeY * sin
  p.planeY = px * sin + p.planeY * cos
}
