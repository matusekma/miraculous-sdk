import { useWorldStore } from '../../state/worldStore'

export function SettingsPanel() {
  const reducedMotion = useWorldStore((state) => state.reducedMotion)
  const setReducedMotion = useWorldStore((state) => state.setReducedMotion)

  return (
    <details className="settings-panel">
      <summary aria-label="Accessibility settings">Settings</summary>
      <div><p className="eyebrow">Access settings</p><label><input type="checkbox" checked={reducedMotion} onChange={(event) => setReducedMotion(event.target.checked)} /> Reduce route and portal motion</label><p>Progress lasts for this browser session only.</p></div>
    </details>
  )
}
