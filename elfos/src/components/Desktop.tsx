import { AnimatePresence } from 'framer-motion'
import type { ReactNode } from 'react'
import { useOS, type AppId } from '../store/os'
import { MenuBar } from './MenuBar'
import { Dock } from './Dock'
import { Window, type AppMeta } from './Window'
import { Widgets } from './Widgets'
import { Toasts } from './Toasts'
import { Jingle } from './Jingle'
import { MinigameHost } from '../minigames/MinigameHost'
import { Grinch } from './Grinch'
import { FactoryApp } from '../apps/Factory'
import { WishesApp } from '../apps/Wishes'
import { ReindeerApp } from '../apps/Reindeer'
import { TerminalApp } from '../apps/Terminal'
import { AboutApp } from '../apps/About'
import { GamesApp } from '../apps/Games'
import DeliveryMap from '../minigames/games/Delivery'

const APPS: Record<AppId, AppMeta & { render: () => ReactNode }> = {
  delivery: { title: 'Frostpine Delivery Map', icon: '🎁', size: [760, 640], pos: [330, 56], persistent: true, render: () => <DeliveryMap /> },
  factory: { title: 'Toy Factory Control', icon: '🏭', size: [1260, 720], pos: [-14, 56], render: () => <FactoryApp /> },
  wishes: { title: 'Wish Post Office', icon: '💌', size: [1080, 600], pos: [-40, 70], render: () => <WishesApp /> },
  reindeer: { title: 'Reindeer Stables', icon: '🦌', size: [760, 600], pos: [-60, 80], render: () => <ReindeerApp /> },
  terminal: { title: 'elfsh — tinsel@northpole', icon: '⌨️', size: [700, 440], pos: [360, 120], render: () => <TerminalApp /> },
  about: { title: 'About ElfOS', icon: '🎩', size: [880, 640], pos: [340, 60], render: () => <AboutApp /> },
  games: { title: 'Elf Arcade', icon: '🎮', size: [960, 600], pos: [140, 90], render: () => <GamesApp /> },
}

export function Desktop() {
  const windows = useOS((s) => s.windows)
  return (
    <div className="desktop">
      <MenuBar />
      <Widgets />
      <AnimatePresence>
        {(Object.keys(windows) as AppId[]).map((id) => (
          <Window key={id} id={id} meta={APPS[id]}>
            {APPS[id].render()}
          </Window>
        ))}
      </AnimatePresence>
      <Dock />
      <Toasts />
      <Jingle />
      <Grinch />
      <MinigameHost />
    </div>
  )
}
