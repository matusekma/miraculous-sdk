import { create } from 'zustand'

export const THEMES = [
  { id: 'classic', name: 'ElfOS Classic', icon: '✦', tag: 'THE ORIGINAL', description: 'Aurora glass, snowy nights, Christmas magic.' },
  { id: 'pixel', name: 'Pixel Art', icon: '▦', tag: '8-BIT WORKSHOP', description: 'Crisp pixels, arcade colors, satisfyingly square.' },
  { id: 'lego', name: 'LEGO', icon: '▤', tag: 'BRICK BY BRICK', description: 'Primary colors, raised studs, toy-box charm.' },
  { id: 'sap', name: 'SAP UI', icon: '▥', tag: 'MORNING HORIZON', description: 'Fiori-inspired clarity. Even elves mean business.' },
  { id: 'abyss', name: 'Bathysphere 1934', icon: '◎', tag: 'A STRANGE DISCOVERY', description: 'A brass-and-phosphor station, 3,028 feet below.' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']
const STORAGE_KEY = 'elfos.theme'
const isTheme = (value: unknown): value is ThemeId => THEMES.some(theme => theme.id === value)

function readTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return isTheme(saved) ? saved : 'classic'
  } catch {
    // Storage may be disabled; changing themes still works for this session.
    return 'classic'
  }
}

export const useTheme = create<{ theme: ThemeId; setTheme: (theme: ThemeId) => void }>((set) => ({
  theme: readTheme(),
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    set({ theme })
    try { localStorage.setItem(STORAGE_KEY, theme) } catch { /* Session-only preference. */ }
  },
}))

/** Run before React renders so a saved theme also covers the boot screen. */
export function initializeTheme() {
  document.documentElement.dataset.theme = useTheme.getState().theme
}
