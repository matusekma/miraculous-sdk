import type { GameId, Manifest } from './contracts'

export const registry = {
  fireplace: {
    id: 'fireplace', title: 'Quiet the fireplace', version: 1,
    load: () => import('./games/Fireplace'),
  },
  lockpick: {
    id: 'lockpick', title: 'Turn the front-door key', version: 1,
    load: () => import('./games/Lockpick'),
  },
  'door-cleaning': {
    id: 'door-cleaning', title: 'Scrub the cabin door', version: 1,
    load: () => import('./games/DoorCleaning'),
  },
  dog: {
    id: 'dog', title: 'A game of fetch', version: 1,
    load: () => import('./games/Dog'),
  },
} satisfies Record<GameId, Manifest>
