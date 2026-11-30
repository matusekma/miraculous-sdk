import { useEffect } from 'react'
import { useOS } from './store/os'
import { Village } from './three/Village'
import { VillageLabels } from './three/VillageLabels'
import { Boot } from './components/Boot'
import { Desktop } from './components/Desktop'
import { useMinigames } from './minigames/store'
import { useSimulation } from './lib/useSimulation'

export default function App() {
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
    </>
  )
}
