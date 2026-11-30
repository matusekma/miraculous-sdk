import { useWorldStore } from '../../state/worldStore'

export function StatusBar() {
  const world = useWorldStore((state) => state.world)
  const cityId = useWorldStore((state) => state.cityId)
  const paused = useWorldStore((state) => state.paused)
  const setPaused = useWorldStore((state) => state.setPaused)
  const setCity = useWorldStore((state) => state.setCity)
  const activeElves = world.elves.filter((elf) => elf.cityId === cityId).length
  const incidentCount = world.incidents.length

  return (
    <header className="status-bar">
      <div className="brand" aria-label="ElfOS Command Observatory"><span className="brand-mark"><i /><i /><i /></span><span><b>ElfOS</b><small>Command observatory</small></span></div>
      <nav className="city-tabs" aria-label="City maps">
        {world.cities.map((city) => <button key={city.id} className={city.id === cityId ? 'is-active' : ''} onClick={() => setCity(city.id)}>{city.name}</button>)}
      </nav>
      <div className="status-actions">
        <span className="status-chip"><b>{activeElves}</b> active elves</span>
        <span className={incidentCount ? 'status-chip has-alert' : 'status-chip'}><b>{incidentCount}</b> signals</span>
        <button className={paused ? 'pause-button is-paused' : 'pause-button'} onClick={() => setPaused(!paused)} aria-pressed={paused}>{paused ? 'Resume world' : 'Pause world'}</button>
      </div>
    </header>
  )
}
