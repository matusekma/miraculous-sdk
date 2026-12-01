import { test } from 'node:test'
import assert from 'node:assert/strict'
import { controlCode, syncHeldInput } from '../src/sleigh-city/input.ts'
import { createGame, emptyInput, stepGame } from '../src/sleigh-city/model.ts'

test('physical controls work with code and key-only keyboard events', () => {
  assert.equal(controlCode({ code: 'KeyW', key: 'z' }), 'KeyW')
  assert.equal(controlCode({ code: '', key: 'w' }), 'KeyW')
  assert.equal(controlCode({ code: '', key: 'W' }), 'KeyW')
  assert.equal(controlCode({ code: '', key: 'ArrowUp' }), 'ArrowUp')
  assert.equal(controlCode({ code: '', key: ' ' }), 'Space')
  assert.equal(controlCode({ code: '', key: 'Shift' }), 'ShiftLeft')
  assert.equal(controlCode({ code: '', key: 'Escape' }), 'Escape')
  assert.equal(controlCode({ code: '', key: 'Tab' }), 'Tab')
})

test('a quick candy or nova tap between rendered frames still fires exactly once', () => {
  const game = createGame(), input = emptyInput()
  syncHeldInput(input, new Set(['Space']))
  syncHeldInput(input, new Set())
  stepGame(game, input, 1 / 60)
  assert.equal(game.candies.length, 1)
  stepGame(game, input, 1 / 60)
  assert.equal(game.candies.length, 1)
  syncHeldInput(input, new Set(['KeyC']))
  syncHeldInput(input, new Set())
  stepGame(game, input, 1 / 60)
  assert.equal(game.candies.length, 13)
  assert.ok(game.burstCooldown > 0)
  stepGame(game, input, 1 / 60)
  assert.equal(game.candies.length, 13)
})
