import { lazy } from 'react'
import type { GameDefinition } from './types'

export const minigames: Record<GameDefinition['id'], GameDefinition> = {
  fireplace: {
    id: 'fireplace',
    title: 'Fireplace suppression',
    eyebrow: 'Hearth response module',
    instructions: 'Cool each ember grate with the snow-foam nozzle before the hearth flares.',
    actionLabel: 'Contain the embers',
    component: lazy(() => import('./fireplace/FireplaceGame')),
  },
  door: {
    id: 'door',
    title: 'Latch & hold',
    eyebrow: 'Passage response module',
    instructions: 'Set the fictional latch pins, then keep the service door open until your runner clears it.',
    actionLabel: 'Clear the passage',
    component: lazy(() => import('./door/DoorGame')),
  },
  gate: {
    id: 'gate',
    title: 'Winter portal alignment',
    eyebrow: 'Transit response module',
    instructions: 'Scrub cookie frost from the brass ring, align its markers, and re-engage the aurora gate.',
    actionLabel: 'Restore the gate',
    component: lazy(() => import('./gate/GateGame')),
  },
}
