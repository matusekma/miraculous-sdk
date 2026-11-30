/**
 * Billboard sprite renderer: enemies + pickups projected into the view, sorted
 * back-to-front, and clipped per-column against the wall z-buffer so monsters correctly
 * hide behind walls. Alpha-tested (skip transparent sprite pixels).
 */
import { type Enemy, type Frame, type GameState } from './types'
import type { Theme } from '../theme/theme'

// Reused across frames to avoid allocation (indices into a combined visible list).
const order: number[] = []

interface Billboard {
  x: number
  y: number
  frame: Frame
  scale: number
  dist: number
}
const pool: Billboard[] = []
let poolLen = 0

function pushBillboard(x: number, y: number, frame: Frame, scale: number, dist: number): void {
  let b = pool[poolLen]
  if (!b) { b = { x, y, frame, scale, dist }; pool[poolLen] = b } else { b.x = x; b.y = y; b.frame = frame; b.scale = scale; b.dist = dist }
  poolLen++
}

function enemyFrame(gs: GameState, e: Enemy, theme: Theme): Frame {
  const rec = theme.enemies[e.kind]
  const list = gs.sprites[`${e.kind}:${e.state === 'chase' ? 'idle' : e.state}`] ?? gs.sprites[`${e.kind}:idle`]
  const frames = e.state === 'dying' ? gs.sprites[`${e.kind}:dying`] : list
  void rec
  return frames[Math.min(frames.length - 1, e.frame)] ?? frames[0]
}

function shadeSprite(c: number, f: number): number {
  const r = (c & 0xff) * f
  const g = ((c >>> 8) & 0xff) * f
  const b = ((c >>> 16) & 0xff) * f
  return (0xff << 24) | (b << 16) | (g << 8) | r
}

export function projectSprites(gs: GameState, theme: Theme): void {
  const { player: p, buf, zbuf, rw: RW, rh: RH } = gs
  poolLen = 0

  for (const e of gs.enemies) {
    if (e.state === 'dead') continue
    const dx = e.x - p.x
    const dy = e.y - p.y
    pushBillboard(e.x, e.y, enemyFrame(gs, e, theme), theme.enemies[e.kind].scale, dx * dx + dy * dy)
  }
  for (const pk of gs.pickups) {
    if (pk.taken) continue
    const dx = pk.x - p.x
    const dy = pk.y - p.y
    pushBillboard(pk.x, pk.y, gs.sprites[`pickup:${pk.kind}`][0], 0.55, dx * dx + dy * dy)
  }

  // Back-to-front order (draw far first). Insertion sort on indices — list is tiny.
  order.length = poolLen
  for (let i = 0; i < poolLen; i++) order[i] = i
  for (let i = 1; i < poolLen; i++) {
    const v = order[i]
    let j = i - 1
    while (j >= 0 && pool[order[j]].dist < pool[v].dist) { order[j + 1] = order[j]; j-- }
    order[j + 1] = v
  }

  const invDet = 1 / (p.planeX * p.dirY - p.dirX * p.planeY)
  const half = RH >> 1

  for (let oi = 0; oi < poolLen; oi++) {
    const b = pool[order[oi]]
    const dx = b.x - p.x
    const dy = b.y - p.y
    const transformX = invDet * (p.dirY * dx - p.dirX * dy)
    const transformY = invDet * (-p.planeY * dx + p.planeX * dy) // depth
    if (transformY <= 0.1) continue

    const screenX = Math.floor((RW / 2) * (1 + transformX / transformY))
    const spriteH = Math.floor((RH / transformY) * b.scale)
    const spriteW = spriteH
    // Vertical: feet near floor. Shift down so sprites stand on the ground, not centered.
    const vShift = Math.floor((RH / transformY) * (1 - b.scale) * 0.5)
    let startY = -(spriteH >> 1) + half + vShift
    let endY = (spriteH >> 1) + half + vShift
    const clipTop = startY < 0 ? -startY : 0
    if (startY < 0) startY = 0
    if (endY >= RH) endY = RH - 1

    let startX = -(spriteW >> 1) + screenX
    let endX = (spriteW >> 1) + screenX
    if (startX < 0) startX = 0
    if (endX >= RW) endX = RW - 1

    const fw = b.frame.w
    const fh = b.frame.h
    const px = b.frame.px
    const bright = Math.min(1, 2.2 / transformY)

    for (let x = startX; x <= endX; x++) {
      if (transformY >= zbuf[x]) continue // behind a wall at this column
      const texX = Math.floor(((x - (-(spriteW >> 1) + screenX)) * fw) / spriteW)
      if (texX < 0 || texX >= fw) continue
      for (let y = startY; y <= endY; y++) {
        const texY = Math.floor(((y - startY + clipTop) * fh) / spriteH)
        if (texY < 0 || texY >= fh) continue
        const c = px[texY * fw + texX]
        if ((c >>> 24) < 8) continue // alpha test
        buf[y * RW + x] = shadeSprite(c, bright)
      }
    }
  }
}
