export type GateState = {
  patches: number[]
  rotation: number
}

export const createGateState = (): GateState => ({ patches: [0, 0, 0, 0], rotation: 0 })

export const scrubPatch = (state: GateState, patch: number, amount: number): GateState => ({
  ...state,
  patches: state.patches.map((value, index) => index === patch ? Math.min(100, value + amount) : value),
})

export const gateClean = (state: GateState) => state.patches.every((value) => value >= 100)

export const rotateGate = (state: GateState, amount: number): GateState =>
  gateClean(state) ? { ...state, rotation: (state.rotation + amount + 360) % 360 } : state

export const gateAligned = (state: GateState) => gateClean(state) && state.rotation === 90

export const gateComplete = (state: GateState, engaged: boolean) => gateAligned(state) && engaged
