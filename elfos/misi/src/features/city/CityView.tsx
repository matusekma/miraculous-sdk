import { useWorldStore } from '../../state/worldStore'
import { CityScene } from './CityScene'

export function CityView() {
  const world = useWorldStore((state) => state.world)
  const cityId = useWorldStore((state) => state.cityId)
  const selected = useWorldStore((state) => state.selected)
  const reducedMotion = useWorldStore((state) => state.reducedMotion)
  const select = useWorldStore((state) => state.select)
  const city = world.cities.find((item) => item.id === cityId)

  if (!city) return null
  const elves = world.elves.filter((elf) => elf.cityId === city.id)

  return (
    <section className="city-view" aria-label="Live city map">
      <div className="map-topline">
        <div><p className="eyebrow">Live city instrument</p><h1>{city.name}</h1><p>{city.subtitle}</p></div>
        <div className="map-controls" aria-label="Map controls"><button onClick={() => select(undefined)}>Fit map</button><span className="map-scale">100% · north-up</span></div>
      </div>
      <div className="map-frame">
        <CityScene
          city={city}
          elves={elves}
          portals={world.portals}
          selectedId={selected?.id}
          reducedMotion={reducedMotion}
          onSelectHouse={(id) => select({ kind: 'house', id })}
          onSelectElf={(id) => select({ kind: 'elf', id })}
        />
        <div className="map-legend" aria-label="Map legend"><span><i className="legend-elf" />Elf route</span><span><i className="legend-house" />Response point</span><span><i className="legend-portal" />Winter portal</span></div>
      </div>
      <details className="entity-list">
        <summary>Open semantic map list</summary>
        <div><strong>Houses</strong>{city.houses.map((house) => <button key={house.id} onClick={() => select({ kind: 'house', id: house.id })}>{house.name} · {house.capability}</button>)}</div>
        <div><strong>Elves</strong>{elves.map((elf) => <button key={elf.id} onClick={() => select({ kind: 'elf', id: elf.id })}>{elf.name} · {elf.status.replace('-', ' ')}</button>)}</div>
      </details>
    </section>
  )
}
