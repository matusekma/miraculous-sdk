import { useEffect, useState } from 'react'
import { useOS } from './store/os'
import { Village } from './three/Village'
import { VillageLabels } from './three/VillageLabels'
import { Boot } from './components/Boot'
import { Desktop } from './components/Desktop'
import { useMinigames } from './minigames/store'
import { useSimulation } from './lib/useSimulation'
import { Takeover } from './sleigh-city/Takeover'

export default function App() {
  const [takeover, setTakeover] = useState(false)
  const [returning, setReturning] = useState(false)
  return takeover
    ? <Takeover onExit={() => { setTakeover(false); setReturning(true) }} />
    : <DesktopSession onSecret={() => setTakeover(true)} returning={returning} />
}

// Unmount the desktop and its listeners/simulation during the 3D takeover.
// OS windows and factory data remain in their existing Zustand stores.
function DesktopSession({ onSecret, returning }: { onSecret: () => void; returning: boolean }) {
  const gameActive = useMinigames(s => !!s.session)
  const phase = useOS((s) => s.phase)
  useSimulation()

  useEffect(() => {
    if (new URLSearchParams(location.search).has('skipboot')) useOS.getState().setPhase('desktop')
  }, [])

  return (
    <>
      {(phase === 'splash' || phase === 'desktop') && (
        <div className="wallpaper" inert={gameActive}>
          {!gameActive && <><Village /><VillageLabels /></>}
        </div>
      )}
      <div className="frost" aria-hidden />
      <div className="eve-vignette" aria-hidden />
      {phase === 'desktop' ? <Desktop /> : <Boot />}
      {phase === 'desktop' && !gameActive && <button className="sleigh-secret" aria-label="A curious snowflake" onClick={onSecret} autoFocus={returning}>❄</button>}
    </>
  )
}
