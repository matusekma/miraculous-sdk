/**
 * Frame orchestration: ceiling/floor fill → walls → sprites → first-person weapon →
 * damage flash. Writes into the single ABGR buffer; the component does putImageData once.
 */
import { castColumns } from './raycaster'
import { projectSprites } from './sprites'
import { type Frame, type GameState } from './types'
import type { Theme } from '../theme/theme'

function blit(buf: Uint32Array, rw: number, rh: number, frame: Frame, dstX: number, dstY: number, dstW: number, dstH: number, alpha = 1): void {
  const { w: fw, h: fh, px } = frame
  let x0 = dstX
  let x1 = dstX + dstW
  let y0 = dstY
  let y1 = dstY + dstH
  if (x0 < 0) x0 = 0
  if (y0 < 0) y0 = 0
  if (x1 > rw) x1 = rw
  if (y1 > rh) y1 = rh
  for (let y = y0; y < y1; y++) {
    const ty = Math.floor(((y - dstY) * fh) / dstH)
    for (let x = x0; x < x1; x++) {
      const tx = Math.floor(((x - dstX) * fw) / dstW)
      const c = px[ty * fw + tx]
      if ((c >>> 24) < 8) continue
      if (alpha >= 1) buf[y * rw + x] = c
      else {
        const o = buf[y * rw + x]
        const a = alpha
        const r = (c & 0xff) * a + (o & 0xff) * (1 - a)
        const g = ((c >>> 8) & 0xff) * a + ((o >>> 8) & 0xff) * (1 - a)
        const b = ((c >>> 16) & 0xff) * a + ((o >>> 16) & 0xff) * (1 - a)
        buf[y * rw + x] = (0xff << 24) | (b << 16) | (g << 8) | r
      }
    }
  }
}

function fillHalves(buf: Uint32Array, rw: number, rh: number, ceil: number, floor: number): void {
  const mid = (rh >> 1) * rw
  buf.fill(ceil, 0, mid)
  buf.fill(floor, mid, rw * rh)
}

export function renderFrame(gs: GameState, theme: Theme): void {
  fillHalves(gs.buf, gs.rw, gs.rh, theme.palette.ceiling, theme.palette.floor)
  castColumns(gs)
  projectSprites(gs, theme)
  drawWeapon(gs)
  if (gs.player.hurtTimer > 0) damageFlash(gs, theme)
}

function drawWeapon(gs: GameState): void {
  const slot = gs.player.weapon
  const frames = gs.muzzle > 0 ? gs.sprites[`weapon:${slot}:fire`] : gs.sprites[`weapon:${slot}:idle`]
  if (!frames || !frames.length) return
  const frame = frames[gs.muzzle > 0 ? Math.min(frames.length - 1, Math.floor((1 - gs.muzzle / 120) * frames.length)) : 0] ?? frames[0]
  const scale = 1.6
  const w = Math.floor(frame.w * scale)
  const h = Math.floor(frame.h * scale)
  const bobX = Math.sin(gs.bob) * 10
  const bobY = Math.abs(Math.cos(gs.bob)) * 8 + gs.kick
  const x = Math.floor((gs.rw - w) / 2 + bobX + 60) // offset right, Doom-style
  const y = gs.rh - h + Math.floor(bobY)
  blit(gs.buf, gs.rw, gs.rh, frame, x, y, w, h)
}

function damageFlash(gs: GameState, theme: Theme): void {
  const a = Math.min(0.5, gs.player.hurtTimer / 400)
  const [fr, fg, fb] = theme.palette.damage
  const buf = gs.buf
  for (let i = 0; i < buf.length; i++) {
    const o = buf[i]
    const r = (o & 0xff) * (1 - a) + fr * a
    const g = ((o >>> 8) & 0xff) * (1 - a) + fg * a
    const b = ((o >>> 16) & 0xff) * (1 - a) + fb * a
    buf[i] = (0xff << 24) | (b << 16) | (g << 8) | r
  }
}
