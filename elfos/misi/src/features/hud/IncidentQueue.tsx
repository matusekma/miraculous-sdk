import { useWorldStore } from '../../state/worldStore'

const gameLabel = { fireplace: 'Hearth', door: 'Latch', gate: 'Gate' }

export function IncidentQueue() {
  const incidents = useWorldStore((state) => state.world.incidents)
  const cityId = useWorldStore((state) => state.cityId)
  const world = useWorldStore((state) => state.world)
  const assist = useWorldStore((state) => state.assist)
  const cityIncidents = incidents.filter((incident) => incident.cityId === cityId)

  return (
    <section className="incident-queue" aria-label="Assistance queue">
      <div className="queue-heading"><div><p className="eyebrow">Arrival signals</p><h2>{cityIncidents.length ? `${cityIncidents.length} response ${cityIncidents.length === 1 ? 'needed' : 'needed'}` : 'Routes are clear'}</h2></div><span className={cityIncidents.length ? 'signal-dot is-lit' : 'signal-dot'} /></div>
      {cityIncidents.length ? <div className="incident-list">{cityIncidents.map((incident) => {
        const elf = world.elves.find((item) => item.id === incident.elfId)
        const house = world.cities.flatMap((city) => city.houses).find((item) => item.id === incident.houseId)
        return <article className="incident" key={incident.id}><span className={`incident-icon ${incident.gameId}`}>{incident.gameId.slice(0, 1)}</span><div><b>{elf?.name} is waiting</b><p>{gameLabel[incident.gameId]} response · {house?.name}</p></div><button className="primary-action" onClick={() => assist(incident.id)}>{incident.status === 'active' ? 'In progress' : 'Assist'}</button></article>
      })}</div> : <p className="queue-clear">Elves keep moving while this city’s instruments read nominal.</p>}
    </section>
  )
}
