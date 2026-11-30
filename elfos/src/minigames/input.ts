import { useEffect, useEffectEvent } from 'react'
import type { PointerEvent } from 'react'
import { clamp } from './model'

export function point(event: PointerEvent<HTMLDivElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  return { x: clamp((event.clientX - bounds.left) / bounds.width * 600, 0, 600), y: clamp((event.clientY - bounds.top) / bounds.height * 360, 0, 360) }
}
export function useClock(active: boolean, tick: () => void, onError: (message: string) => void) {
  const callback = useEffectEvent(() => { try { tick() } catch (error) { onError(error instanceof Error ? error.message : 'Game clock failed') } })
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => { if (!document.hidden) callback() }, 50)
    return () => clearInterval(timer)
  }, [active])
}

export const scenePosition = (x: number, y: number, z = 0): [number, number, number] => [x - 300, 180 - y, z]
