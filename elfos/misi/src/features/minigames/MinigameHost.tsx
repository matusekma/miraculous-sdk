import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { minigames } from '../../minigames/registry'
import type { Incident } from '../../world/types'

type Props = {
  incident: Incident | undefined
  reducedMotion: boolean
  onClose: (completed: boolean) => void
}

type BoundaryProps = {
  children: ReactNode
  onRecover: () => void
}

type BoundaryState = { failed: boolean }

class GameBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }


  render() {
    if (this.state.failed) {
      return <div className="game-error"><p>That response module could not load.</p><button onClick={this.props.onRecover}>Return to observatory</button></div>
    }
    return this.props.children
  }
}

export function MinigameHost({ incident, reducedMotion, onClose }: Props) {
  const [completed, setCompleted] = useState(false)
  const resolved = useRef(false)
  const game = incident ? minigames[incident.gameId] : undefined

  useEffect(() => {
    setCompleted(false)
    resolved.current = false
  }, [incident?.id])

  if (!incident || !game) return null
  const Game = game.component
  const finish = () => {
    if (!resolved.current) {
      resolved.current = true
      setCompleted(true)
    }
  }
  const close = (wasCompleted: boolean) => {
    if (resolved.current && !wasCompleted) return
    resolved.current = true
    onClose(wasCompleted)
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) close(completed) }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={`minigame-dialog ${reducedMotion ? 'reduce-motion' : ''}`} aria-describedby="game-instructions">
          <header className="dialog-header">
            <div><p className="eyebrow">{game.eyebrow}</p><Dialog.Title>{game.title}</Dialog.Title></div>
            <button className="quiet-button" onClick={() => close(false)}>Abandon response</button>
          </header>
          <Dialog.Description id="game-instructions" className="game-instructions">{game.instructions}</Dialog.Description>
          {completed ? (
            <div className="game-result" role="status"><span className="result-star">✦</span><h3>Signal restored</h3><p>{game.actionLabel} is complete. {incident.elfId.replace('elf-', '')} is back on route.</p><button className="primary-action" onClick={() => close(true)}>Return to map</button></div>
          ) : (
            <GameBoundary onRecover={() => close(false)}>
              <Suspense fallback={<div className="game-loading">Warming up response instruments…</div>}>
                <Game onComplete={finish} reducedMotion={reducedMotion} />
              </Suspense>
            </GameBoundary>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
