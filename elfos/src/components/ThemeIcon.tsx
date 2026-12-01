import { useTheme } from '../store/theme'

export type ThemeIconName = 'home' | 'factory' | 'wishes' | 'reindeer' | 'jingle' | 'terminal' | 'games' | 'shake' | 'about' | 'delivery' | 'brand' | 'santa-point'

// Glyph names/code points from SAP's official SAP-icons.json (see asset NOTICE).
const SAP_ICONS: Record<ThemeIconName, string> = {
  home: '\ue070', factory: '\ue078', wishes: '\ue037', reindeer: '\ue0b3',
  jingle: '\ue175', terminal: '\ue1cc', games: '\ue0c6', shake: '\ue091',
  'santa-point': '\ue1cc',
  about: '\ue05c', delivery: '\ue011', brand: '\ue011',
}
const PIXELS: Record<ThemeIconName, string> = {
  home: 'M2 20V16H6V12H10V8H14V4H18V8H22V12H26V16H30V26H2ZM14 8V14H20V12H18V8Z',
  factory: 'M3 27V13H7V9H11V13H15V9H19V15H23V3H27V27ZM7 19V23H11V19ZM15 19V23H19V19ZM23 19V23H27V19Z',
  wishes: 'M2 7H30V25H2ZM6 11V15H10V19H22V15H26V11H22V15H10V11Z',
  reindeer: 'M6 2H10V6H14V10H18V6H22V2H26V10H22V14H24V26H8V14H10V10H6ZM10 16V20H14V16ZM18 16V20H22V16Z',
  jingle: 'M14 2H18V10H22V14H30V18H22V22H18V30H14V22H10V18H2V14H10V10H14Z',
  terminal: 'M2 5H30V25H20V27H24V29H8V27H12V25H2ZM6 9V21H26V9ZM8 11H12V13H14V17H12V19H8V17H10V13H8Z',
  'santa-point': 'M2 3H30V7H28V23H18V25H24V29H8V25H14V23H4V7H2ZM8 7V19H24V7ZM12 9H16V11H20V15H16V17H12Z',
  games: 'M6 7H26V11H30V27H22V23H10V27H2V11H6ZM8 11V15H4V19H8V23H12V19H16V15H12V11ZM22 11V15H26V11ZM18 17V21H22V17Z',
  shake: 'M10 2H22V6H26V10H30V22H26V26H22V30H10V26H6V22H2V10H6V6H10ZM14 8V14H8V18H14V24H18V18H24V14H18V8Z',
  about: 'M4 2H28V30H4ZM14 6V10H18V6ZM10 14V18H14V24H10V28H22V24H18V14Z',
  delivery: 'M2 8H14V2H18V8H30V28H2ZM6 12V24H14V12ZM18 12V24H26V12Z',
  brand: 'M12 2H20V6H24V10H28V22H24V26H20V30H12V26H8V22H4V10H8V6H12ZM12 10V22H20V10Z',
}
const LINE_ART: Record<ThemeIconName, string> = {
  home: 'M5 16 16 6 27 16M8 14v13h16V14M13 27v-8h6v8',
  factory: 'M5 27V14l8-5v7l8-5v16ZM23 27V5h4v22M9 21h1m6 0h1',
  wishes: 'M4 9h24v17H4ZM4 10l12 9 12-9',
  reindeer: 'M10 15 7 9V4m0 5L3 6m19 9 3-6V4m0 5 4-3M10 15h12l-2 12h-8ZM13 19h0m6 0h0',
  jingle: 'm16 4 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z',
  terminal: 'M4 5h24v20H4ZM9 11l4 4-4 4m8 0h6M12 29h8m-4-4v4',
  'santa-point': 'M3 5h26M5 5v18h22V5M16 23v6m-5 0h10M12 10l8 4-8 4Z',
  games: 'M9 10h14l5 4v12h-6l-3-5h-6l-3 5H4V14ZM10 12v8m-4-4h8m7-2h0m4 4h0',
  shake: 'M24 8a12 12 0 1 0 3 13M24 3v8h-8M16 9v8l5 3',
  about: 'M16 7h0m-3 7h3v11m-3 0h6',
  delivery: 'm4 10 12-6 12 6v15l-12 5-12-5ZM4 10l12 6 12-6M16 16v14M10 7l12 6',
  brand: 'M9 5h14v5h5v17H4V10h5ZM10 17h12m-12 5h12',
}
const NAUTICAL: Partial<Record<ThemeIconName, string>> = {
  home: 'M6 25V14a10 10 0 0 1 20 0v11ZM9 25h14M12 14a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  reindeer: 'M7 12h17l5 6-5 6H7a6 6 0 0 1 0-12ZM14 12V6h6m-2 10h0m5 0h0',
  jingle: 'M16 5v22M5 16h22M16 16 25 7M10 10a9 9 0 1 0 12 12',
  shake: 'M7 25a12 12 0 1 1 18 0M10 24h12M16 19l6-8M14 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  brand: 'M7 24V13a9 9 0 0 1 18 0v11ZM11 14a5 5 0 1 0 10 0 5 5 0 1 0-10 0M6 28h20',
}

export function ThemeIcon({ name, fallback }: { name: ThemeIconName; fallback: string }) {
  const theme = useTheme(s => s.theme)
  if (theme === 'classic') return <>{fallback}</>
  if (theme === 'sap') return <span className="theme-icon theme-icon--sap" aria-hidden>{SAP_ICONS[name]}</span>
  return <svg className={`theme-icon theme-icon--${theme}`} viewBox="0 0 32 32" aria-hidden focusable="false">
    {theme === 'pixel' ? <path fill="currentColor" fillRule="evenodd" d={PIXELS[name]} /> : <>
      {theme === 'abyss' && <circle cx="16" cy="16" r="15" fill="#123f39" stroke="#c5a15c" />}
      {theme === 'lego' && <><rect x="1" y="3" width="30" height="27" rx="3" fill="#ffcf00" stroke="#a97800" /><circle cx="9" cy="5" r="3" fill="#ffe568" /><circle cx="23" cy="5" r="3" fill="#ffe568" /></>}
      <g transform={theme === 'abyss' ? 'translate(4 4) scale(.75)' : 'translate(3 4) scale(.8)'}>
        <path d={theme === 'abyss' ? NAUTICAL[name] ?? LINE_ART[name] : LINE_ART[name]} fill="none" stroke={theme === 'abyss' ? '#e3be72' : '#0055a6'} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>}
  </svg>
}
