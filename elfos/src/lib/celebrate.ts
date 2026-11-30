import confetti from 'canvas-confetti'

let shapes: confetti.Shape[] | null = null
const getShapes = () =>
  (shapes ??= ['❄️', '🎁', '⭐', '🎄'].map((text) => confetti.shapeFromText({ text, scalar: 2 })))

export function celebrate(power = 1, origin: { x: number; y: number } = { x: 0.5, y: 0.6 }) {
  const s = getShapes()
  confetti({ particleCount: Math.round(60 * power), spread: 80, startVelocity: 38, origin, shapes: s, scalar: 2, ticks: 160, zIndex: 99999 })
  confetti({ particleCount: Math.round(80 * power), spread: 100, origin, colors: ['#3FE0C5', '#8B6CFF', '#FFC857', '#FF4D6D', '#F4F7FF'], zIndex: 99999 })
}
