import type { ComponentType } from 'react'

export type ChallengeId = 'fireplace' | 'lockpick' | 'door-cleaning' | 'dog'
export type GameId = ChallengeId
export type Outcome = 'succeeded' | 'failed' | 'abandoned' | 'errored'
export type Phase = 'loading' | 'running' | 'paused' | 'result' | 'error'
export interface Session {
  id: string
  game: GameId
  seed: number
  incidentId?: string
  phase: Phase
}
export interface GameResult {
  sessionId: string
  game: GameId
  outcome: Outcome
  reason: string
}
export interface GameProps {
  session: Session
  active: boolean
  reducedMotion: boolean
  complete: (outcome: Outcome, reason: string) => void
}
export interface Manifest {
  id: GameId
  title: string
  version: 1
  load: () => Promise<{ default: ComponentType<GameProps> }>
}
