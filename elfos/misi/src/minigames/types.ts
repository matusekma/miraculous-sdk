import type { ComponentType, LazyExoticComponent } from 'react'
import type { GameId } from '../world/types'

export type GameProps = {
  onComplete: () => void
  reducedMotion: boolean
}

export type GameDefinition = {
  id: GameId
  title: string
  eyebrow: string
  instructions: string
  actionLabel: string
  component: LazyExoticComponent<ComponentType<GameProps>>
}
