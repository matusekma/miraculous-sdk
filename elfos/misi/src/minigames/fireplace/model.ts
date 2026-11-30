export type FireplaceState = {
  zones: number[]
}

export const createFireplaceState = (): FireplaceState => ({ zones: [0, 0, 0] })

export const suppressEmber = (state: FireplaceState, zone: number, amount: number): FireplaceState => ({
  zones: state.zones.map((value, index) => index === zone ? Math.min(100, value + amount) : value),
})

export const fireplaceComplete = (state: FireplaceState) => state.zones.every((value) => value >= 100)
