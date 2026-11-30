import { create } from 'zustand'
import { createInitialWorld } from '../world/cityData'
import { activateIncident, advanceWorld, finishIncident, startPortal } from '../world/simulation'
import type { World } from '../world/types'

type Selection =
  | { kind: 'elf'; id: string }
  | { kind: 'house'; id: string }
  | undefined

type WorldState = {
  world: World
  cityId: string
  selected: Selection
  activeIncidentId?: string
  travelingElfId?: string
  paused: boolean
  reducedMotion: boolean
  tick: (elapsed: number) => void
  setCity: (cityId: string) => void
  select: (selection: Selection) => void
  setPaused: (paused: boolean) => void
  setReducedMotion: (reducedMotion: boolean) => void
  assist: (incidentId: string) => void
  closeIncident: (completed: boolean) => void
  activatePortal: (portalId: string, elfId: string) => void
}

export const useWorldStore = create<WorldState>((set) => ({
  world: createInitialWorld(),
  cityId: 'northstar',
  selected: undefined,
  paused: false,
  reducedMotion: false,
  tick: (elapsed) => set((state) => {
    if (state.paused || state.activeIncidentId) return state
    const world = advanceWorld(state.world, state.cityId, elapsed)
    const travelingElf = state.travelingElfId ? world.elves.find((elf) => elf.id === state.travelingElfId) : undefined
    const cityId = travelingElf && travelingElf.cityId !== state.cityId && travelingElf.status === 'walking'
      ? travelingElf.cityId
      : state.cityId
    const travelingElfId = travelingElf?.status === 'transit' ? state.travelingElfId : undefined
    return { world, cityId, travelingElfId }
  }),
  setCity: (cityId) => set({ cityId, selected: undefined }),
  select: (selected) => set({ selected }),
  setPaused: (paused) => set({ paused }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  assist: (incidentId) => set((state) => ({
    world: activateIncident(state.world, incidentId),
    activeIncidentId: incidentId,
  })),
  closeIncident: (completed) => set((state) => {
    if (!state.activeIncidentId) return state
    return {
      world: finishIncident(state.world, state.activeIncidentId, completed),
      activeIncidentId: undefined,
    }
  }),
  activatePortal: (portalId, elfId) => set((state) => ({
    world: startPortal(state.world, portalId, elfId),
    travelingElfId: elfId,
  })),
}))
