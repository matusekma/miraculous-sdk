import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { GameProps } from '../types'
import { adjustPick, advanceDoorHold, createDoorState, doorComplete, setMatchingPin } from './model'

export default function DoorGame({ onComplete }: GameProps) {
  const [state, setState] = useState(createDoorState)
  const [holding, setHolding] = useState(false)
  const [toggleHold, setToggleHold] = useState(false)
  const complete = useRef(false)
  const unlocked = state.pins.every(Boolean)

  useEffect(() => {
    if (!holding || !unlocked) return
    const timer = window.setInterval(() => setState((current) => advanceDoorHold(current, 10)), 110)
    return () => window.clearInterval(timer)
  }, [holding, unlocked])

  useEffect(() => {
    const stop = () => setHolding(false)
    const pauseWhenHidden = () => { if (document.visibilityState !== 'visible') stop() }
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', pauseWhenHidden)
    }
  }, [])

  useEffect(() => {
    if (doorComplete(state) && !complete.current) {
      complete.current = true
      onComplete()
    }
  }, [onComplete, state])

  const updatePick = (amount: number) => setState((current) => adjustPick(current, amount))
  const setPin = () => setState((current) => setMatchingPin(current))
  const toggleDoor = () => {
    if (toggleHold) setHolding((current) => !current)
  }

  return (
    <section className="game game-door" aria-label="Fictional latch release console">
      <div className={`door-art ${unlocked ? 'is-unlocked' : ''}`} aria-hidden="true">
        <div className="door-arch"><div className="door-panel" /><div className="door-glow" /></div>
        <div className="lock-dial" style={{ '--pick-angle': `${state.angle * 1.8 - 90}deg` } as CSSProperties}>
          <i /><i /><i />
        </div>
      </div>
      <div className="game-controls">
        <div className="pin-readout" aria-label="Latch pins">
          {state.pins.map((isSet, index) => <span key={index} className={isSet ? 'is-set' : ''}>Pin {index + 1} {isSet ? 'set' : 'waiting'}</span>)}
        </div>
        <div className="pick-controls">
          <button onClick={() => updatePick(-3)} aria-label="Decrease fictional pick angle">◀</button>
          <output aria-label="Pick angle">Pick angle {state.angle}°</output>
          <button onClick={() => updatePick(3)} aria-label="Increase fictional pick angle">▶</button>
          <button className="secondary-action" onClick={setPin}>Set pin</button>
        </div>
        <div className="hold-row">
          <button
            className={`hold-control ${holding ? 'is-active' : ''}`}
            disabled={!unlocked}
            onPointerDown={() => !toggleHold && setHolding(true)}
            onPointerUp={() => !toggleHold && setHolding(false)}
            onPointerLeave={() => !toggleHold && setHolding(false)}
            onPointerCancel={() => setHolding(false)}
            onKeyDown={(event) => { if (!toggleHold && event.key === ' ') setHolding(true) }}
            onKeyUp={() => !toggleHold && setHolding(false)}
            onClick={toggleDoor}
            aria-label={toggleHold ? 'Toggle door hold' : 'Hold the door open with Space'}
          >
            {holding ? 'Holding door open…' : 'Hold door for passage'}
          </button>
          <label className="toggle-label"><input type="checkbox" checked={toggleHold} onChange={(event) => { setToggleHold(event.target.checked); setHolding(false) }} /> Toggle-to-hold</label>
        </div>
        <div className="meter" aria-label={`Passage clearance ${state.held}%`}><span style={{ width: `${state.held}%` }} /></div>
        <p className="assistive-note">Use the arrow controls to find each fictional pin. Once open, hold Space or enable toggle-to-hold.</p>
      </div>
    </section>
  )
}
