import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { useRef } from 'react'
import { useOS, type AppId } from '../store/os'
import { sfx } from '../lib/sfx'
import { ThemeIcon, type ThemeIconName } from './ThemeIcon'

interface DockItem {
  key: ThemeIconName
  label: string
  icon: string
  hue: string
  app?: AppId
  action?: () => void
}

const ITEMS: DockItem[] = [
  { key: 'home', label: 'Desktop', icon: '🏔️', hue: '#3FE0C5', action: () => useOS.getState().showDesktop() },
  { key: 'factory', label: 'Toy Factory', icon: '🏭', hue: '#FF4D6D', app: 'factory' },
  { key: 'wishes', label: 'Wish Post Office', icon: '💌', hue: '#5AB4FF', app: 'wishes' },
  { key: 'reindeer', label: 'Reindeer Stables', icon: '🦌', hue: '#C8875A', app: 'reindeer' },
  { key: 'jingle', label: 'Jingle AI', icon: '✦', hue: '#8B6CFF', action: () => useOS.getState().setJingle(true) },
  { key: 'terminal', label: 'elfsh', icon: '⌨️', hue: '#2E9E6A', app: 'terminal' },
  { key: 'santa-point', label: 'Santa Point', icon: '📽️', hue: '#CC5943', app: 'santa-point' },
  { key: 'games', label: 'Elf Arcade', icon: '🎮', hue: '#FF4D6D', app: 'games' },
  {
    key: 'shake',
    label: 'Shake the Snow Globe',
    icon: '🔮',
    hue: '#F4F7FF',
    action: () => {
      useOS.getState().shake()
      sfx.shake()
    },
  },
  { key: 'about', label: 'About ElfOS', icon: '🎩', hue: '#FFC857', app: 'about' },
]

function Ornament({ item, mouseX }: { item: DockItem; mouseX: MotionValue<number> }) {
  const ref = useRef<HTMLButtonElement>(null)
  const running = useOS((s) => (item.app ? !!s.windows[item.app] : false))
  const dist = useTransform(mouseX, (x) => {
    const b = ref.current?.getBoundingClientRect()
    return b ? x - (b.left + b.width / 2) : 999
  })
  const size = useSpring(useTransform(dist, [-160, 0, 160], [52, 84, 52]), { stiffness: 380, damping: 26 })
  const lift = useTransform(size, [52, 84], [0, -14])

  return (
    <motion.button
      ref={ref}
      className="ornament"
      style={{ width: size, height: size, y: lift, ['--hue' as string]: item.hue }}
      whileTap={{ scale: 0.85, rotate: -8 }}
      onClick={() => {
        sfx.open()
        if (item.app) {
          const os = useOS.getState()
          const w = os.windows[item.app]
          if (w && !w.minimized && w.z === os.zTop) os.minimize(item.app)
          else os.open(item.app)
        }
        item.action?.()
      }}
      aria-label={item.label}
    >
      <span className="ornament__cap" />
      <span className="ornament__icon"><ThemeIcon name={item.key} fallback={item.icon} /></span>
      <span className="ornament__tip">{item.label}</span>
      {running && <span className="ornament__dot" />}
    </motion.button>
  )
}

export function Dock() {
  const mouseX = useMotionValue(Infinity)
  return (
    <div className="dock-wrap">
      <motion.div className="dock glass" onMouseMove={(e) => mouseX.set(e.clientX)} onMouseLeave={() => mouseX.set(Infinity)}>
        <span className="dock__garland" />
        {ITEMS.map((it) => (
          <Ornament key={it.key} item={it} mouseX={mouseX} />
        ))}
      </motion.div>
    </div>
  )
}
