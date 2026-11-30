/**
 * Procedural wall textures, built once at init. Each theme wall recipe writes a
 * size*size ABGR typed array that the raycaster samples directly (no Canvas in the hot loop).
 */
import { mulberry32, TEX, type TextureAtlas } from './types'
import type { Theme } from '../theme/theme'

export function buildTextures(theme: Theme): TextureAtlas {
  const tiles = theme.walls.map((recipe, i) => {
    const out = new Uint32Array(TEX * TEX)
    // Per-tile deterministic seed so reloads are stable but tiles differ.
    recipe(out, TEX, mulberry32(0x9e37 + i * 101))
    return out
  })
  return { size: TEX, tiles }
}
