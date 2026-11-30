import type { ChallengeId, GameResult } from './contracts.ts'

export const homes = Array.from({ length: 24 }, (_, id) => ({
  id, x: 300 + (id % 6 - Math.floor(id / 6)) * 58,
  y: 90 + (id % 6 + Math.floor(id / 6)) * 32,
  name: ['Holly', 'Juniper', 'Birch', 'Willow', 'Pine', 'Maple'][id % 6] + ' ' + (Math.floor(id / 6) + 1),
}))
export const roads = homes.flatMap(h => [h.id % 6 < 5 ? [h.id, h.id + 1] : null, h.id < 18 ? [h.id, h.id + 6] : null].filter((r): r is number[] => r !== null))
export function random(seed: number, channel: number) {
  let n = (seed ^ Math.imul(channel + 1, 0x9e3779b9)) >>> 0
  n = Math.imul(n ^ n >>> 16, 0x21f0aaad)
  n = Math.imul(n ^ n >>> 15, 0x735a2d97)
  return ((n ^ n >>> 15) >>> 0) / 4294967296
}
export function route(from: number, to: number): number[] {
  const path: number[] = []
  while (from % 6 !== to % 6) { from += from % 6 < to % 6 ? 1 : -1; path.push(from) }
  while (from !== to) { from += from < to ? 6 : -6; path.push(from) }
  return path
}
export type IncidentId = Extract<ChallengeId, 'fireplace' | 'lockpick' | 'door-cleaning'>
export const incidentGames: IncidentId[] = ['fireplace', 'lockpick', 'door-cleaning']
export const deliveryEdgeTicks = 16
export const firstIncidentTick = 120
export interface Stop { house: number; elf: number; status: 'pending' | 'waiting' | 'delivered' | 'skipped'; incident?: ChallengeId; incidentCandidate: boolean; attemptId?: string; seed: number }
export interface Elf { node: number; to: number | null; progress: number }
export interface Campaign { seed: number; tick: number; stops: Stop[]; elves: Elf[]; stars: number; receipts: Record<string, GameResult>; incidentBag: IncidentId[]; incidentIndex: number; log: string[] }
export function incidentBag(seed: number): IncidentId[] {
  return random(seed, 700) < .5 ? ['fireplace', 'lockpick', 'door-cleaning'] : ['fireplace', 'door-cleaning', 'lockpick']
}
export function createCampaign(seed: number): Campaign {
  const targets = homes.filter(h => h.id !== 0 && h.id !== 23).map(h => h.id)
    .sort((a, b) => random(seed, a) - random(seed, b)).slice(0, 12)
  return { seed, tick: 0, stars: 0, receipts: {}, incidentBag: incidentBag(seed), incidentIndex: 0, elves: [0, 23].map(node => ({ node, to: null, progress: 0 })),
    stops: targets.map((house, i) => ({ house, elf: i % 2, status: 'pending', incidentCandidate: i % 3 === 0, seed: Math.floor(random(seed, house + 200) * 4294967296) })),
    log: ['Pip and Juniper set out with twelve gifts.'] }
}
function deliver(c: Campaign, stop: Stop) {
  stop.status = 'delivered'; c.stars++; c.log = [...c.log.slice(-7), `Gift delivered to ${homes[stop.house].name}.`]
}
function waitForIncident(c: Campaign, stop: Stop) {
  stop.status = 'waiting'
  stop.incident = c.incidentBag[c.incidentIndex % c.incidentBag.length]
  c.incidentIndex++
  c.log = [...c.log.slice(-7), `${homes[stop.house].name}: ${stop.incident} needs your help.`]
}
export function stepCampaign(previous: Campaign): Campaign {
  const c = structuredClone(previous)
  c.tick++
  c.elves.forEach((elf, index) => {
    const stop = c.stops.find(s => s.elf === index && (s.status === 'pending' || s.status === 'waiting'))
    if (!stop || stop.status === 'waiting') return
    if (elf.to === null && elf.node !== stop.house) elf.to = route(elf.node, stop.house)[0]
    if (elf.to !== null) {
      elf.progress++
      if (elf.progress < deliveryEdgeTicks) return
      elf.node = elf.to; elf.to = null; elf.progress = 0
    }
    if (elf.node !== stop.house) return
    const canStartIncident = c.incidentIndex > 0 || c.tick >= firstIncidentTick
    const anotherIncidentWaiting = c.stops.some(s => s.status === 'waiting')
    if (stop.incidentCandidate && canStartIncident && !anotherIncidentWaiting) waitForIncident(c, stop)
    else if (!stop.incidentCandidate) deliver(c, stop)
  })
  return c
}
export function reserve(campaign: Campaign, house: number, game: ChallengeId, attemptId: string): Campaign {
  const stop = campaign.stops.find(s => s.house === house)
  if (!stop || stop.status !== 'waiting' || stop.incident !== game || !attemptId || campaign.receipts[attemptId]) throw new Error('Cannot reserve this incident')
  return { ...campaign, stops: campaign.stops.map(s => s.house === house ? { ...s, attemptId } : s) }
}
export function settle(campaign: Campaign, result: GameResult, house?: number): Campaign {
  const receipt = campaign.receipts[result.sessionId]
  if (receipt) {
    if (JSON.stringify(receipt) !== JSON.stringify(result)) throw new Error('Conflicting result for this attempt')
    return campaign
  }
  if (!result.sessionId || !['succeeded', 'failed', 'abandoned', 'errored'].includes(result.outcome) || !result.reason) throw new Error('Invalid result')
  const stop = campaign.stops.find(s => s.house === house)
  if (!stop || stop.status !== 'waiting' || stop.incident !== result.game || stop.attemptId !== result.sessionId) throw new Error('Incident no longer belongs to this attempt')
  const c = structuredClone(campaign)
  c.receipts[result.sessionId] = result
  if (result.outcome === 'succeeded' && stop) deliver(c, c.stops.find(s => s.house === house)!)
  return c
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const fireCenters = [{ x: 150, y: 230 }, { x: 300, y: 215 }, { x: 450, y: 230 }]
export interface FireState { heat: number[]; water: number }
export function stepFire(state: FireState, x: number, y: number, spraying: boolean): FireState {
  if (!spraying || state.water <= 0 || state.heat.every(h => h === 0)) return state
  return { water: Math.max(0, state.water - 0.4), heat: state.heat.map((h, i) => Math.hypot(x - fireCenters[i].x, y - fireCenters[i].y) <= 62 ? Math.max(0, h - 2) : h) }
}
export const keySuccessWindow = { start: 62, end: 122 }
export const keyHoldTicks = 10
export interface KeyTurnState { angle: number; heldTicks: number; progress: number; phase: 'turning' | 'cylinder' | 'bolt' | 'door' | 'open' }
export function createKeyTurn(): KeyTurnState { return { angle: -28, heldTicks: 0, progress: 0, phase: 'turning' } }
export function keyIsAligned(angle: number) { return angle >= keySuccessWindow.start && angle <= keySuccessWindow.end }
export function setKeyAngle(state: KeyTurnState, angle: number): KeyTurnState {
  if (state.phase !== 'turning') return state
  return { ...state, angle: clamp(angle, -45, 145), heldTicks: 0 }
}
export function advanceKeyTurn(state: KeyTurnState, holding: boolean): KeyTurnState {
  if (state.phase === 'turning') {
    if (!holding || !keyIsAligned(state.angle)) return state.heldTicks ? { ...state, heldTicks: 0 } : state
    const heldTicks = state.heldTicks + 1
    return heldTicks >= keyHoldTicks ? { ...state, heldTicks, progress: 0, phase: 'cylinder' } : { ...state, heldTicks }
  }
  const progress = state.progress + 1
  if (state.phase === 'cylinder' && progress >= 10) return { ...state, progress: 0, phase: 'bolt' }
  if (state.phase === 'bolt' && progress >= 10) return { ...state, progress: 0, phase: 'door' }
  if (state.phase === 'door' && progress >= 14) return { ...state, progress, phase: 'open' }
  return { ...state, progress }
}
export function unlockKey(state: KeyTurnState): KeyTurnState {
  return state.phase === 'turning' && keyIsAligned(state.angle) ? { ...state, heldTicks: keyHoldTicks, progress: 0, phase: 'cylinder' } : state
}

export interface DoorGrimeZone { id: 'snow' | 'soot' | 'mud'; label: string; x: number; y: number; radius: number; color: string }
export const doorGrimeZones: DoorGrimeZone[] = [
  { id: 'snow', label: 'packed snow', x: -72, y: 68, radius: 48, color: '#e7f1f4' },
  { id: 'soot', label: 'chimney soot', x: 48, y: 18, radius: 54, color: '#25232d' },
  { id: 'mud', label: 'muddy salt', x: -20, y: -78, radius: 50, color: '#705044' },
]
export interface DoorCleaningState { cleaned: DoorGrimeZone['id'][] }
export function createDoorCleaning(): DoorCleaningState { return { cleaned: [] } }
export function scrubDoor(state: DoorCleaningState, point: { x: number; y: number }): DoorCleaningState {
  const cleaned = doorGrimeZones.filter(zone => Math.hypot(point.x - zone.x, point.y - zone.y) <= zone.radius && !state.cleaned.includes(zone.id)).map(zone => zone.id)
  return cleaned.length ? { cleaned: [...state.cleaned, ...cleaned] } : state
}
export function doorIsClean(state: DoorCleaningState) { return state.cleaned.length === doorGrimeZones.length }
export const dogTarget = { x: 410, y: 235, radius: 100 }
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; bounces: number; inPlayArea: boolean; caught: boolean; done: boolean }
export function throwBall(angle: number, power: number): Ball {
  const radians = angle * Math.PI / 180
  return { x: 90, y: 275, z: 0, vx: power * 3.5 * Math.cos(radians), vy: power * 3.5 * Math.sin(radians), vz: power * 1.1, bounces: 0, inPlayArea: false, caught: false, done: false }
}
export function landing(angle: number, power: number) { const b = throwBall(angle, power); const t = 2 * b.vz / 180; return { x: b.x + b.vx * t, y: b.y + b.vy * t } }
export function stepBall(ball: Ball): Ball {
  if (ball.done) return ball
  const dt = 0.05
  const b = { ...ball, x: ball.x + ball.vx * dt, y: ball.y + ball.vy * dt, z: ball.z + ball.vz * dt, vz: ball.vz - 180 * dt }
  if (b.z <= 0) {
    const fraction = ball.z / (ball.z - b.z || 1)
    const x = ball.x + (b.x - ball.x) * fraction, y = ball.y + (b.y - ball.y) * fraction
    if (!b.bounces && Math.hypot(x - dogTarget.x, y - dogTarget.y) <= dogTarget.radius) return { ...b, x, y, z: 0, inPlayArea: true, done: true }
    b.z = 0; b.vz = Math.abs(b.vz) * 0.42; b.vx *= 0.62; b.vy *= 0.62; b.bounces++
    if (b.bounces >= 4) b.done = true
  }
  if (b.x < 0 || b.x > 600 || b.y < 0 || b.y > 360) b.done = true
  return b
}

