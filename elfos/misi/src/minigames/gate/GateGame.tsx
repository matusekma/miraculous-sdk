import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { GameProps } from '../types'
import { createGateState, gateAligned, gateClean, gateComplete, rotateGate, scrubPatch } from './model'

const sectorNames = ['North arc', 'East arc', 'South arc', 'West arc']

export default function GateGame({ onComplete }: GameProps) {
  const [state, setState] = useState(createGateState)
  const [selected, setSelected] = useState(0)
  const [scrubbing, setScrubbing] = useState(false)
  const [engaged, setEngaged] = useState(false)
  const complete = useRef(false)
  const clean = gateClean(state)
  const aligned = gateAligned(state)

  useEffect(() => {
    if (!scrubbing) return
    const timer = window.setInterval(() => setState((current) => scrubPatch(current, selected, 12)), 110)
    return () => window.clearInterval(timer)
  }, [scrubbing, selected])

  useEffect(() => {
    const stop = () => setScrubbing(false)
    const pauseWhenHidden = () => { if (document.visibilityState !== 'visible') stop() }
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', pauseWhenHidden)
    }
  }, [])

  useEffect(() => {
    if (gateComplete(state, engaged) && !complete.current) {
      complete.current = true
      onComplete()
    }
  }, [engaged, onComplete, state])

  const rotate = (amount: number) => setState((current) => rotateGate(current, amount))

  return (
    <section className="game game-gate" aria-label="Winter portal alignment console">
      <div className={`gate-art ${aligned ? 'is-aligned' : ''}`} aria-hidden="true">
        <div className="gate-ring" style={{ '--gate-rotation': `${state.rotation}deg` } as CSSProperties}>
          {state.patches.map((value, index) => <b key={index} className={`cookie cookie-${index}`} style={{ opacity: `${1 - value / 100}` }} />)}
          <i /><i /><i /><i />
        </div>
        <div className="gate-core" />
      </div>
      <div className="game-controls">
        <div className="choice-row" role="group" aria-label="Choose cookie patch">
          {state.patches.map((value, index) => (
            <button key={sectorNames[index]} className={selected === index ? 'choice is-selected' : 'choice'} onClick={() => setSelected(index)} aria-pressed={selected === index}>
              {sectorNames[index]} <span>{value}%</span>
            </button>
          ))}
        </div>
        <button
          className={`hold-control ${scrubbing ? 'is-active' : ''}`}
          onPointerDown={() => setScrubbing(true)}
          onPointerUp={() => setScrubbing(false)}
          onPointerLeave={() => setScrubbing(false)}
          onPointerCancel={() => setScrubbing(false)}
          onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') setScrubbing(true) }}
          onKeyUp={() => setScrubbing(false)}
          aria-label={`Hold to scrub ${sectorNames[selected]}`}
        >
          {scrubbing ? 'Scrubbing frost-cookie…' : 'Hold scrubber to clear'}
        </button>
        <div className="alignment-controls">
          <button disabled={!clean} onClick={() => rotate(-15)}>Rotate left</button>
          <output>{clean ? `Ring bearing ${state.rotation}°` : 'Clear every patch to unlock ring'}</output>
          <button disabled={!clean} onClick={() => rotate(15)}>Rotate right</button>
          <button className="secondary-action" disabled={!aligned} onClick={() => setEngaged(true)}>Engage portal</button>
        </div>
        <p className="assistive-note">Clear every cookie patch first. Then rotate the ring to 90° and engage it.</p>
      </div>
    </section>
  )
}
