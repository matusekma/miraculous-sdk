import { createElement, Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { registry } from './registry'
import { useMinigames } from './store'
import type { Outcome } from './contracts'
import './minigames.css'

class GameBoundary extends Component<{ children: ReactNode; onError: (message: string) => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { this.props.onError(error.message) }
  render() { return this.state.failed ? null : this.props.children }
}
function Loaded({ children, id }: { children: ReactNode; id: string }) {
  useEffect(() => { const s = useMinigames.getState(); if (s.session?.id === id && s.session.phase === 'loading') s.phase('running') }, [id])
  return children
}
export function MinigameHost() {
  const session = useMinigames(s => s.session)
  const result = useMinigames(s => s.result)
  const reducedMotion = useMinigames(s => s.reducedMotion)
  const dialog = useRef<HTMLDialogElement>(null)
  const [abandonId, setAbandonId] = useState<string | null>(null)
  const abandon = abandonId === session?.id
  const View = useMinigames(s => s.view)
  const open = !!session
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const element = dialog.current!
    element.showModal()
    return () => { element.close(); previous?.focus() }
  }, [open])
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => useMinigames.setState({ reducedMotion: query.matches })
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!open) return
    const pause = () => { const s = useMinigames.getState(); if (s.session?.phase === 'running') s.phase('paused') }
    const visibility = () => { if (document.hidden) pause() }
    window.addEventListener('blur', pause); document.addEventListener('visibilitychange', visibility)
    return () => { window.removeEventListener('blur', pause); document.removeEventListener('visibilitychange', visibility) }
  }, [open])
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    const target = session?.phase === 'running' ? element.querySelector<HTMLElement>('.mg-scene[tabindex], .mg-accessible-controls summary') : element.querySelector<HTMLElement>('.mg-message button')
    target?.focus()
  }, [session?.id, session?.phase])
  const id = session?.id
  const complete = useCallback((outcome: Outcome, reason: string) => { if (id) useMinigames.getState().finish(id, outcome, reason) }, [id])
  if (!session || !View) return null
  const manifest = registry[session.game]
  const back = () => {
    useMinigames.getState().close()
  }
  const terminal = ['result', 'error'].includes(session.phase)
  return <dialog ref={dialog} className="mg-host glass" aria-labelledby="mg-title" aria-describedby="mg-description" onCancel={e => { e.preventDefault(); if (session.phase === 'running') useMinigames.getState().phase('paused') }}>
    <header className="mg-heading"><div><h2 id="mg-title">{manifest.title}</h2><p id="mg-description">Frostpine night shift · {session.phase}</p></div><button onClick={() => useMinigames.getState().phase('paused')} disabled={terminal || session.phase === 'loading'}>Pause</button></header>
    {session.phase === 'loading' && <p role="status">Opening the village…</p>}
    {session.phase === 'paused' && <section className="mg-message"><h3>Shift paused</h3><p>Your map continues while this obstacle is paused.</p><button onClick={() => { setAbandonId(null); useMinigames.getState().phase('running') }}>Continue</button><button onClick={() => setAbandonId(session.id)}>Abandon attempt…</button>{abandon && <div><p>The elf will keep waiting. Abandon this attempt?</p><button onClick={() => complete('abandoned', 'Attempt abandoned. The same incident can be retried.')}>Confirm abandon</button><button onClick={() => setAbandonId(null)}>Keep playing</button></div>}</section>}
    {terminal && <section className="mg-message" role="status"><h3>{result?.outcome === 'succeeded' ? 'A little Christmas magic' : result?.outcome === 'errored' ? 'The game could not continue' : 'The elf is still waiting'}</h3><p>{result?.reason}</p><button onClick={back}>Return to map</button></section>}
    {!terminal && <div hidden={session.phase !== 'running'} inert={session.phase !== 'running'}><GameBoundary key={session.id} onError={message => complete('errored', `Unable to load or render this game: ${message}. Return to the map to retry.`)}><Suspense fallback={null}><Loaded id={session.id}>{createElement(View, { session, active: session.phase === 'running', reducedMotion, complete })}</Loaded></Suspense></GameBoundary></div>}
    <footer>Local play only · No telemetry · Progress resets on reload · Escape pauses</footer>
  </dialog>
}