export const playerPosition = { x: 90, y: 275 }
export const dogStart = { x: 550, y: 90 }
export interface DogState {
  phase: 'waiting' | 'flying' | 'chasing' | 'pickup' | 'returning' | 'ready'
  dog: { x: number; y: number }
  ball: Ball | null
  fetches: number
  misses: number
  pickupTicks: number
}
export function createDog(): DogState {
  return { phase: 'waiting', dog: { ...dogStart }, ball: null, fetches: 0, misses: 0, pickupTicks: 0 }
}
export function launchDog(state: DogState, angle: number, power: number): DogState {
  if (state.ball || state.fetches >= 2 || state.misses >= 3) return state
  return { ...state, phase: 'flying', ball: throwBall(angle, power) }
}
function runTo(from: DogState['dog'], to: DogState['dog']) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  const fraction = distance <= 8 ? 1 : 8 / distance
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction }
}
export function stepDog(state: DogState): DogState {
  if (!state.ball) return state
  if (state.phase === 'flying') {
    const ball = stepBall(state.ball)
    if (!ball.done) return { ...state, ball }
    if (!ball.inPlayArea) return { ...state, ball: null, phase: 'ready', misses: state.misses + 1 }
    return { ...state, ball, phase: 'chasing' }
  }
  if (state.phase === 'chasing') {
    const dog = runTo(state.dog, state.ball)
    const arrived = dog.x === state.ball.x && dog.y === state.ball.y
    return { ...state, dog, phase: arrived ? 'pickup' : 'chasing', ball: arrived ? { ...state.ball, caught: true } : state.ball }
  }
  if (state.phase === 'pickup') {
    const pickupTicks = state.pickupTicks + 1
    return { ...state, pickupTicks, phase: pickupTicks >= 8 ? 'returning' : 'pickup' }
  }
  if (state.phase === 'returning') {
    const dog = runTo(state.dog, playerPosition)
    if (dog.x === playerPosition.x && dog.y === playerPosition.y) return { ...state, dog, ball: null, phase: 'ready', fetches: state.fetches + 1, pickupTicks: 0 }
    return { ...state, dog, ball: { ...state.ball, x: dog.x, y: dog.y, z: 16 } }
  }
  return state
}
