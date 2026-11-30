import type { ThemeId } from '../store/theme'

export type AssetTheme = Exclude<ThemeId, 'classic'>

/** Colors for actual scene materials and map artwork, not screen-wide filters. */
export const ASSET_PALETTES = {
  classic: { body: '#767ca1', trim: '#50567b', accent: '#ffc857', glass: '#3fe0c5', ground: '#dde6fa', sky: '#060b1d', fog: '#0a1330', ink: '#f4f7ff' },
  pixel: { body: '#7451b8', trim: '#332853', accent: '#ffdf73', glass: '#81f4c3', ground: '#343455', sky: '#141126', fog: '#24213d', ink: '#f5f1ff' },
  lego: { body: '#e52b32', trim: '#0055a6', accent: '#ffcf00', glass: '#81dcff', ground: '#4f9758', sky: '#81c5ee', fog: '#b0d8ed', ink: '#142b44' },
  sap: { body: '#f5f6f7', trim: '#0070f2', accent: '#0064d9', glass: '#7ec5ee', ground: '#d7e1eb', sky: '#dcebf8', fog: '#dcebf8', ink: '#131e29' },
  abyss: { body: '#326b60', trim: '#123f39', accent: '#c5a15c', glass: '#8debb8', ground: '#214d43', sky: '#031b1b', fog: '#072a28', ink: '#eee1b9' },
} as const
