import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { daysToLaunch, msToLaunch, now, useOS } from '../store/os'
import { useFactory, workshopHealth } from '../store/factory'
import { sfx } from '../lib/sfx'
import { launchSleigh } from '../ai/jingle'
import { Logo } from './Logo'
import { ThemeSwitcher } from './ThemeSwitcher'

const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')

function useNowTick() {
  const [, set] = useState(0)
  useEffect(() => {
    const id = setInterval(() => set((x) => x + 1), 1000)
    return () => clearInterval(id)
  }, [])
}

function Countdown() {
  useNowTick()
  useOS((s) => s.timeOffset)
  const ms = Math.max(0, msToLaunch())
  const d = Math.floor(ms / 86400000)
  const h = (ms % 86400000) / 3600000
  const m = (ms % 3600000) / 60000
  const s = (ms % 60000) / 1000
  return (
    <span className="countdown">
      🛷 Launch in <b>{d}d</b> {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  )
}

const PRESETS: [string, number | null][] = [
  ['☀️ July', 170],
  ['🍂 Oct 31', 54],
  ['Today', null],
  ['❄️ Dec 20', 4.2],
  ['🌙 Launch night', 0.05],
]

function TimeMachine({ onClose }: { onClose: () => void }) {
  useOS((s) => s.timeOffset)
  const days = Math.max(0, daysToLaunch())
  const set = useOS((s) => s.setDaysToLaunch)
  const urgency = useOS((s) => s.urgency)
  const season = days > 90 ? 'Summer chill — elves on surfboards' : days > 40 ? 'Autumn ramp-up — sketching new toys' : days > 7 ? 'December rush — all hands on deck' : days > 1 ? 'Final countdown — cocoa intake critical' : 'LAUNCH NIGHT — every second counts'
  return (
    <motion.div className="popover glass timemachine" initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.96 }}>
      <div className="popover__head">
        <b>⏳ Season Time Machine</b>
        <button className="icon-btn" onClick={onClose}>✕</button>
      </div>
      <p className="muted small">ElfOS adapts to the season: calm in summer, electric on Christmas Eve. Drag to feel it.</p>
      <input
        type="range"
        min={0}
        max={180}
        step={0.05}
        value={180 - Math.min(180, days)}
        onChange={(e) => set(180 - Number(e.target.value))}
        className="slider"
      />
      <div className="timemachine__scale">
        <span>Summer</span>
        <span>Launch 🛷</span>
      </div>
      <div className="timemachine__readout">
        <span className="mono">{new Date(now()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
        <span>{season}</span>
        <span className="mono">urgency {(urgency * 100).toFixed(0)}%</span>
      </div>
      <div className="chips">
        {PRESETS.map(([label, d]) => (
          <button key={label} className="chip" onClick={() => set(d)}>
            {label}
          </button>
        ))}
      </div>
    </motion.div>
  )
}

export function MenuBar() {
  useNowTick()
  const [tm, setTm] = useState(false)
  const spirit = useOS((s) => s.spirit)
  const muted = useOS((s) => s.muted)
  const grinch = useOS((s) => s.grinch)
  const urgency = useOS((s) => s.urgency)
  const unreadNotifications = useOS((s) => s.notifications.filter((notification) => !notification.read).length)
  const notificationCenterOpen = useOS((s) => s.notificationCenterOpen)
  const mood = useFactory((s) => workshopHealth(s.lines, s.orders).mood)
  const { toggleMute, setJingle, open, setNotificationCenterOpen } = useOS.getState()
  const t = new Date(now())

  return (
    <nav className="menubar glass">
      <button className="menubar__brand" onClick={() => open('about')}>
        <Logo size={22} glow={false} /> <b>ElfOS</b>
      </button>
      <button className="menubar__item" onClick={() => open('factory')}>Workshop</button>
      <button className="menubar__item" onClick={() => open('wishes')}>Wishes</button>
      <button className="menubar__item" onClick={() => open('reindeer')}>Stables</button>
      <button className="menubar__item" onClick={() => setTm((v) => !v)}>Time Machine</button>

      <div className="menubar__center">
        <Countdown />
        {urgency > 0.985 && (
          <button className="launch-btn" onClick={() => launchSleigh()}>
            LAUNCH 🚀
          </button>
        )}
      </div>

      <div className={`aurora-pill mood-${grinch ? 'grinch' : mood}`} title="The aurora reflects workshop health">
        <i /> {grinch ? 'Grinch!' : mood === 'calm' ? 'Aurora calm' : mood === 'busy' ? 'Aurora busy' : 'Aurora strained'}
      </div>
      <div className="spirit" title="Christmas Spirit is the OS battery. When it drops, the world loses its color.">
        <span>✨</span>
        <div className="spirit__cell">
          <div style={{ width: `${spirit}%` }} className={spirit < 40 ? 'low' : ''} />
        </div>
        <span className="mono">{Math.round(spirit)}%</span>
      </div>
      <span className="menubar__weather">❄ −18°C</span>
      <ThemeSwitcher />
      <button className={`menubar__item notification-trigger ${unreadNotifications ? 'is-unread' : ''}`} aria-controls="notification-center" aria-expanded={notificationCenterOpen} aria-label={`Notification Center${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`} onClick={() => setNotificationCenterOpen(!notificationCenterOpen)} title="Notification Center">
        📬{unreadNotifications ? <span>{unreadNotifications}</span> : null}
      </button>
      <button className="menubar__item" onClick={toggleMute} title="Sound">
        {muted ? '🔇' : '🔔'}
      </button>
      <button
        className="jingle-btn"
        onClick={() => {
          sfx.pop()
          setJingle(true)
        }}
      >
        ✦ Jingle <kbd>⌘K</kbd>
      </button>
      <span className="menubar__clock mono">
        {t.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} {pad(t.getHours())}:{pad(t.getMinutes())}
      </span>
      <span className="avatar" title="Tinsel · Senior Toy Engineer">🧝</span>
      <AnimatePresence>{tm && <TimeMachine onClose={() => setTm(false)} />}</AnimatePresence>
    </nav>
  )
}
