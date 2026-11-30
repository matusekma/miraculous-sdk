import { useWorldStore } from '../../state/worldStore'
import { getHouse } from '../../world/types'

export function Inspector() {
  const world = useWorldStore((state) => state.world)
  const cityId = useWorldStore((state) => state.cityId)
  const selected = useWorldStore((state) => state.selected)
  const select = useWorldStore((state) => state.select)
  const assist = useWorldStore((state) => state.assist)
  const activatePortal = useWorldStore((state) => state.activatePortal)
  const selectedElf = selected?.kind === 'elf' ? world.elves.find((elf) => elf.id === selected.id) : undefined
  const selectedHouse = selected?.kind === 'house' ? getHouse(world, selected.id) : undefined

  if (selectedElf) {
    const destination = getHouse(world, selectedElf.destinationId)
    const incident = world.incidents.find((item) => item.elfId === selectedElf.id)
    return (
      <aside className="inspector" aria-live="polite">
        <p className="eyebrow">Elf signal</p><h2>{selectedElf.name}</h2><p className="inspector-role">{selectedElf.role}</p>
        <dl><div><dt>State</dt><dd>{selectedElf.status.replace('-', ' ')}</dd></div><div><dt>Heading</dt><dd>{destination?.name ?? 'Route resolving'}</dd></div><div><dt>Visit cycle</dt><dd>#{selectedElf.visit + 1}</dd></div></dl>
        {incident ? <button className="primary-action" onClick={() => assist(incident.id)}>Assist {selectedElf.name}</button> : <p className="inspector-tip">Select a portal house to route this elf across the winter network.</p>}
        <button className="quiet-button" onClick={() => select(undefined)}>Clear selection</button>
      </aside>
    )
  }

  if (selectedHouse) {
    const incident = world.incidents.find((item) => item.houseId === selectedHouse.id)
    const portal = selectedHouse.portalId ? world.portals.find((item) => item.id === selectedHouse.portalId) : undefined
    const traveler = world.elves.find((elf) => elf.cityId === cityId && elf.status === 'walking')
    const destination = portal ? getHouse(world, portal.toHouseId) : undefined
    const canTravel = Boolean(portal && traveler && portal.stage === 'idle')
    return (
      <aside className="inspector" aria-live="polite">
        <p className="eyebrow">Response point</p><h2>{selectedHouse.name}</h2><p className="inspector-role">{selectedHouse.resident}</p>
        <dl><div><dt>Module</dt><dd>{selectedHouse.capability}</dd></div><div><dt>Signal</dt><dd>{incident ? 'assistance required' : 'nominal'}</dd></div>{portal && <div><dt>Gate</dt><dd>{portal.stage}</dd></div>}</dl>
        {incident && <button className="primary-action" onClick={() => assist(incident.id)}>Assist on site</button>}
        {portal && <div className="portal-card"><p>Connects to <b>{destination?.name}</b></p>{canTravel && traveler ? <button className="portal-button" onClick={() => activatePortal(portal.id, traveler.id)}>Send {traveler.name} through portal</button> : <p>{portal.stage === 'obstructed' ? 'Gate needs alignment response.' : 'No available runner at this city.'}</p>}</div>}
        <button className="quiet-button" onClick={() => select(undefined)}>Clear selection</button>
      </aside>
    )
  }

  const city = world.cities.find((item) => item.id === cityId)
  return (
    <aside className="inspector inspector-empty">
      <p className="eyebrow">Observatory guidance</p><h2>{city?.name}</h2><p>Routes are live. Select an elf to inspect their heading, a house to inspect its instrument, or an incident to help a waiting runner.</p>
      <div className="guidance-steps"><span>01 <b>Watch</b> the white routes</span><span>02 <b>Assist</b> arrival signals</span><span>03 <b>Route</b> through brass gates</span></div>
    </aside>
  )
}
