import { Component, lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react'
import { Logo } from '../components/Logo'
import './sleigh-city.css'

const SleighCity = lazy(() => import('./SleighCity'))

class GameBoundary extends Component<{ children: ReactNode; onExit: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { console.error('Sleigh City could not start:', error) }
  render() {
    return this.state.failed ? <div className="sleigh-message" role="alert"><span>✦</span><h1>A little turbulence.</h1><p>The 3D city could not load. Check your connection and WebGL support, then try again.</p><button onClick={this.props.onExit}>Return to ElfOS</button></div> : this.props.children
  }
}

export function Takeover({ onExit }: { onExit: () => void }) {
  const [playing, setPlaying] = useState(false)
  if (playing) return <GameBoundary onExit={onExit}><Suspense fallback={<div className="sleigh-loading" role="status"><h2>Opening Sleigh City…</h2><button onClick={onExit}>Return to ElfOS</button></div>}><SleighCity onExit={onExit} /></Suspense></GameBoundary>
  return <div className="sleigh-reveal" onKeyDown={e => { if (e.key === 'Escape') onExit() }}>
    <div className="sleigh-flash" aria-hidden />
    <div className="sleigh-shockwave" aria-hidden />
    <div className="sleigh-shards" aria-hidden>{Array.from({ length: 40 }, (_, i) => {
      const angle = i / 40 * Math.PI * 2, distance = 30 + (i % 4) * 9
      return <i key={i} style={{ '--dx': `${Math.cos(angle) * distance}vmax`, '--dy': `${Math.sin(angle) * distance}vmax`, '--spin': `${i * 67}deg`, '--color': ['#3fe0c5', '#ffc857', '#ff4d6d', '#f4f7ff'][i % 4] } as CSSProperties} />
    })}</div>
    <button className="sleigh-reveal-exit" onClick={onExit}>← Back to ElfOS</button>
    <div className="sleigh-reveal-content"><span className="sleigh-eyebrow">YOU WEREN’T SUPPOSED TO FIND THIS.</span><button autoFocus className="sleigh-portal" onClick={() => setPlaying(true)} aria-label="Enter Sleigh City"><Logo size={240} forceClassic /><strong>Elf<span>OS</span></strong><span className="sleigh-portal-cta">CLICK THE LOGO. GO OFF DUTY. ↗</span></button><p>One sleigh. A whole city. Unlimited candy.</p><span className="sleigh-reveal-edition">SLEIGH CITY / SECRET HOLIDAY EDITION</span></div>
  </div>
}
