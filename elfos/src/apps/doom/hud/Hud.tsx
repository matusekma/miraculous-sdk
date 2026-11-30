/**
 * Doom-95 status-bar HUD as a DOM overlay (not canvas-drawn), so it reuses the ElfOS
 * glass/pill/font tokens and updates at ~15fps independent of the 60fps pixel loop.
 * Layout: PRESENTS (ammo) + FROST (armor) · reactive face · SPIRIT (health) + enemies left.
 */
import type { FaceState, HudSnapshot } from '../engine/types'
import { THEME } from '../theme/christmas'

const FACE: Record<FaceState, string> = { ok: '🧑‍🎄', hurt: '😣', grin: '😄', dead: '💀' }
const SLOT_ICON = ['', '🍬', '❄️', '🎄', '🎁'] // index 1..4

export function Hud({ hud }: { hud: HudSnapshot }) {
  const L = THEME.labels
  return (
    <div className="doom__hud">
      <div className="doom__cluster">
        <div className="doom__stat">
          <span className="doom__num">{hud.ammo}</span>
          <span className="doom__label">{L.ammo}</span>
        </div>
        <div className="doom__stat">
          <span className="doom__num doom__num--sm">{hud.armor}%</span>
          <span className="doom__label">{L.armor}</span>
        </div>
      </div>

      <div className={`doom__face doom__face--${hud.face}`}>
        <span>{FACE[hud.face]}</span>
      </div>

      <div className="doom__cluster doom__cluster--right">
        <div className="doom__stat">
          <span className={`doom__num ${hud.health <= 25 ? 'doom__num--low' : ''}`}>{hud.health}%</span>
          <span className="doom__label">{L.health}</span>
        </div>
        <div className="doom__stat">
          <span className="doom__num doom__num--sm">{hud.enemiesLeft}</span>
          <span className="doom__label">GREMLINS</span>
        </div>
      </div>

      <div className="doom__slots">
        {[1, 2, 3, 4].map((slot) => (
          <span
            key={slot}
            className={`pill ${hud.weapon === slot ? 'is-active' : ''} ${hud.owned[slot] ? '' : 'is-locked'}`}
          >
            {slot} {SLOT_ICON[slot]}
          </span>
        ))}
      </div>
    </div>
  )
}
