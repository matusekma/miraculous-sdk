import { choose, nextRandom } from './random'
import type { Arrival, Elf, House, Incident, World } from './types'
import { getCity, getHouse } from './types'

const elfSpeed = 44
const incidentChance = 0.72

const distance = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  Math.hypot(to.x - from.x, to.y - from.y)

const moveTowards = (elf: Elf, target: House, distanceToTravel: number) => {
  const remaining = distance(elf.position, target.position)
  const ratio = Math.min(1, distanceToTravel / remaining)
  return {
    ...elf,
    position: {
      x: elf.position.x + (target.position.x - elf.position.x) * ratio,
      y: elf.position.y + (target.position.y - elf.position.y) * ratio,
    },
  }
}

const chooseDestination = (world: World, elf: Elf) => {
  const city = getCity(world, elf.cityId)
  if (!city) return { seed: world.randomSeed, destinationId: elf.destinationId }
  const choices = city.houses.filter((house) => house.id !== elf.destinationId)
  const selected = choose(choices, world.randomSeed)
  return { seed: selected.seed, destinationId: selected.item.id }
}

const createArrivalIncident = (world: World, arrival: Arrival, house: House) => {
  const roll = nextRandom(world.randomSeed)
  const hasReservedElf = world.incidents.some((incident) => incident.elfId === arrival.elfId)
  const hasReservedHouse = world.incidents.some((incident) => incident.houseId === arrival.houseId)
  if (roll.value >= incidentChance || hasReservedElf || hasReservedHouse) {
    return { world: { ...world, randomSeed: roll.seed }, incident: undefined }
  }
  const incident: Incident = {
    id: `incident-${arrival.visitId}`,
    elfId: arrival.elfId,
    houseId: arrival.houseId,
    cityId: arrival.cityId,
    gameId: house.capability,
    visitId: arrival.visitId,
    createdAt: world.clock,
    status: 'pending',
  }
  const portals = house.portalId
    ? world.portals.map((portal) => (portal.id === house.portalId ? { ...portal, stage: house.capability === 'gate' ? 'obstructed' as const : portal.stage } : portal))
    : world.portals
  return { world: { ...world, randomSeed: roll.seed, incidents: [...world.incidents, incident], portals }, incident }
}

const arrive = (world: World, elf: Elf, house: House) => {
  const visit = elf.visit + 1
  const arrival: Arrival = { elfId: elf.id, houseId: house.id, cityId: elf.cityId, visitId: `${elf.id}-${visit}` }
  const withIncident = createArrivalIncident(world, arrival, house)
  if (withIncident.incident) {
    const awaiting = { ...elf, visit, status: 'awaiting-assistance' as const }
    return { world: withIncident.world, elf: awaiting }
  }
  const next = chooseDestination(withIncident.world, elf)
  return {
    world: { ...withIncident.world, randomSeed: next.seed },
    elf: { ...elf, visit, destinationId: next.destinationId, routeProgress: 0 },
  }
}

const advancePortals = (world: World, elapsed: number) => {
  let result = world
  for (const portal of world.portals) {
    if (portal.stage === 'idle' || portal.stage === 'obstructed') continue
    const updated = { ...portal, elapsed: portal.elapsed + elapsed }
    if (portal.stage === 'dialing' && updated.elapsed >= 320) {
      result = { ...result, portals: result.portals.map((item) => item.id === portal.id ? { ...item, stage: 'open', elapsed: 0 } : item) }
      continue
    }
    if (portal.stage === 'open' && updated.elapsed >= 380) {
      result = transferThroughPortal({ ...result, portals: result.portals.map((item) => item.id === portal.id ? { ...item, stage: 'transit', elapsed: 0 } : item) }, portal.id)
      continue
    }
    if (portal.stage === 'transit' && updated.elapsed >= 420) {
      result = { ...result, portals: result.portals.map((item) => item.id === portal.id ? { ...item, stage: 'idle', elapsed: 0 } : item) }
      continue
    }
    result = { ...result, portals: result.portals.map((item) => item.id === portal.id ? updated : item) }
  }
  return result
}

