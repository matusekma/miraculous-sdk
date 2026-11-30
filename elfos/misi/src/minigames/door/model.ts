export type DoorState = {
  angle: number
  pins: boolean[]
  held: number
}

export const pinTargets = [24, 57, 84]

export const createDoorState = (): DoorState => ({ angle: 45, pins: [false, false, false], held: 0 })

export const adjustPick = (state: DoorState, amount: number): DoorState => ({
  ...state,
  angle: Math.max(0, Math.min(100, state.angle + amount)),
})

export const setMatchingPin = (state: DoorState): DoorState => {
  const nextPin = state.pins.findIndex((isSet, index) => !isSet && Math.abs(state.angle - pinTargets[index]) <= 7)
  return nextPin === -1 ? state : { ...state, pins: state.pins.map((isSet, index) => index === nextPin || isSet) }
}

export const advanceDoorHold = (state: DoorState, amount: number): DoorState =>
  state.pins.every(Boolean) ? { ...state, held: Math.min(100, state.held + amount) } : state

export const doorComplete = (state: DoorState) => state.pins.every(Boolean) && state.held >= 100
