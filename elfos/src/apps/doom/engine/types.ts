/**
 * Sleigh Doom — core data structures & constants.
 *
 * Everything here is plain data (typed arrays + flat objects) so the 60fps loop can
 * mutate `GameState` in place with zero per-frame allocation. No React, no Zustand.
 */

/**
 * Default internal render buffer — chunky, Doom-95 style. The live resolution is stored
 * per-game on GameState (gs.rw/gs.rh): height stays ~fixed for the retro look, width tracks
 * the window's aspect ratio so maximizing widens the field of view instead of magnifying.
 */
export const RW = 640
export const RH = 400
/** Render height is held near this; width = round(RH_TARGET * aspect). */
export const RH_TARGET = 400
export const RW_MAX = 1280
/** Wall/sprite texture tiles are power-of-two so `texY & (TEX - 1)` replaces a modulo. */
export const TEX = 64

/** Door is passable (player/enemy/shot) once it has slid at least this far open. */
export const PASS_THRESHOLD = 0.75
/** An open door waits this long with a clear doorway before auto-closing. */
export const AUTO_CLOSE_MS = 4000
/** Door open/close travel rate (fraction per ms) — full travel ≈ 450ms. */
export const DOOR_SPEED = 1 / 450

/** Which ammo pool a weapon draws from. */
export type AmmoType = 'candy' | 'snow' | 'tinsel' | 'gift'
/** Firing behaviour of a weapon. */
export type WeaponKind = 'single' | 'spread' | 'auto' | 'splash'

/** Pack r,g,b (0–255) into a little-endian ABGR word for a Uint32Array view over ImageData. */
export const rgb = (r: number, g: number, b: number): number =>
  (0xff << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff)

/** Tiny deterministic RNG (mulberry32) so procedural art is stable across reloads. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A sliding door occupying one grid cell. `open`: 0 = closed/solid, 1 = fully open/passable. */
export interface Door {
  /** Flat cell index (my*w + mx) — also the index into LevelMap.openAmt. */
  cell: number
  mx: number
  my: number
  open: number
  /** Where it is animating toward (0 closed, 1 open). */
  target: 0 | 1
  /** ms left before auto-close; only counts down while fully open and the doorway is clear. */
  timer: number
}

export interface LevelMap {
  w: number
  h: number
  /** w*h grid. 0 = empty, >0 = wall texture id (1-based into TextureAtlas.tiles). */
  cells: Uint8Array
  floor: number
  ceiling: number
  /** Player spawn + facing angle (radians). */
  spawn: { x: number; y: number; angle: number }
  /** Exit tile (reaching it wins), or null for kill-all-only win. */
  exit: { x: number; y: number } | null
  /** Animated doors on this map. */
  doors: Door[]
  /** w*h; mirrors each door cell's `open` (0 for non-door cells) for O(1) solidity checks. */
  openAmt: Float32Array
  /** texId that marks a door cell in `cells`. */
  doorTex: number
}

export interface Player {
  x: number
  y: number
  dirX: number
  dirY: number
  /** Camera plane, perpendicular to dir. Its length sets the FOV (~0.66 ≈ 66°). */
  planeX: number
  planeY: number
  health: number
  armor: number
  /** Per-ammo-type pools. */
  ammo: Record<AmmoType, number>
  maxAmmo: Record<AmmoType, number>
  /** Current weapon slot (1-based). */
  weapon: number
  /** Which weapon slots are unlocked; index 1..4 (index 0 unused). */
  owned: boolean[]
  /** ms until the current weapon can fire again. */
  cooldown: number
  face: FaceState
  faceTimer: number
  /** ms since last hit, for the HUD damage flash + face reaction. */
  hurtTimer: number
}

export type FaceState = 'ok' | 'hurt' | 'grin' | 'dead'

export type EnemyState = 'idle' | 'chase' | 'hurt' | 'dying' | 'dead'

export interface Enemy {
  x: number
  y: number
  /** Index into Theme.enemies / SpriteFrames key. */
  kind: number
  health: number
  state: EnemyState
  /** Animation clock (ms) and resolved frame index. */
  anim: number
  frame: number
  /** Scratch: squared distance to player, recomputed each frame for the depth sort. */
  dist: number
  /** Cooldown (ms) between contact attacks. */
  attackCd: number
}

export interface Pickup {
  x: number
  y: number
  kind: 'ammo' | 'health'
  /** For ammo pickups: which pool to refill (defaults to 'candy'). */
  ammoType?: AmmoType
  amount: number
  taken: boolean
}

/** A single procedurally-drawn sprite frame: ABGR pixels + alpha in the high byte. */
export interface Frame {
  w: number
  h: number
  px: Uint32Array
}

export interface TextureAtlas {
  size: number
  /** One Uint32Array(size*size) per wall texture id (index 0 is texId 1). */
  tiles: Uint32Array[]
}

/** Keyed by `${kind}:${state}` → frame list; plus weapon frames under 'weapon:*'. */
export type SpriteFrames = Record<string, Frame[]>

export interface InputState {
  fwd: boolean
  back: boolean
  left: boolean
  right: boolean
  strafeL: boolean
  strafeR: boolean
  fire: boolean
  /** Edge-triggered: set by keydown, consumed by combat so one press = one shot. */
  firePressed: boolean
  /** Held 'use' key. */
  use: boolean
  /** Edge-triggered 'use' (open/close a door). */
  usePressed: boolean
  /** Pending weapon switch (slot 1..4), consumed by updateGame; null = none. */
  switchTo: number | null
}

export function newInput(): InputState {
  return {
    fwd: false, back: false, left: false, right: false, strafeL: false, strafeR: false,
    fire: false, firePressed: false, use: false, usePressed: false, switchTo: null,
  }
}

export type Phase = 'playing' | 'won' | 'lost'

export interface GameState {
  map: LevelMap
  player: Player
  enemies: Enemy[]
  pickups: Pickup[]
  tex: TextureAtlas
  sprites: SpriteFrames
  /** Live render resolution. Changes when the window is resized/maximized. */
  rw: number
  rh: number
  /** Per-column wall distance, for sprite depth-clipping. Length rw. */
  zbuf: Float32Array
  /** rw*rh ABGR pixels — a view over ImageData.data.buffer. */
  buf: Uint32Array
  image: ImageData
  input: InputState
  /** Muzzle-flash timer (ms remaining). */
  muzzle: number
  /** Weapon bob phase + a kick timer for recoil. */
  bob: number
  kick: number
  phase: Phase
  enemiesLeft: number
  /** Guards once-only win/lose side effects (toasts). */
  notified: boolean
  /** Precomputed distance→brightness LUT (0..1), indexed by quantized distance. */
  shadeLut: Float32Array
}

/** Snapshot the DOM HUD reads (throttled); decoupled from the 60fps pixel loop. */
export interface HudSnapshot {
  health: number
  armor: number
  /** Current weapon's ammo pool. */
  ammo: number
  maxAmmo: number
  weapon: number
  /** Which weapon slots are unlocked (index 1..4). */
  owned: boolean[]
  face: FaceState
  enemiesLeft: number
  phase: Phase
}
