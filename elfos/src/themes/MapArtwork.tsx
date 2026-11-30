import type { ThemeId } from '../store/theme'
import { ASSET_PALETTES } from './assetPalette'

/** Artwork only: map coordinates, routes and interaction targets stay in Delivery. */
export function MapHome({ theme }: { theme: ThemeId }) {
  const p = ASSET_PALETTES[theme]
  if (theme === 'classic') return <>
    <path d="M-18 -24L0 -15V4L-18 -5Z" fill="#767ca1" /><path d="M0 -15L19 -25V-6L0 4Z" fill="#50567b" />
    <path d="M-23 -25L-5 -43L24 -26L0 -13Z" fill="#dce4f5" /><path d="M-12 -19L-5 -15V-8L-12 -12M6 -17L13 -21V-14L6 -10" fill="#ffc857" />
  </>
  if (theme === 'pixel') return <g shapeRendering="crispEdges">
    <path d="M-20 2V-24H-16V-30H-10V-36H-4V-42H4V-36H10V-30H16V-24H20V2Z" fill={p.trim} />
    <path d="M-16 -22H16V2H-16Z" fill={p.body} /><path d="M-12 -18H-4V-10H-12ZM4 -18H12V-10H4ZM-4 -4H4V2H-4Z" fill={p.accent} />
    <path d="M-12 -28H12V-24H-12ZM-6 -34H6V-28H-6Z" fill={p.glass} />
  </g>
  if (theme === 'lego') return <>
    <path d="M-21 -25 0 -14 21 -25V-1L0 10-21-1Z" fill={p.body} stroke="#981e28" />
    <path d="M0 -14 21 -25V-1L0 10Z" fill={p.trim} />
    <path d="M-24 -27 0 -40 24 -27 0 -14Z" fill={p.accent} stroke="#ad8500" />
    {[-10, 3].map(x => [-31, -23].map(y => <g key={`${x}:${y}`}><path d={`M${x - 4} ${y - 3}v4a5 3 0 0 0 10 0v-4`} fill="#cba300" /><ellipse cx={x + 1} cy={y - 3} rx="5" ry="3" fill="#ffe96b" /></g>))}
    <path d="M-16 -17 -8 -13V-4L-16-8ZM7 -10l8-4v9l-8 4Z" fill={p.glass} />
  </>
  if (theme === 'sap') return <>
    <path d="M-18 -39 1 -46 20 -37V0L1 8-18 0Z" fill={p.body} stroke="#809ab2" />
    <path d="M1 -31 20 -37V0L1 8Z" fill="#abc9e5" /><path d="M-20 -40 0 -48 22 -38 1 -30Z" fill={p.trim} />
    {[-29, -18, -7].map(y => <path key={y} d={`M-14 ${y}l11 4v6l-11-4ZM5 ${y + 4}l11-4v6l-11 4Z`} fill={p.glass} stroke={p.trim} strokeWidth=".5" />)}
    <path d="M-3 1H3V7H-3Z" fill={p.trim} />
  </>
  return <>
    <ellipse cy="3" rx="25" ry="8" fill={p.trim} stroke={p.accent} />
    <path d="M-20 0V-21a20 20 0 0 1 40 0V0Q0 13-20 0" fill={p.body} stroke={p.accent} strokeWidth="2" />
    <path d="M-20-20Q0-36 20-20M-19-6Q0 5 19-6" fill="none" stroke={p.accent} />
    <circle cy="-16" r="9" fill={p.accent} /><circle cy="-16" r="6" fill={p.glass} /><path d="M-3-19h4" stroke="#efffde" strokeWidth="2" />
    <path d="M-8-38v-7H8v7M23 5q10-10 6-23" fill="none" stroke={p.accent} strokeWidth="3" />
  </>
}

export function MapCourier({ theme, index }: { theme: ThemeId; index: number }) {
  const p = ASSET_PALETTES[theme]
  const color = index ? '#ffc857' : '#3fe0c5'
  if (theme === 'classic') return <>
    <ellipse cy="15" rx="13" ry="6" fill="#060b1d" opacity=".6" /><path d="M-10 0L0 -24L12 0Z" fill={color} stroke="#0b1530" strokeWidth="2" />
    <circle cy="3" r="7" fill="#ffe1ca" /><path d="M-8 12H8" stroke={color} strokeWidth="8" />
  </>
  if (theme === 'pixel') return <g shapeRendering="crispEdges"><path d="M-8-20H8V-16H12V4H8V10H12V18H4V12H-4V18H-12V10H-8V4H-12V-16H-8Z" fill={color} stroke={p.trim} strokeWidth="2" /><path d="M-8-8H-2V-2H-8ZM2-8H8V-2H2Z" fill={p.trim} /></g>
  if (theme === 'lego') return <><rect x="-4" y="-24" width="8" height="6" rx="2" fill="#ffd833" /><rect x="-9" y="-19" width="18" height="17" rx="5" fill="#ffd833" stroke="#b28900" /><path d="M-10 0H10L14 14H-14Z" fill={index ? '#e52b32' : '#0055a6'} /><path d="M-6 14v8m12-8v8" stroke="#ffcf00" strokeWidth="7" /><path d="M-4-12h0m8 0h0" stroke="#142b44" strokeLinecap="round" strokeWidth="3" /></>
  if (theme === 'sap') return <><rect x="-13" y="-13" width="26" height="26" rx="5" fill={p.body} stroke={p.trim} strokeWidth="2" /><path d="M-7-5H7M-7 0H7M-7 5H3" stroke={p.trim} strokeWidth="2" /><circle cx="-9" cy="16" r="3" fill={p.trim} /><circle cx="9" cy="16" r="3" fill={p.trim} /><circle cy="-18" r="4" fill={color} stroke={p.trim} /></>
  return <><ellipse cy="15" rx="13" ry="5" fill="#031b1b" /><path d="M-6-2H6L11 17H-11Z" fill={p.body} stroke={p.accent} /><circle cy="-10" r="12" fill={p.accent} /><circle cy="-10" r="8" fill={p.trim} /><circle cy="-10" r="5" fill={color} /><path d="M-10 18h8m4 0h8" stroke={p.accent} strokeWidth="4" /></>
}
