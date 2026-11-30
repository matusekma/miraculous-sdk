import type { GameId, Manifest } from './contracts'

export const registry = {
  fireplace: {
    id: 'fireplace', title: 'Quiet the fireplace', version: 1,
    load: () => import('./games/Fireplace'),
  },
  lockpick: {
    id: 'lockpick', title: 'Unlock the front door', version: 1,
    load: () => import('./games/Lockpick'),
  },
  dog: {
    id: 'dog', title: 'A game of fetch', version: 1,
    load: () => import('./games/Dog'),
  },
} satisfies Record<GameId, Manifest>
