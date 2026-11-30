import { motion } from 'motion/react'
import type { City, Elf, Portal } from '../../world/types'

const houseWidth: Record<string, number> = { cottage: 72, workshop: 86, lodge: 94, gatehouse: 92 }

type Props = {
  city: City
  elves: Elf[]
  portals: Portal[]
  selectedId?: string
  reducedMotion: boolean
  onSelectHouse: (id: string) => void
  onSelectElf: (id: string) => void
}

const activate = (callback: () => void, key: string) => {
  if (key === 'Enter' || key === ' ') callback()
}

export function CityScene({ city, elves, portals, selectedId, reducedMotion, onSelectHouse, onSelectElf }: Props) {
  return (
    <svg className="city-scene" viewBox="0 0 1000 700" role="img" aria-label={`${city.name} city operations map`}>
      <defs>
        <linearGradient id="map-sky" x1="0" x2="0" y2="1"><stop stopColor="#0b3148" /><stop offset="1" stopColor="#071b2a" /></linearGradient>
        <filter id="map-glow"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <pattern id="snow-dots" width="72" height="72" patternUnits="userSpaceOnUse"><circle cx="12" cy="17" r="1.2" fill="#f4fbf8" opacity=".48" /><circle cx="51" cy="30" r=".8" fill="#f4fbf8" opacity=".36" /><circle cx="30" cy="62" r="1" fill="#f4fbf8" opacity=".32" /></pattern>
      </defs>
      <rect width="1000" height="700" fill="url(#map-sky)" />
      <rect width="1000" height="700" fill="url(#snow-dots)" />
      <path className="aurora-line" d="M-40 126 C140 38 245 180 410 100 S725 60 1045 162" stroke={city.aurora} />
      <path className="road road-main" d="M60 300 C160 330 190 385 263 402 S455 313 530 336 S715 433 938 345" />
      <path className="road" d="M195 220 L245 470 L486 455 L575 615" />
      <path className="road" d="M420 175 L485 455 L690 475 L865 400" />
      <path className="road" d="M755 215 L690 475" />
      <g className="tree-layer" aria-hidden="true">
        {[80, 124, 325, 360, 930, 965, 120, 805, 760, 65, 350, 918].map((x, index) => <path key={`${x}-${index}`} className="fir" transform={`translate(${x} ${index % 2 ? 540 : 145})`} d="M0 30 L18 0 L36 30 L29 30 L42 51 L-6 51 L7 30 Z" />)}
      </g>
      {city.houses.map((house) => {
        const width = houseWidth[house.kind]
        const portal = house.portalId ? portals.find((item) => item.id === house.portalId) : undefined
        const selected = selectedId === house.id
        return (
          <g
            key={house.id}
            className={`map-house ${selected ? 'is-selected' : ''}`}
            transform={`translate(${house.position.x - width / 2} ${house.position.y - 48})`}
            role="button"
            tabIndex={0}
            aria-label={`${house.name}, ${house.capability} response point${portal ? ', portal node' : ''}`}
            onClick={() => onSelectHouse(house.id)}
            onKeyDown={(event) => activate(() => onSelectHouse(house.id), event.key)}
          >
            {house.kind === 'gatehouse' && <g className={`mini-portal ${portal?.stage ?? 'idle'}`}><circle cx={width / 2} cy="24" r="23" /><circle cx={width / 2} cy="24" r="15" /></g>}
            <path className="house-shadow" d={`M4 60 H${width - 4} V92 H4 Z`} />
            <path className="house-body" d={`M9 45 L${width / 2} 14 L${width - 9} 45 V87 H9 Z`} />
            <path className="house-roof" d={`M2 47 L${width / 2} 4 L${width - 2} 47 L${width - 9} 47 L${width / 2} 17 L9 47 Z`} />
            <rect className="window" x={width * .2} y="55" width="12" height="13" rx="2" />
            <rect className="window" x={width * .62} y="55" width="12" height="13" rx="2" />
            <path className="door" d={`M${width / 2 - 7} 87 V64 Q${width / 2} 56 ${width / 2 + 7} 64 V87 Z`} />
            {house.kind === 'workshop' && <path className="chimney" d={`M${width - 25} 27 V5 H${width - 14} V36`} />}
            {portal && <text className="portal-mark" x={width / 2} y="-8">{portal.stage === 'obstructed' ? '×' : '✦'}</text>}
            <text className="house-label" x={width / 2} y="112">{house.name}</text>
          </g>
        )
      })}
      {elves.map((elf) => (
        <motion.g
          key={elf.id}
          className={`map-elf ${selectedId === elf.id ? 'is-selected' : ''} elf-${elf.hue}`}
          initial={false}
          animate={{ x: elf.position.x, y: elf.position.y, opacity: elf.status === 'transit' ? .45 : 1 }}
          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 75, damping: 16, mass: .45 }}
          role="button"
          tabIndex={0}
          aria-label={`${elf.name}, ${elf.role}, ${elf.status.replace('-', ' ')}`}
          onClick={() => onSelectElf(elf.id)}
          onKeyDown={(event) => activate(() => onSelectElf(elf.id), event.key)}
        >
          <circle className="elf-shadow" cy="12" r="9" />
          <path className="elf-body" d="M-7 9 Q0 -13 7 9 L5 16 H-5 Z" />
          <path className="elf-hat" d="M-8 -2 Q-1 -19 8 -5 Q2 -9 -3 -4 Z" />
          <circle className="elf-face" cy="1" r="4" />
          <text className="elf-label" y="31">{elf.name}</text>
        </motion.g>
      ))}
      <g className="map-compass" aria-hidden="true"><circle cx="945" cy="636" r="28" /><path d="M945 614 L952 642 L945 658 L938 642 Z" /><text x="945" y="680">N</text></g>
    </svg>
  )
}
