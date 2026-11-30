/**
 * Rasterize theme sprite recipes (enemies, pickups, weapon) to flat ABGR typed arrays.
 * Runs once at load using a throwaway 2D canvas — the only place Canvas path-drawing is
 * convenient. The render loop then blits from these Frame.px arrays with alpha testing.
 */
import type { Frame, SpriteFrames } from './types'
import type { SpriteDraw, Theme } from '../theme/theme'

const SPRITE = 64

function rasterize(draw: SpriteDraw, size: number): Frame {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  draw(ctx, size, size)
  const data = ctx.getImageData(0, 0, size, size).data
  const px = new Uint32Array(size * size)
  // ImageData is RGBA bytes; pack to the same little-endian ABGR word the buffer uses.
  const view = new Uint32Array(data.buffer)
  px.set(view)
  return { w: size, h: size, px }
}

export function buildSprites(theme: Theme): SpriteFrames {
  const frames: SpriteFrames = {}

  theme.enemies.forEach((rec, kind) => {
    frames[`${kind}:idle`] = rec.idle.map((d) => rasterize(d, SPRITE))
    frames[`${kind}:chase`] = frames[`${kind}:idle`] // chase reuses idle walk frames
    frames[`${kind}:hurt`] = rec.hurt.map((d) => rasterize(d, SPRITE))
    frames[`${kind}:dying`] = rec.dying.map((d) => rasterize(d, SPRITE))
  })

  frames['pickup:ammo'] = [rasterize(theme.pickups.ammo, SPRITE)]
  frames['pickup:health'] = [rasterize(theme.pickups.health, SPRITE)]

  // Per-weapon first-person frames (drawn large, fill the lower-center of the viewport).
  const WEP = 256
  theme.weapons.forEach((def) => {
    frames[`weapon:${def.slot}:idle`] = [rasterize(def.idle, WEP)]
    frames[`weapon:${def.slot}:fire`] = def.fire.map((d) => rasterize(d, WEP))
  })

  return frames
}
