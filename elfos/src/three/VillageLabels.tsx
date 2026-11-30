import { BUILDINGS, labelEls, useBuildingStatus, useVillageUI } from './Village'
import { useOS, type FocusTarget } from '../store/os'
import { ThemeIcon, type ThemeIconName } from '../components/ThemeIcon'

type Key = Exclude<FocusTarget, null | 'launch'>
const ICONS: Record<Key, ThemeIconName> = { factory: 'factory', wrap: 'delivery', sleigh: 'delivery', santa: 'brand', stables: 'reindeer', post: 'wishes' }

const ALL: { key: Key; label: string; emoji: string }[] = [
  ...BUILDINGS.map((b) => ({ key: b.key, label: b.label, emoji: b.emoji })),
  { key: 'sleigh', label: 'Sleigh Bay', emoji: '🛷' },
]

function Label({ k, label, emoji }: { k: Key; label: string; emoji: string }) {
  const status = useBuildingStatus(k)
  const hovered = useVillageUI((s) => s.hover === k)
  const focused = useOS((s) => s.focus === k)
  const active = hovered || focused
  return (
    <div
      className="village-label-anchor"
      ref={(el) => {
        if (el) labelEls.set(k, el)
        else labelEls.delete(k)
      }}
    >
      <div className={`village-label tone-${status.tone} ${active ? 'is-hover' : ''}`}>
        <span className="village-label__title">
          <ThemeIcon name={ICONS[k]} fallback={emoji} /> {label}
        </span>
        <span className="village-label__status">{status.text}</span>
      </div>
    </div>
  )
}

export function VillageLabels() {
  return (
    <div className="village-labels" aria-hidden>
      {ALL.map((b) => (
        <Label key={b.key} k={b.key} label={b.label} emoji={b.emoji} />
      ))}
    </div>
  )
}
