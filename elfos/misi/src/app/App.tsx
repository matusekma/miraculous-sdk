import { MotionConfig } from 'motion/react'
import { CityView } from '../features/city/CityView'
import { IncidentQueue } from '../features/hud/IncidentQueue'
import { Inspector } from '../features/hud/Inspector'
import { StatusBar } from '../features/hud/StatusBar'
import { MinigameHost } from '../features/minigames/MinigameHost'
import { SettingsPanel } from '../features/settings/SettingsPanel'
import { useWorldRuntime } from '../runtime/useWorldRuntime'
import { useWorldStore } from '../state/worldStore'

export function App() {
  useWorldRuntime()
  const activeIncidentId = useWorldStore((state) => state.activeIncidentId)
  const world = useWorldStore((state) => state.world)
  const reducedMotion = useWorldStore((state) => state.reducedMotion)
  const closeIncident = useWorldStore((state) => state.closeIncident)
  const activeIncident = world.incidents.find((incident) => incident.id === activeIncidentId)

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <main className="observatory-shell">
        <StatusBar />
        <SettingsPanel />
        <div className="observatory-grid">
          <CityView />
          <Inspector />
        </div>
        <IncidentQueue />
        <footer className="observatory-footer"><span>North Pole relay 12 · deterministic session seed</span><span>Inactive city maps are held at their current moment</span></footer>
      </main>
      <MinigameHost incident={activeIncident} reducedMotion={reducedMotion} onClose={closeIncident} />
    </MotionConfig>
  )
}
