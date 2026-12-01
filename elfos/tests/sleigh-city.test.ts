import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildings, createGame, emptyInput, isBlocked, MAX_CANDIES, resetSleigh, stepGame, WORLD_EDGE } from '../src/sleigh-city/model.ts'

function advance(game: ReturnType<typeof createGame>, input = emptyInput(), seconds = 1) {
  for (let i = 0; i < seconds * 60; i++) stepGame(game, input, 1 / 60)
}

test('local holiday models are complete GLBs with their CC0 license', () => {
  const base = new URL('../public/models/holiday/', import.meta.url)
  assert.match(readFileSync(new URL('LICENSE-Kenney-CC0.txt', base), 'utf8'), /Creative Commons Zero, CC0/)
  for (const name of ['reindeer', 'present-a-cube', 'present-b-cube', 'tree-decorated-snow']) {
    const data = readFileSync(new URL(`${name}.glb`, base))
    assert.equal(data.toString('ascii', 0, 4), 'glTF')
    assert.equal(data.readUInt32LE(8), data.length)
  }
})

test('reset rescues the sleigh without erasing earned cheer', () => {
  const game = createGame()
  game.x = 90; game.z = -120; game.speed = 32; game.cheer = 400; game.deliveries = 4
  resetSleigh(game)
  assert.equal(game.x, 0); assert.equal(game.z, 110); assert.equal(game.speed, 0)
  assert.equal(game.cheer, 400); assert.equal(game.deliveries, 4)
})

test('city spawn and roads are clear, buildings are solid', () => {
  const game = createGame()
  assert.equal(isBlocked(game.x, game.z), false)
  assert.ok(buildings.length >= 32)
  for (const building of buildings) assert.equal(isBlocked(building.x, building.z), true)
  for (let z = -120; z <= 120; z++) assert.equal(isBlocked(0, z), false)
})

test('sleigh accelerates, reverses, steers and boost consumes a bounded charge', () => {
  const normal = createGame(), boosted = createGame(), reverse = createGame()
  advance(normal, { ...emptyInput(), throttle: 1 })
  advance(boosted, { ...emptyInput(), throttle: 1, boost: true })
  advance(reverse, { ...emptyInput(), throttle: -1, steer: 1 })
  assert.ok(normal.z < 110)
  assert.ok(boosted.z < normal.z)
  assert.ok(boosted.boost < normal.boost && boosted.boost >= 0)
  assert.ok(reverse.speed < 0)
  assert.notEqual(reverse.heading, Math.PI)
  advance(boosted, emptyInput(), 8)
  assert.ok(boosted.boost <= 100)
})

test('collision stops tunneling through buildings and the world edge', () => {
  const game = createGame()
  const b = buildings[0]
  game.x = b.x; game.z = b.z + b.depth / 2 + 3; game.heading = Math.PI; game.speed = 45
  advance(game, { ...emptyInput(), throttle: 1, boost: true }, 2)
  assert.equal(isBlocked(game.x, game.z), false)
  game.x = WORLD_EDGE - 2; game.z = 0; game.heading = Math.PI / 2; game.speed = 45
  advance(game, { ...emptyInput(), throttle: 1 }, 2)
  assert.ok(Math.abs(game.x) <= WORLD_EDGE)
})

test('candies shoot in the aimed direction and radial bursts cover the circle', () => {
  const game = createGame()
  stepGame(game, { ...emptyInput(), fire: true, aim: Math.PI / 2 }, 1 / 60)
  assert.ok(game.candies[0].vx > 0)
  assert.ok(Math.abs(game.candies[0].vz) < 0.001)
  const burst = createGame()
  stepGame(burst, { ...emptyInput(), burst: true }, 1 / 60)
  assert.equal(burst.candies.length, 12)
  assert.ok(burst.candies.some(c => c.vx < -20))
  assert.ok(burst.candies.some(c => c.vz > 20))
  assert.ok(burst.burstCooldown > 0)
})

test('gift hits award cheer once while cooling down, candy and effects stay bounded', () => {
  const game = createGame()
  const target = game.targets[0]
  game.targets = [target] // Isolate repeat hits from other gifts further down the street.
  game.x = target.x; game.z = target.z + 7; game.heading = Math.PI
  advance(game, { ...emptyInput(), fire: true }, 1)
  assert.equal(game.deliveries, 1)
  assert.equal(game.cheer, 100)
  assert.ok(target.cooldown > 0)
  advance(game, { ...emptyInput(), fire: true, burst: true }, 5)
  assert.equal(game.deliveries, 1)
  assert.ok(game.candies.length <= MAX_CANDIES)
  assert.ok(game.effects.length <= 160)
  advance(game, emptyInput(), 8)
  assert.equal(game.candies.length, 0)
  assert.equal(game.effects.length, 0)
})

test('zero/invalid time does not advance and long frames are clamped', () => {
  const game = createGame(), before = structuredClone(game)
  for (const dt of [0, -1, NaN, Infinity]) stepGame(game, { ...emptyInput(), fire: true }, dt)
  assert.deepEqual(game, before)
  stepGame(game, { ...emptyInput(), throttle: 1 }, 50)
  assert.ok(game.time <= 0.1 + 1e-9)
  assert.ok(Math.abs(game.z - before.z) < 1)
})
