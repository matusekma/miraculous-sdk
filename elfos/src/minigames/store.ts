import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { registry } from './registry.ts'
import { create } from 'zustand'
import type { ChallengeId, GameProps, Outcome, Session } from './contracts'
import { createCampaign, reserve, settle, stepCampaign, type Campaign } from './model.ts'

interface Platform {
  session: Session | null
  view: LazyExoticComponent<ComponentType<GameProps>> | null
  campaign: Campaign
  result: { outcome: Outcome; reason: string } | null
  reducedMotion: boolean
  open: (game: ChallengeId, house: number) => void
  phase: (phase: Session['phase']) => void
  finish: (id: string, outcome: Outcome, reason: string) => void
  close: () => void
  tick: () => void
  skip: (house: number) => void
  newNight: (seed: number) => void
}
let sequence = 0
export const useMinigames = create<Platform>((set, get) => ({
  session: null, view: null, campaign: createCampaign(2026), result: null,
  reducedMotion: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  open: (game, house) => {
    const s = get()
    if (s.session) return
    const stop = s.campaign.stops.find(stop => stop.house === house)
    if (!stop || stop.status !== 'waiting' || stop.incident !== game) return
    const id = `night-${++sequence}`
    const campaign = reserve(s.campaign, house, game, id)
    set({ view: lazy(registry[game].load), campaign, session: { id, game, seed: stop.seed, incidentId: String(house), phase: 'loading' }, result: null })
  },
  phase: phase => set(s => s.session ? { session: { ...s.session, phase } } : {}),
  finish: (id, outcome, reason) => {
    const s = get()
    if (!s.session || s.session.id !== id || ['result', 'error'].includes(s.session.phase)) return
    try {
      const campaign = settle(s.campaign, { sessionId: id, game: s.session.game, outcome, reason }, s.session.incidentId === undefined ? undefined : Number(s.session.incidentId))
      set({ campaign, result: { outcome, reason }, session: { ...s.session, phase: outcome === 'errored' ? 'error' : 'result' } })
    } catch (error) { set({ result: { outcome: 'errored', reason: error instanceof Error ? error.message : 'Settlement failed' }, session: { ...s.session, phase: 'error' } }) }
  },
  close: () => set({ session: null, view: null, result: null }),
  tick: () => { const s = get(); if (s.session?.phase !== 'running') set({ campaign: stepCampaign(s.campaign) }) },
  skip: house => set(s => ({ campaign: { ...s.campaign, stops: s.campaign.stops.map(stop => stop.house === house && stop.status === 'waiting' ? { ...stop, status: 'skipped' } : stop) } })),
  newNight: seed => set({ campaign: createCampaign(seed) }),
}))
