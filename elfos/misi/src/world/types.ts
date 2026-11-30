export type GameId = 'fireplace' | 'door' | 'gate'

export type Point = {
  x: number
  y: number
}

export type House = {
  id: string
  cityId: string
  name: string
  resident: string
  position: Point
  capability: GameId
  kind: 'cottage' | 'workshop' | 'lodge' | 'gatehouse'
  portalId?: string
}

export type City = {
  id: string
  name: string
  subtitle: string
  aurora: string
  houses: House[]
}

export type ElfStatus = 'walking' | 'awaiting-assistance' | 'transit'

export type Elf = {
  id: string
  name: string
  role: string
  cityId: string
  position: Point
  destinationId: string
  visit: number
  status: ElfStatus
  routeProgress: number
  hue: 'mint' | 'amber' | 'cranberry' | 'violet'
}

export type Incident = {
  id: string
  elfId: string
  houseId: string
  cityId: string
  gameId: GameId
  visitId: string
  createdAt: number
  status: 'pending' | 'active'
}

export type PortalStage = 'idle' | 'dialing' | 'open' | 'transit' | 'obstructed'

export type Portal = {
  id: string
  fromHouseId: string
  toHouseId: string
  stage: PortalStage
  elapsed: number
}

export type World = {
  cities: City[]
  elves: Elf[]
  incidents: Incident[]
  portals: Portal[]
  randomSeed: number
  clock: number
}

export type Arrival = {
  elfId: string
  houseId: string
  cityId: string
  visitId: string
}

export const getCity = (world: World, cityId: string) =>
  world.cities.find((city) => city.id === cityId)

export const getHouse = (world: World, houseId: string) =>
  world.cities.flatMap((city) => city.houses).find((house) => house.id === houseId)
