/**
 * Wall renderer: one DDA ray per screen column, textured vertical strips scaled by
 * 1/perpDist (fisheye-corrected), with side + distance shading. Fills the z-buffer used
 * by sprite depth-clipping. Hot path — no allocation, no Canvas, no per-pixel divide.
 */
import { type GameState } from './types'

/** Multiply an ABGR word's RGB channels by `f` (0..1). Alpha stays 0xff for walls. */
function shade(c: number, f: number): number {
  const r = (c & 0xff) * f
  const g = ((c >>> 8) & 0xff) * f
  const b = ((c >>> 16) & 0xff) * f
  return (0xff << 24) | (b << 16) | (g << 8) | r
}

export function castColumns(gs: GameState): void {
  const { map, player: p, tex, buf, zbuf, shadeLut, rw: RW, rh: RH } = gs
  const size = tex.size
  const mask = size - 1
  const half = RH >> 1

  for (let x = 0; x < RW; x++) {
    const cameraX = (2 * x) / RW - 1
    const rayX = p.dirX + p.planeX * cameraX
    const rayY = p.dirY + p.planeY * cameraX

    let mapX = Math.floor(p.x)
    let mapY = Math.floor(p.y)

    const deltaX = rayX === 0 ? 1e30 : Math.abs(1 / rayX)
    const deltaY = rayY === 0 ? 1e30 : Math.abs(1 / rayY)

    let stepX: number, stepY: number, sideX: number, sideY: number
    if (rayX < 0) { stepX = -1; sideX = (p.x - mapX) * deltaX } else { stepX = 1; sideX = (mapX + 1 - p.x) * deltaX }
    if (rayY < 0) { stepY = -1; sideY = (p.y - mapY) * deltaY } else { stepY = 1; sideY = (mapY + 1 - p.y) * deltaY }

    // DDA until a solid cell. Doors are special: the slid-open fraction of the tile face
    // is see-through, so the ray keeps marching past it (Tier-A sliding-door reveal).
    let side = 0
    let texId = 0
    for (let guard = 0; guard < 256; guard++) {
      if (sideX < sideY) { sideX += deltaX; mapX += stepX; side = 0 } else { sideY += deltaY; mapY += stepY; side = 1 }
      if (mapX < 0 || mapY < 0 || mapX >= map.w || mapY >= map.h) { texId = 1; break }
      const cell = map.cells[mapY * map.w + mapX]
      if (cell === 0) continue
      if (cell === map.doorTex) {
        // Where across this tile face does the ray hit? The door slab fills [open, 1); the
        // [0, open) fraction has slid away, so the ray passes through it.
        const open = map.openAmt[mapY * map.w + mapX]
        if (open > 0) {
          const pd = side === 0 ? sideX - deltaX : sideY - deltaY
          let wx = side === 0 ? p.y + pd * rayY : p.x + pd * rayX
          wx -= Math.floor(wx)
          if (wx < open) continue // through the open gap — keep marching to the room behind
        }
      }
      texId = cell
      break
    }

    const perp = side === 0 ? sideX - deltaX : sideY - deltaY
    zbuf[x] = perp

    const lineH = Math.floor(RH / perp)
    let drawStart = -(lineH >> 1) + half
    let drawEnd = (lineH >> 1) + half
    if (drawStart < 0) drawStart = 0
    if (drawEnd >= RH) drawEnd = RH - 1

    // Texture X from the fractional wall-hit coordinate.
    let wallX = side === 0 ? p.y + perp * rayY : p.x + perp * rayX
    wallX -= Math.floor(wallX)
    let texX = Math.floor(wallX * size)
    if ((side === 0 && rayX > 0) || (side === 1 && rayY < 0)) texX = size - 1 - texX

    const tile = tex.tiles[texId - 1]
    // Fixed-point vertical stepping (no per-pixel divide).
    const step = size / lineH
    let texPos = (drawStart - half + (lineH >> 1)) * step

    // Shading: distance LUT × side darken (classic two-tone look).
    const li = Math.min(shadeLut.length - 1, Math.floor(perp * 4))
    const bright = shadeLut[li] * (side === 1 ? 0.72 : 1)

    for (let y = drawStart; y <= drawEnd; y++) {
      const texY = Math.floor(texPos) & mask
      texPos += step
      buf[y * RW + x] = shade(tile[texY * size + texX], bright)
    }
  }
}
