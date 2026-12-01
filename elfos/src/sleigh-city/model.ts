// Renderer-independent simulation; distances are metres and time is seconds.
export const WORLD_EDGE = 146
export const STREETS = [-120, -60, 0, 60, 120]
export const MAX_CANDIES = 100
export const random = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const buildings = [-90, -30, 30, 90].flatMap((x, row) =>
  [-90, -30, 30, 90].flatMap((z, col) => [-1, 1].flatMap((dx, i) => [-1, 1].map((dz, j) => {
    const id = row * 16 + col * 4 + i * 2 + j
    return { id, x: x + dx * 11, z: z + dz * 11, width: 16 + random(id) * 3, depth: 16 + random(id + 90) * 3, height: 8 + Math.floor(random(id + 30) * 6) * 3, color: ['#476777', '#845657', '#536978', '#73688a', '#4c7770'][id % 5] }
  }))),
)
export type Input = { throttle: number; steer: number; boost: boolean; fire: boolean; burst: boolean; firePressed: boolean; burstPressed: boolean; aim: number | null }
export const emptyInput = (): Input => ({ throttle: 0, steer: 0, boost: false, fire: false, burst: false, firePressed: false, burstPressed: false, aim: null })
export type Candy = { x: number; z: number; vx: number; vz: number; life: number }
export type Effect = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; color: string }
export type Target = { x: number; z: number; cooldown: number }
export type Traffic = { x: number; z: number; heading: number; speed: number; axis: 'x' | 'z'; color: string }
export type Game = ReturnType<typeof createGame>
export function createGame() {
  return {
    x: 0, z: 110, heading: Math.PI, speed: 0, boost: 100, time: 0, cheer: 0, deliveries: 0,
    shotCooldown: 0, burstCooldown: 0, collisionCooldown: 0,
    candies: [] as Candy[], effects: [] as Effect[],
    targets: [-120, -60, 0, 60, 120].flatMap((x, i) => [-90, -30, 30, 90].map((z, j) => ({ x: x + (i % 2 ? -8 : 8), z: z + (j % 2 ? 4 : -4), cooldown: 0 }))),
    traffic: STREETS.flatMap((street, i) => [0, 1].map(lane => ({
      x: lane ? -100 + i * 38 : street + 3.4,
      z: lane ? street - 3.4 : 95 - i * 37,
      heading: lane ? Math.PI / 2 : Math.PI,
      speed: 9 + i * 1.2, axis: lane ? 'x' as const : 'z' as const,
      color: ['#e6b349', '#85b6c4', '#cb5770', '#6bba97', '#dadde6'][i],
    }))),
  }
}
export function resetSleigh(game: Game) {
  game.x = 0; game.z = 110; game.heading = Math.PI; game.speed = 0; game.boost = 100
}
export function isBlocked(x: number, z: number, radius = 1.35) {
  return Math.abs(x) > WORLD_EDGE - radius || Math.abs(z) > WORLD_EDGE - radius || buildings.some(b =>
    Math.abs(x - b.x) < b.width / 2 + radius && Math.abs(z - b.z) < b.depth / 2 + radius,
  )
}
function particles(game: Game, x: number, z: number, color: string, count: number) {
  for (let i = 0; i < count && game.effects.length < 160; i++) {
    const a = i / count * Math.PI * 2
    game.effects.push({ x, y: 1.2, z, vx: Math.sin(a) * 5, vy: 3 + random(i) * 5, vz: Math.cos(a) * 5, life: 0.8, color })
  }
}
function fire(game: Game, angle: number) {
  if (game.candies.length >= MAX_CANDIES) return
  const dx = Math.sin(angle), dz = Math.cos(angle)
  game.candies.push({ x: game.x + dx * 2, z: game.z + dz * 2, vx: dx * 56, vz: dz * 56, life: 2.6 })
}
function tick(game: Game, input: Input, dt: number) {
  game.time += dt
  game.shotCooldown = Math.max(0, game.shotCooldown - dt)
  game.burstCooldown = Math.max(0, game.burstCooldown - dt)
  game.collisionCooldown = Math.max(0, game.collisionCooldown - dt)
  const boosting = input.boost && input.throttle > 0 && game.boost > 1
  game.boost = Math.max(0, Math.min(100, game.boost + (boosting ? -30 : 14) * dt))
  game.speed += input.throttle * (boosting ? 34 : 20) * dt
  game.speed *= Math.exp(-(input.throttle ? 0.55 : 1.4) * dt)
  game.speed = Math.max(-12, Math.min(boosting ? 46 : 29, game.speed))
  game.heading -= input.steer * Math.min(1, Math.abs(game.speed) / 7) * Math.sign(game.speed) * 1.8 * dt
  const nextX = game.x + Math.sin(game.heading) * game.speed * dt
  const nextZ = game.z + Math.cos(game.heading) * game.speed * dt
  const trafficHit = game.traffic.some(car => Math.hypot(car.x - nextX, car.z - nextZ) < 2.7)
  if (isBlocked(nextX, nextZ) || trafficHit) {
    if (Math.abs(game.speed) > 3 && !game.collisionCooldown) {
      particles(game, game.x, game.z, '#ffe4a0', 10)
      game.collisionCooldown = 0.5
    }
    game.speed *= -0.25
  } else { game.x = nextX; game.z = nextZ }
  for (const car of game.traffic) {
    car[car.axis] += (car.axis === 'x' ? 1 : -1) * car.speed * dt
    if (car[car.axis] > 140) car[car.axis] = -140
    if (car[car.axis] < -140) car[car.axis] = 140
  }
  for (const target of game.targets) target.cooldown = Math.max(0, target.cooldown - dt)
  if ((input.fire || input.firePressed) && game.shotCooldown === 0) {
    fire(game, input.aim ?? game.heading)
    game.shotCooldown = 0.13
  }
  if ((input.burst || input.burstPressed) && game.burstCooldown === 0) {
    for (let i = 0; i < 12; i++) fire(game, i * Math.PI / 6)
    game.burstCooldown = 3
  }
  input.firePressed = false; input.burstPressed = false
  for (const candy of game.candies) {
    candy.x += candy.vx * dt; candy.z += candy.vz * dt; candy.life -= dt
    const target = game.targets.find(t => t.cooldown === 0 && Math.hypot(t.x - candy.x, t.z - candy.z) < 2.2)
    if (target) {
      target.cooldown = 12; game.cheer += 100; game.deliveries++
      particles(game, target.x, target.z, '#60ffcf', 18)
      candy.life = 0
    } else if (isBlocked(candy.x, candy.z, 0.2) || game.traffic.some(c => Math.hypot(c.x - candy.x, c.z - candy.z) < 1.7)) {
      particles(game, candy.x, candy.z, '#ff89a5', 8)
      candy.life = 0
    }
  }
  game.candies = game.candies.filter(c => c.life > 0)
  for (const p of game.effects) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 12 * dt; p.life -= dt
  }
  game.effects = game.effects.filter(p => p.life > 0)
}
export function stepGame(game: Game, input: Input, delta: number) {
  if (!Number.isFinite(delta) || delta <= 0) return
  const elapsed = Math.min(delta, 0.1)
  const steps = Math.ceil(elapsed * 60)
  for (let i = 0; i < steps; i++) tick(game, input, elapsed / steps)
}
