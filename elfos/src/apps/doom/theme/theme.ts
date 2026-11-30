/**
 * Theme contract. The engine references only recipe *indices* and these hooks — never
 * "candy cane" or "snowman" by name — so a reskin is a single new file + one export swap.
 */
import type { AmmoType, Frame, WeaponKind } from '../engine/types'

/** Draws a wall texture directly into a size*size ABGR typed array. */
export type WallRecipe = (out: Uint32Array, size: number, rng: () => number) => void

/** Draws one sprite frame onto a 2D context (origin top-left, w×h). Easier for curved shapes. */
export type SpriteDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void

export interface EnemyRecipe {
  health: number
  /** World units/sec chase speed. */
  speed: number
  /** Melee damage per contact hit. */
  damage: number
  /** Vertical draw scale (1 = full tile height). */
  scale: number
  idle: SpriteDraw[]
  hurt: SpriteDraw[]
  dying: SpriteDraw[]
}

export interface WeaponDef {
  name: string
  /** 1..4 */
  slot: number
  kind: WeaponKind
  ammo: AmmoType
  /** Damage per pellet/hit. */
  damage: number
  /** Minimum ms between shots. */
  cooldownMs: number
  /** True = fires continuously while the fire key is held. */
  auto: boolean
  /** spread: number of rays. */
  pellets?: number
  /** spread: camera-space cone offset per pellet step. */
  spread?: number
  /** splash: world-unit blast radius at the impact point. */
  splashRadius?: number
  /** Ammo consumed per shot (default 1). */
  ammoPerShot?: number
  /** First-person sprite scale. */
  scale: number
  idle: SpriteDraw
  fire: SpriteDraw[]
  /** Per-weapon sounds. */
  sfx: { fire: () => void; empty: () => void }
}

export interface Theme {
  title: string
  palette: {
    ceiling: number
    floor: number
    /** Full-screen tint applied briefly when the player takes damage. */
    damage: readonly [number, number, number]
  }
  /** Wall texture ids are 1-based; walls[0] is texId 1. */
  walls: WallRecipe[]
  enemies: EnemyRecipe[]
  pickups: { ammo: SpriteDraw; health: SpriteDraw }
  /** Four weapons, indexed by slot-1. */
  weapons: WeaponDef[]
  /** HUD labels (reskinned: PRESENTS / SPIRIT / ARMOR…). */
  labels: { ammo: string; health: string; armor: string }
  /** Sound hooks — mapped onto the shared src/lib/sfx.ts functions. */
  sfx: {
    hurt: () => void
    kill: () => void
    pickup: () => void
    win: () => void
    lose: () => void
    doorOpen: () => void
    doorClose: () => void
  }
}

export type { Frame }
