import { createInitialWorld } from './cityData'
import { advanceWorld, finishIncident, startPortal } from './simulation'

describe('world simulation', () => {
  it('repeats the same arrivals and incidents for the same seed', () => {
    const first = advanceWorld(createInitialWorld(), 'northstar', 1400)
    const second = advanceWorld(createInitialWorld(), 'northstar', 1400)

    expect(second).toEqual(first)
    expect(first.incidents.length).toBeGreaterThan(0)
  })

  it('does not advance an inactive city', () => {
    const world = createInitialWorld()
    const before = world.elves.filter((elf) => elf.cityId === 'moonharbor')
    const after = advanceWorld(world, 'northstar', 2000).elves.filter((elf) => elf.cityId === 'moonharbor')

    expect(after).toEqual(before)
  })

  it('creates at most one incident for an elf visit and releases them once resolved', () => {
    const world = advanceWorld(createInitialWorld(), 'northstar', 1400)
    const incident = world.incidents[0]
    const waiting = world.elves.find((elf) => elf.id === incident.elfId)
    const resolved = finishIncident(world, incident.id, true)
    const released = resolved.elves.find((elf) => elf.id === incident.elfId)

    expect(waiting?.status).toBe('awaiting-assistance')
    expect(resolved.incidents).not.toContainEqual(incident)
    expect(released?.status).toBe('walking')
  })

  it('moves a selected runner through an idle portal only once', () => {
    const world = createInitialWorld()
    const traveler = world.elves.find((elf) => elf.id === 'elf-cia')!
    const started = startPortal(world, 'aurora-arch', traveler.id)
    const afterDial = advanceWorld(started, 'northstar', 330)
    const afterOpen = advanceWorld(afterDial, 'northstar', 390)

    expect(afterOpen.elves.find((elf) => elf.id === traveler.id)?.cityId).toBe('moonharbor')
    expect(afterOpen.portals.find((portal) => portal.id === 'aurora-arch')?.stage).toBe('transit')
  })
})
