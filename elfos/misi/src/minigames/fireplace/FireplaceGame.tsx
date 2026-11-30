import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { GameProps } from '../types'
import { createFireplaceState, fireplaceComplete, suppressEmber } from './model'

const zoneNames = ['Left grate', 'Centre grate', 'Right grate']

export default function FireplaceGame({ onComplete }: GameProps) {
  const [state, setState] = useState(createFireplaceState)
  const [selected, setSelected] = useState(0)
  const [spraying, setSpraying] = useState(false)
  const completed = useRef(false)

  useEffect(() => {
    if (!spraying) return
    const timer = window.setInterval(() => setState((current) => suppressEmber(current, selected, 12)), 110)
    return () => window.clearInterval(timer)
  }, [selected, spraying])

  useEffect(() => {
    const stop = () => setSpraying(false)
    const pauseWhenHidden = () => { if (document.visibilityState !== 'visible') stop() }
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', pauseWhenHidden)
    }
  }, [])

  useEffect(() => {
    if (fireplaceComplete(state) && !completed.current) {
      completed.current = true
      onComplete()
    }
  }, [onComplete, state])

  const startSpraying = () => setSpraying(true)
  const stopSpraying = () => setSpraying(false)

  return (
    <section className="game game-fireplace" aria-label="Fireplace suppression console">
      <div className="fireplace-art" aria-hidden="true">
        <div className="chimney-cap" />
        <div className="fire-box">
          {state.zones.map((value, index) => (
            <div key={zoneNames[index]} className="ember" style={{ '--ember-level': `${100 - value}%` } as CSSProperties} />
          ))}
        </div>
        <div className={`nozzle ${spraying ? 'is-spraying' : ''}`} />
      </div>
      <div className="game-controls">
        <div className="choice-row" role="group" aria-label="Choose ember zone">
          {state.zones.map((value, index) => (
            <button key={zoneNames[index]} className={selected === index ? 'choice is-selected' : 'choice'} onClick={() => setSelected(index)} aria-pressed={selected === index}>
              {zoneNames[index]} <span>{value}%</span>
            </button>
          ))}
        </div>
        <button
          className={`hold-control ${spraying ? 'is-active' : ''}`}
          onPointerDown={startSpraying}
          onPointerUp={stopSpraying}
          onPointerLeave={stopSpraying}
          onPointerCancel={stopSpraying}
          onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') startSpraying() }}
          onKeyUp={stopSpraying}
          aria-label={`Hold to suppress ${zoneNames[selected]}`}
        >
          {spraying ? 'Suppressing ember…' : 'Hold nozzle to suppress'}
        </button>
        <p className="assistive-note">Hold the nozzle or hold Space/Enter. Progress is time-based, not click-based.</p>
      </div>
    </section>
  )
}
