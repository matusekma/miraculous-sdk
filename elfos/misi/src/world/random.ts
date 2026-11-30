export const nextRandom = (seed: number) => {
  let value = seed >>> 0
  value ^= value << 13
  value ^= value >>> 17
  value ^= value << 5
  return { seed: value >>> 0, value: (value >>> 0) / 4_294_967_296 }
}

export const choose = <T,>(items: readonly T[], seed: number) => {
  const random = nextRandom(seed)
  return { seed: random.seed, item: items[Math.floor(random.value * items.length)] }
}
