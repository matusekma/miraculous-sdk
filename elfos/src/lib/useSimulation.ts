import { useEffect } from 'react'
import { useFactory, workshopHealth } from '../store/factory'
import { daysToLaunch, urgencyFor, useOS } from '../store/os'
import { sfx } from './sfx'
import { useMinigames } from '../minigames/store'
import { celebrate } from './celebrate'

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

/** Drives the living OS: factory ticks, seasonal urgency, spirit battery, events, shortcuts. */
export function useSimulation() {
  const phase = useOS((s) => s.phase)

  useEffect(() => {
    if (phase !== 'desktop') return
    const tick = setInterval(() => useFactory.getState().tick(), 800)
    const pulse = setInterval(() => {
      const os = useOS.getState()
      const f = useFactory.getState()
      const u = urgencyFor(daysToLaunch())
      if (Math.abs(u - os.urgency) > 0.001) os.setUrgency(u)
      const target = os.grinch ? 8 : workshopHealth(f.lines, f.orders).score
      const next = os.spirit + (target - os.spirit) * (os.grinch ? 0.18 : 0.08)
      os.setSpirit(Math.round(next * 10) / 10)
      const root = document.documentElement.style
      root.setProperty('--u', u.toFixed(3))
      root.setProperty('--spirit', (next / 100).toFixed(3))
      document.body.classList.toggle('is-grinch', os.grinch)
      document.body.classList.toggle('is-eve', u > 0.97)
    }, 250)
    return () => {
      clearInterval(tick)
      clearInterval(pulse)
    }
  }, [phase])

  useEffect(
    () =>
      useFactory.subscribe((s, prev) => {
        const e = s.lastEvent
        if (!e || e === prev.lastEvent) return
        if (e.kind === 'wish') useOS.getState().toast({ icon: '💌', title: 'New wish arrived', body: e.text.replace('New wish from ', ''), tone: 'info' })
      }),
    [],
  )

  useEffect(
    () =>
      useOS.subscribe((s, prev) => {
        if (s.grinch && s.grinchHits >= 5 && prev.grinchHits < 5) {
          s.setGrinch(false)
          sfx.jingle()
          celebrate(1.2)
          s.toast({ icon: '🛡️', title: 'Grinch repelled!', body: 'Christmas Spirit is recharging.', tone: 'good' })
        }
      }),
    [],
  )

  useEffect(() => {
    let buf: string[] = []
    const onKey = (e: KeyboardEvent) => {
      if (useMinigames.getState().session) return
      const os = useOS.getState()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        os.setJingle(!os.jingleOpen)
        sfx.pop()
      }
      if (e.key === 'Escape') {
        if (os.jingleOpen) os.setJingle(false)
        else os.setFocus(null)
      }
      buf = [...buf, e.key].slice(-KONAMI.length)
      if (buf.join() === KONAMI.join()) os.setGrinch(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