export const advanceWorld = (world: World, cityId: string, elapsed: number): World => {
  let result = advancePortals({ ...world, clock: world.clock + elapsed }, elapsed)
  const cityElves = result.elves
    .filter((elf) => elf.cityId === cityId && elf.status === 'walking')
    .sort((left, right) => left.id.localeCompare(right.id))

  for (const snapshot of cityElves) {
    let current = result.elves.find((elf) => elf.id === snapshot.id)
    let remaining = (elapsed / 1000) * elfSpeed
    let hops = 0
    while (current?.status === 'walking' && remaining > 0 && hops < 8) {
      const target = getHouse(result, current.destinationId)
      if (!target) break
      const toTarget = distance(current.position, target.position)
      const moved = moveTowards(current, target, remaining)
      if (toTarget > remaining) {
        result = { ...result, elves: result.elves.map((elf) => elf.id === moved.id ? moved : elf) }
        break
      }
      remaining -= toTarget
      const completed = arrive(result, moved, target)
      result = {
        ...completed.world,
        elves: completed.world.elves.map((elf) => elf.id === completed.elf.id ? completed.elf : elf),
      }
      current = completed.elf
      hops += 1
    }
  }
  return result
}

const releaseElf = (world: World, elfId: string) => {
  const elf = world.elves.find((item) => item.id === elfId)
  if (!elf) return world
  const choice = chooseDestination(world, elf)
  return {
    ...world,
    randomSeed: choice.seed,
    elves: world.elves.map((item) => item.id === elfId ? { ...item, status: 'walking' as const, destinationId: choice.destinationId, routeProgress: 0 } : item),
  }
}

export const finishIncident = (world: World, incidentId: string, completed: boolean): World => {
  const incident = world.incidents.find((item) => item.id === incidentId)
  if (!incident) return world
  let result = { ...world, incidents: world.incidents.filter((item) => item.id !== incidentId) }
  const house = getHouse(result, incident.houseId)
  if (house?.portalId && incident.gameId === 'gate') {
    result = {
      ...result,
      portals: result.portals.map((portal) => portal.id === house.portalId ? { ...portal, stage: 'idle', elapsed: 0 } : portal),
    }
  }
  if (!completed) result = { ...result, clock: result.clock + 4_000 }
  return releaseElf(result, incident.elfId)
}

export const activateIncident = (world: World, incidentId: string): World => ({
  ...world,
  incidents: world.incidents.map((incident) => incident.id === incidentId ? { ...incident, status: 'active' } : incident),
})

export const startPortal = (world: World, portalId: string, elfId: string): World => {
  const portal = world.portals.find((item) => item.id === portalId)
  const elf = world.elves.find((item) => item.id === elfId)
  const source = portal && getHouse(world, portal.fromHouseId)
  if (!portal || !elf || !source || portal.stage !== 'idle' || elf.cityId !== source.cityId || elf.status !== 'walking') return world
  return {
    ...world,
    portals: world.portals.map((item) => item.id === portalId ? { ...item, stage: 'dialing', elapsed: 0 } : item),
    elves: world.elves.map((item) => item.id === elfId ? { ...item, status: 'transit' } : item),
  }
}

export const transferThroughPortal = (world: World, portalId: string): World => {
  const portal = world.portals.find((item) => item.id === portalId)
  if (!portal) return world
  const target = getHouse(world, portal.toHouseId)
  const traveler = world.elves.find((elf) => elf.status === 'transit' && elf.cityId === getHouse(world, portal.fromHouseId)?.cityId)
  if (!target || !traveler) return world
  const choice = choose(getCity(world, target.cityId)?.houses.filter((house) => house.id !== target.id) ?? [], world.randomSeed)
  return {
    ...world,
    randomSeed: choice.seed,
    elves: world.elves.map((elf) => elf.id === traveler.id ? {
      ...elf,
      cityId: target.cityId,
      position: { x: target.position.x + 24, y: target.position.y + 28 },
      destinationId: choice.item?.id ?? target.id,
      status: 'walking',
      routeProgress: 0,
    } : elf),
  }
}
