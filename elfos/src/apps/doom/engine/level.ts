/**
 * Hand-authored level. You start inside Santa's cozy cabin (log walls + a fireplace),
 * sealed by one gift-vault door; beyond it sprawls the workshop maze of gremlins, with a
 * wreath-framed exit in the far corner.
 *
 * Authored as text rows, compiled to a Uint8Array.
 *   '#' brick(1) · 'I' ice(2) · 'C' candy(3) · 'E' exit-wreath(4)
 *   'D' door(5) · 'W' cabin-log(6) · 'F' fireplace(7) · ' ' empty
 * Door cells also populate `doors[]` / `openAmt`. Spawns/pickups are placed separately.
 */
import type { Door, Enemy, LevelMap, Pickup } from './types'

const DOOR_TEX = 5

const ROWS = [
  '##################',
  '#WWWWFWW         #',
  '#      W  ##C## I#',
  '#      D  #   #  #',
  '#      W  #####  #',
  '#WWWWWWW         #',
  '#                #',
  '# ###    ##C###  #',
  '#     #          #',
  '#    I#  C  ###  #',
  '# ##  #  #       #',
  '#        #  #I   #',
  '#  C##      # #  #',
  '#        ##C  #  #',
  '# #   ###   #C#  #',
  '#   I     #      #',
  '#   ##C   #     E#',
  '##################',
]

const CH: Record<string, number> = { '#': 1, I: 2, C: 3, E: 4, D: DOOR_TEX, W: 6, F: 7 }

export function buildLevel(): LevelMap {
  const h = ROWS.length
  const w = ROWS[0].length
  const cells = new Uint8Array(w * h)
  const openAmt = new Float32Array(w * h)
  const doors: Door[] = []
  let exit: LevelMap['exit'] = null
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = ROWS[y][x] ?? ' '
      const id = CH[c] ?? 0
      const i = y * w + x
      cells[i] = id
      if (id === 4) exit = { x, y }
      if (id === DOOR_TEX) doors.push({ cell: i, mx: x, my: y, open: 0, target: 0, timer: 4000 })
    }
  }
  return {
    w,
    h,
    cells,
    floor: 0, // filled by theme palette at init
    ceiling: 0,
    spawn: { x: 2.5, y: 2.5, angle: 0 }, // inside the cabin, facing +x toward the door
    exit,
    doors,
    openAmt,
    doorTex: DOOR_TEX,
  }
}

/** Enemy spawns (tile centers) — all out in the maze, none inside the sealed cabin. */
export function buildEnemies(): Enemy[] {
  const spots: Array<[number, number, number]> = [
    [16.5, 3.5, 1],
    [8.5, 2.5, 0],
    [2.5, 8.5, 0],
    [11.5, 8.5, 1],
    [5.5, 10.5, 0],
    [13.5, 10.5, 0],
    [2.5, 13.5, 1],
    [8.5, 12.5, 0],
    [16.5, 13.5, 1],
    [6.5, 15.5, 0],
  ]
  return spots.map(([x, y, kind]) => ({
    x, y, kind,
    health: 0, // set from theme recipe at init
    state: 'idle' as const,
    anim: 0,
    frame: 0,
    dist: 0,
    attackCd: 0,
  }))
}

/** Pickups (tile centers). One present waits just inside the cabin; the rest out in the maze. */
export function buildPickups(): Pickup[] {
  return [
    { x: 4.5, y: 4.5, kind: 'ammo', ammoType: 'candy', amount: 20, taken: false },
    { x: 8.5, y: 3.5, kind: 'ammo', ammoType: 'snow', amount: 8, taken: false },
    { x: 16.5, y: 5.5, kind: 'ammo', ammoType: 'tinsel', amount: 60, taken: false },
    { x: 2.5, y: 16.5, kind: 'ammo', ammoType: 'gift', amount: 3, taken: false },
    { x: 8.5, y: 10.5, kind: 'ammo', ammoType: 'snow', amount: 8, taken: false },
    { x: 16.5, y: 11.5, kind: 'health', amount: 30, taken: false },
    { x: 2.5, y: 11.5, kind: 'health', amount: 30, taken: false },
  ]
}
