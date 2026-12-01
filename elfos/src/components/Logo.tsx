import { useId } from 'react'
import { useTheme } from '../store/theme'
import { ThemeIcon } from './ThemeIcon'

/** ElfOS mark: an elf hat that doubles as the stroke of a power symbol. */
export function Logo({ size = 48, animated = false, glow = true, forceClassic = false }: { size?: number; animated?: boolean; glow?: boolean; forceClassic?: boolean }) {
  const id = useId().replace(/:/g, '')
  const theme = useTheme(s => s.theme)
  if (!forceClassic && theme !== 'classic') return <span className="theme-mark" role="img" aria-label="ElfOS logo" style={{ width: size, height: size, fontSize: size }}><ThemeIcon name="brand" fallback="" /></span>
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={animated ? 'logo logo--animated' : 'logo'} aria-label="ElfOS logo">
      <defs>
        <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3FE0C5" />
          <stop offset="1" stopColor="#8B6CFF" />
        </linearGradient>
        <linearGradient id={`hat-${id}`} x1="0" y1="1" x2="0.6" y2="0">
          <stop offset="0" stopColor="#FF4D6D" />
          <stop offset="1" stopColor="#FF8FA3" />
        </linearGradient>
        <filter id={`glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter={glow ? `url(#glow-${id})` : undefined}>
        <path
          className="logo__ring"
          d="M 70.5 36 A 31 31 0 1 1 29.5 36"
          fill="none"
          stroke={`url(#ring-${id})`}
          strokeWidth="9"
          strokeLinecap="round"
          pathLength={100}
        />
        <g className="logo__hat">
          <path
            d="M37 58 C 41 44, 44 30, 50 18 C 54 10, 62 7, 70 12 C 63 13, 59 19, 58 27 C 59 38, 61 48, 63 58 Z"
            fill={`url(#hat-${id})`}
          />
          <rect x="33" y="54" width="34" height="10" rx="5" fill="#F4F7FF" />
          <circle cx="71" cy="13" r="6" fill="#FFC857" />
        </g>
      </g>
    </svg>
  )
}
