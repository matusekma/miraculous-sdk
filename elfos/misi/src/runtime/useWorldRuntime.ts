import { useEffect } from 'react'
import { useWorldStore } from '../state/worldStore'

export const useWorldRuntime = () => {
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') useWorldStore.getState().tick(50)
    }, 50)
    return () => window.clearInterval(timer)
  }, [])
}
