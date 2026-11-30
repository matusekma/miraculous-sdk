import type { City, Elf, Portal, World } from './types'

const north: City = {
  id: 'northstar',
  name: 'Northstar Borough',
  subtitle: 'Hearth district · 8 monitored houses',
  aurora: '#73dbc7',
  houses: [
    { id: 'north-hearth', cityId: 'northstar', name: 'Hearthlight Lodge', resident: 'Mara & the kiln crew', position: { x: 190, y: 220 }, capability: 'fireplace', kind: 'lodge' },
    { id: 'north-brass', cityId: 'northstar', name: 'Brasskey Workshop', resident: 'Ivo, master latchwright', position: { x: 420, y: 175 }, capability: 'door', kind: 'workshop' },
    { id: 'north-gate', cityId: 'northstar', name: 'Aurora Gatehouse', resident: 'Transit watch', position: { x: 755, y: 215 }, capability: 'gate', kind: 'gatehouse', portalId: 'aurora-arch' },
    { id: 'north-cider', cityId: 'northstar', name: 'Cider Circuit', resident: 'Nell, route steward', position: { x: 245, y: 470 }, capability: 'fireplace', kind: 'cottage', portalId: 'cider-loop' },
    { id: 'north-bell', cityId: 'northstar', name: 'Bellmaker’s Rest', resident: 'Oren, bell tuning', position: { x: 485, y: 455 }, capability: 'door', kind: 'cottage', portalId: 'cider-return' },
    { id: 'north-thread', cityId: 'northstar', name: 'Tinsel Threadworks', resident: 'Suri & spool team', position: { x: 690, y: 475 }, capability: 'fireplace', kind: 'workshop' },
    { id: 'north-pine', cityId: 'northstar', name: 'Pinecone Post', resident: 'Parcel runners', position: { x: 865, y: 400 }, capability: 'door', kind: 'cottage' },
    { id: 'north-snow', cityId: 'northstar', name: 'Snowglass Annex', resident: 'Glassmakers’, night shift', position: { x: 575, y: 615 }, capability: 'gate', kind: 'lodge' },
  ],
}

const moon: City = {
  id: 'moonharbor',
  name: 'Moonharbor',
  subtitle: 'Lantern coast · 8 monitored houses',
  aurora: '#9a8ded',
  houses: [
    { id: 'moon-gate', cityId: 'moonharbor', name: 'Winterlight Terminal', resident: 'Harbor transit watch', position: { x: 175, y: 220 }, capability: 'gate', kind: 'gatehouse', portalId: 'moonlight-arch' },
    { id: 'moon-kettle', cityId: 'moonharbor', name: 'Kettle & Coal', resident: 'Pip, heat caretaker', position: { x: 440, y: 175 }, capability: 'fireplace', kind: 'workshop' },
    { id: 'moon-lock', cityId: 'moonharbor', name: 'Latch Lanterns', resident: 'Yara, lock curator', position: { x: 735, y: 205 }, capability: 'door', kind: 'cottage' },
    { id: 'moon-wharf', cityId: 'moonharbor', name: 'Frost Wharf', resident: 'Ferry signal crew', position: { x: 850, y: 410 }, capability: 'gate', kind: 'lodge' },
    { id: 'moon-ink', cityId: 'moonharbor', name: 'Inkcap Cottage', resident: 'Letters & labels', position: { x: 655, y: 475 }, capability: 'fireplace', kind: 'cottage' },
    { id: 'moon-hollow', cityId: 'moonharbor', name: 'Holly Hollow', resident: 'Lena, ribbon porter', position: { x: 440, y: 465 }, capability: 'door', kind: 'lodge' },
    { id: 'moon-fir', cityId: 'moonharbor', name: 'Firneedle Foundry', resident: 'Tiny tools unit', position: { x: 245, y: 470 }, capability: 'fireplace', kind: 'workshop' },
    { id: 'moon-stitch', cityId: 'moonharbor', name: 'Starstitch House', resident: 'Sail repair guild', position: { x: 565, y: 610 }, capability: 'door', kind: 'cottage' },
  ],
}

const elves: Elf[] = [
  { id: 'elf-ada', name: 'Ada', role: 'Hearth runner', cityId: 'northstar', position: { x: 165, y: 190 }, destinationId: 'north-hearth', visit: 0, status: 'walking', routeProgress: 0, hue: 'cranberry' },
  { id: 'elf-bo', name: 'Bo', role: 'Key courier', cityId: 'northstar', position: { x: 395, y: 145 }, destinationId: 'north-brass', visit: 0, status: 'walking', routeProgress: 0, hue: 'mint' },
  { id: 'elf-cia', name: 'Cia', role: 'Gate engineer', cityId: 'northstar', position: { x: 725, y: 175 }, destinationId: 'north-gate', visit: 0, status: 'walking', routeProgress: 0, hue: 'violet' },
  { id: 'elf-dex', name: 'Dex', role: 'Parcel scout', cityId: 'northstar', position: { x: 600, y: 570 }, destinationId: 'north-snow', visit: 0, status: 'walking', routeProgress: 0, hue: 'amber' },
  { id: 'elf-eni', name: 'Eni', role: 'Harbor runner', cityId: 'moonharbor', position: { x: 210, y: 195 }, destinationId: 'moon-gate', visit: 0, status: 'walking', routeProgress: 0, hue: 'mint' },
  { id: 'elf-finn', name: 'Finn', role: 'Coal keeper', cityId: 'moonharbor', position: { x: 405, y: 145 }, destinationId: 'moon-kettle', visit: 0, status: 'walking', routeProgress: 0, hue: 'cranberry' },
  { id: 'elf-gia', name: 'Gia', role: 'Lantern guide', cityId: 'moonharbor', position: { x: 700, y: 178 }, destinationId: 'moon-lock', visit: 0, status: 'walking', routeProgress: 0, hue: 'amber' },
  { id: 'elf-hal', name: 'Hal', role: 'Ribbon porter', cityId: 'moonharbor', position: { x: 410, y: 435 }, destinationId: 'moon-hollow', visit: 0, status: 'walking', routeProgress: 0, hue: 'violet' },
]

const portals: Portal[] = [
  { id: 'aurora-arch', fromHouseId: 'north-gate', toHouseId: 'moon-gate', stage: 'idle', elapsed: 0 },
  { id: 'moonlight-arch', fromHouseId: 'moon-gate', toHouseId: 'north-gate', stage: 'idle', elapsed: 0 },
  { id: 'cider-loop', fromHouseId: 'north-cider', toHouseId: 'north-bell', stage: 'idle', elapsed: 0 },
  { id: 'cider-return', fromHouseId: 'north-bell', toHouseId: 'north-cider', stage: 'idle', elapsed: 0 },
]

export const createInitialWorld = (): World => ({
  cities: [north, moon],
  elves: structuredClone(elves),
  incidents: [],
  portals: structuredClone(portals),
  randomSeed: 3_288_841_879,
  clock: 0,
})
