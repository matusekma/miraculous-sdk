import { createDoorState, advanceDoorHold, adjustPick, doorComplete, setMatchingPin } from './door/model'
import { createFireplaceState, fireplaceComplete, suppressEmber } from './fireplace/model'
import { createGateState, gateAligned, gateClean, gateComplete, rotateGate, scrubPatch } from './gate/model'

describe('response game models', () => {
  it('requires every fireplace zone to be cooled', () => {
    let state = createFireplaceState()
    state = suppressEmber(state, 0, 100)
    state = suppressEmber(state, 1, 100)
    expect(fireplaceComplete(state)).toBe(false)
    expect(fireplaceComplete(suppressEmber(state, 2, 100))).toBe(true)
  })

  it('requires fictional pins before the door passage hold counts', () => {
    let state = createDoorState()
    expect(advanceDoorHold(state, 100).held).toBe(0)
    for (const target of [24, 57, 84]) {
      state = adjustPick(state, target - state.angle)
      state = setMatchingPin(state)
    }
    state = advanceDoorHold(state, 100)
    expect(doorComplete(state)).toBe(true)
  })

  it('does not rotate or engage the gate before it is clean', () => {
    let state = createGateState()
    expect(rotateGate(state, 90).rotation).toBe(0)
    expect(gateComplete(state, true)).toBe(false)
    for (let index = 0; index < 4; index += 1) state = scrubPatch(state, index, 100)
    state = rotateGate(state, 90)
    expect(gateClean(state)).toBe(true)
    expect(gateAligned(state)).toBe(true)
    expect(gateComplete(state, true)).toBe(true)
  })
})
