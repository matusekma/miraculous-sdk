import type { Input } from './model.ts'

/** Keep press edges until the next simulation tick, even if keyup arrives first. */
export function syncHeldInput(input: Input, keys: Set<string>) {
  const fire = keys.has('Space') || keys.has('PointerFire'), burst = keys.has('KeyC')
  if (fire && !input.fire) input.firePressed = true
  if (burst && !input.burst) input.burstPressed = true
  input.throttle = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'))
  input.steer = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
  input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight')
  input.fire = fire; input.burst = burst
}

/** Some virtual keyboards / remote browser input omit physical key codes. */
export function controlCode(event: { code: string; key: string }) {
  if (event.code) return event.code
  if (event.key === ' ') return 'Space'
  if (event.key === 'Shift') return 'ShiftLeft'
  if (/^[a-z]$/i.test(event.key)) return `Key${event.key.toUpperCase()}`
  return event.key
}
