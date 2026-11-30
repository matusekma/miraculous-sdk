import { useMinigames } from '../minigames/store'
import { create } from 'zustand'
import type { LineId, Stage } from './factory'

export type AppId = 'delivery' | 'factory' | 'terminal' | 'reindeer' | 'about' | 'wishes' | 'games'

export interface Win {
  id: AppId
  z: number
  minimized: boolean
  maximized: boolean
}

export interface Toast {
  id: number
  icon: string
  title: string
  body?: string
  tone?: 'info' | 'good' | 'warn' | 'grinch'
}

export type FocusTarget = 'factory' | 'wrap' | 'sleigh' | 'santa' | 'stables' | 'post' | 'launch' | null

export const LAUNCH_DATE = (() => {
  const now = new Date()
  const d = new Date(now.getFullYear(), 11, 24, 18, 0, 0)
  if (now > new Date(now.getFullYear(), 11, 26)) d.setFullYear(now.getFullYear() + 1)
  return d
})()

interface OSState {
  phase: 'off' | 'bios' | 'splash' | 'desktop'
  windows: Partial<Record<AppId, Win>>
  zTop: number
  timeOffset: number
  spirit: number
  urgency: number
  grinch: boolean
  grinchHits: number
  shakeAt: number
  launches: number
  focus: FocusTarget
  toasts: Toast[]
  jingleOpen: boolean
  muted: boolean
  factoryFilter: { lateOnly: boolean; line: LineId | null; stage: Stage | null }
  setPhase: (p: OSState['phase']) => void
  open: (id: AppId) => void
  close: (id: AppId) => void
  minimize: (id: AppId) => void
  toggleMax: (id: AppId) => void
  raise: (id: AppId) => void
  showDesktop: () => void
  setDaysToLaunch: (days: number | null) => void
  setSpirit: (v: number) => void
  setUrgency: (v: number) => void
  setGrinch: (v: boolean) => void
  hitGrinch: () => void
  shake: () => void
  launch: () => void
  setFocus: (f: FocusTarget) => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
  setJingle: (v: boolean) => void
  toggleMute: () => void
  setFactoryFilter: (f: Partial<OSState['factoryFilter']>) => void
}

let toastSeq = 0

export const useOS = create<OSState>((set, get) => ({
  phase: 'off',
  windows: { delivery: { id: 'delivery', z: 1, minimized: false, maximized: false } },
  zTop: 10,
  timeOffset: 0,
  spirit: 86,
  urgency: 0.6,
  grinch: false,
  grinchHits: 0,
  shakeAt: 0,
  launches: 0,
  focus: null,
  toasts: [],
  jingleOpen: false,
  muted: false,
  factoryFilter: { lateOnly: false, line: null, stage: null },

  setPhase: (phase) => set({ phase }),

  open: (id) =>
    set((s) => ({
      zTop: s.zTop + 1,
      windows: { ...s.windows, [id]: { id, z: s.zTop + 1, minimized: false, maximized: s.windows[id]?.maximized ?? false } },
    })),
  close: (id) =>
    set((s) => {
      if (id === 'delivery') return s
      const windows = { ...s.windows }
      delete windows[id]
      return { windows, focus: Object.keys(windows).length ? s.focus : null }
    }),
  minimize: (id) => set((s) => id === 'delivery' ? s : ({ windows: { ...s.windows, [id]: { ...s.windows[id]!, minimized: true } } })),
  toggleMax: (id) => set((s) => ({ windows: { ...s.windows, [id]: { ...s.windows[id]!, maximized: !s.windows[id]!.maximized } } })),
  raise: (id) => {
    const w = get().windows[id]
    if (!w || w.z === get().zTop) return
    set((s) => ({ zTop: s.zTop + 1, windows: { ...s.windows, [id]: { ...w, z: s.zTop + 1 } } }))
  },
  showDesktop: () =>
    set((s) => ({
      focus: null,
      windows: Object.fromEntries(Object.entries(s.windows).map(([k, w]) => [k, { ...w!, minimized: k !== 'delivery' }])),
    })),

  setDaysToLaunch: (days) =>
    set({ timeOffset: days === null ? 0 : LAUNCH_DATE.getTime() - days * 86400000 - Date.now() }),

  setSpirit: (spirit) => set({ spirit }),
  setUrgency: (urgency) => set({ urgency }),
  setGrinch: (grinch) => { if (grinch && useMinigames.getState().session) return; set({ grinch, grinchHits: 0 }) },
  hitGrinch: () => set((s) => ({ grinchHits: s.grinchHits + 1 })),
  shake: () => set({ shakeAt: performance.now() }),
  launch: () => set((s) => ({ launches: s.launches + 1 })),
  setFocus: (focus) => set({ focus }),

  toast: (t) => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }))
    setTimeout(() => get().dismiss(id), 5200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setJingle: (jingleOpen) => set({ jingleOpen }),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  setFactoryFilter: (f) => set((s) => ({ factoryFilter: { ...s.factoryFilter, ...f } })),
}))

export const now = () => Date.now() + useOS.getState().timeOffset
export const msToLaunch = () => LAUNCH_DATE.getTime() - now()
export const daysToLaunch = () => msToLaunch() / 86400000
/** 0 = relaxed summer, 1 = Christmas Eve panic */
export const urgencyFor = (days: number) => Math.max(0, Math.min(1, 1 - days / 60))
