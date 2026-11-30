/**
 * Sleigh Doom — React surface. Owns the canvas, the rAF loop, input, pause, and cleanup.
 * The engine GameState lives in a ref (never React state) so the 60fps loop triggers no
 * re-render; only a throttled HUD snapshot flows into React.
 *
 * NOTE on the elfSH-crash anti-pattern: every useEffect here uses a BLOCK body with an
 * explicit `return () => {…}` cleanup. Never `useEffect(() => fn(), deps)` — React 19
 * StrictMode would call fn()'s return value as a cleanup and crash.
 */
import { useEffect, useRef, useState } from 'react'
import { useOS } from '../../store/os'
import { initGame, readHud, resizeGame, updateGame } from './engine/update'
import { renderFrame } from './engine/render'
import { RH_TARGET, RW_MAX, type GameState, type HudSnapshot } from './engine/types'
import { THEME } from './theme/christmas'
import { Hud } from './hud/Hud'
import { sfx } from '../../lib/sfx'

const INITIAL_HUD: HudSnapshot = { health: 100, armor: 50, ammo: 50, maxAmmo: 150, weapon: 1, owned: [false, true, true, true, true], face: 'ok', enemiesLeft: 10, phase: 'playing' }

/** Render at a fixed height but the surface's aspect ratio: maximizing widens the FOV, not zoom. */
function pickResolution(surfaceW: number, surfaceH: number): { w: number; h: number } {
  const aspect = surfaceW > 0 && surfaceH > 0 ? surfaceW / surfaceH : 1.6
  const h = RH_TARGET
  const w = Math.max(320, Math.min(RW_MAX, Math.round(h * aspect)))
  return { w: w & ~1, h } // even width keeps the >>1 center math exact
}

function makeImage(canvas: HTMLCanvasElement, w: number, h: number): ImageData | null {
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { alpha: false })
  return ctx ? ctx.createImageData(w, h) : null
}

/** Movement keys → boolean InputState fields. Fire (Space), use (E), and weapon-switch
 *  (Digit1..4) are handled separately because they're edge-triggered / non-boolean. */
type MoveKey = 'fwd' | 'back' | 'left' | 'right' | 'strafeL' | 'strafeR'
const KEYMAP: Record<string, MoveKey> = {
  KeyW: 'fwd', ArrowUp: 'fwd',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'strafeL', KeyD: 'strafeR',
  ArrowLeft: 'left', ArrowRight: 'right',
  KeyQ: 'left',
}

/** Clear every held/edge input flag (on blur / tab-hide / focus loss). */
function clearInput(gs: GameState | null): void {
  if (!gs) return
  const i = gs.input
  i.fwd = i.back = i.left = i.right = i.strafeL = i.strafeR = i.fire = false
  i.firePressed = i.use = i.usePressed = false
}

export function DoomGame({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const gsRef = useRef<GameState | null>(null)
  const pausedRef = useRef(false)
  const notifyRef = useRef<(gs: GameState) => void>(() => {})
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState<null | 'won' | 'lost'>(null)

  const minimized = useOS((s) => s.windows.games?.minimized ?? false)
  const toast = useOS((s) => s.toast)

  // Keep the pause flag in sync with the OS window's minimized state.
  useEffect(() => {
    pausedRef.current = minimized || !started || ended !== null
  }, [minimized, started, ended])

  // Keep the latest toast-firing closure reachable from the (stable) rAF loop.
  useEffect(() => {
    notifyRef.current = (gs: GameState) => {
      if (gs.notified) return
      gs.notified = true
      if (gs.phase === 'won') {
        THEME.sfx.win()
        toast({ icon: '🎁', title: 'Workshop secured!', body: 'Every gremlin unwrapped. The presents are safe. 🎄', tone: 'good' })
        setEnded('won')
      } else if (gs.phase === 'lost') {
        THEME.sfx.lose()
        toast({ icon: '💀', title: 'Down the chimney…', body: 'The gremlins got you. Try again?', tone: 'grinch' })
        setEnded('lost')
      }
    }
  }, [toast])

  // Init once + run the rAF loop. Cleanup cancels rAF and drops the state.
  useEffect(() => {
    const canvas = canvasRef.current
    const surface = surfaceRef.current
    if (!canvas || !surface) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const { w, h } = pickResolution(surface.clientWidth, surface.clientHeight)
    const image = makeImage(canvas, w, h)
    if (!image) return
    const gs = initGame(THEME, image)
    gsRef.current = gs

    let raf = 0
    let last = performance.now()
    let hudTick = 0

    const frame = (nowT: number) => {
      const dt = Math.min(50, nowT - last) // clamp big jumps after pause/minimize
      last = nowT
      if (!pausedRef.current) {
        updateGame(gs, dt, THEME)
        renderFrame(gs, THEME)
        ctx.putImageData(gs.image, 0, 0) // gs.image is swapped on resize — read it fresh
        if (gs.phase !== 'playing') notifyRef.current(gs)
        hudTick += dt
        if (hudTick > 66) { hudTick = 0; setHud(readHud(gs, THEME)) }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    // Re-resolution the buffer when the surface size changes (window resize / maximize).
    const ro = new ResizeObserver(() => {
      const g = gsRef.current
      if (!g) return
      const next = pickResolution(surface.clientWidth, surface.clientHeight)
      if (next.w === g.rw && next.h === g.rh) return
      const img = makeImage(canvas, next.w, next.h)
      if (img) resizeGame(g, img)
    })
    ro.observe(surface)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      gsRef.current = null
    }
  }, [])

  // Pause when the browser tab is hidden; keep key state clean.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) clearInput(gsRef.current)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const onKey = (down: boolean) => (e: React.KeyboardEvent) => {
    const gs = gsRef.current
    if (!gs) return
    const i = gs.input
    if (e.code === 'Space') {
      e.preventDefault()
      if (down && !e.repeat) i.firePressed = true
      i.fire = down
      return
    }
    if (e.code === 'KeyE') {
      e.preventDefault()
      if (down && !e.repeat) i.usePressed = true
      i.use = down
      return
    }
    if (e.code.startsWith('Digit') && down) {
      const n = Number(e.code.slice(5))
      if (n >= 1 && n <= 4) { e.preventDefault(); i.switchTo = n }
      return
    }
    const action = KEYMAP[e.code]
    if (!action) return
    e.preventDefault()
    i[action] = down
  }

  const begin = () => {
    sfx.unlock()
    setStarted(true)
    surfaceRef.current?.focus()
  }

  const restart = () => {
    const canvas = canvasRef.current
    const prev = gsRef.current
    if (!canvas) return
    const w = prev?.rw ?? pickResolution(surfaceRef.current?.clientWidth ?? 0, surfaceRef.current?.clientHeight ?? 0).w
    const h = prev?.rh ?? RH_TARGET
    const image = makeImage(canvas, w, h)
    if (!image) return
    const fresh = initGame(THEME, image)
    gsRef.current = fresh
    setHud(readHud(fresh, THEME))
    setEnded(null)
    surfaceRef.current?.focus()
  }

  return (
    <div className="doom">
      <button className="doom__exit" onClick={onExit} aria-label="Back to arcade">← Arcade</button>

      <div
        ref={surfaceRef}
        className="doom__surface"
        tabIndex={0}
        onKeyDown={onKey(true)}
        onKeyUp={onKey(false)}
        onBlur={() => clearInput(gsRef.current)}
        onPointerDown={(e) => { e.currentTarget.focus() }}
      >
        <canvas ref={canvasRef} className="doom__canvas" />

        {!started && (
          <div className="doom__overlay">
            <h2 className="display">🎄 Sleigh Doom</h2>
            <p className="muted">Clear the workshop of the Grinch’s gremlins.</p>
            <p className="doom__keys">WASD / Arrows move · Q + ← → turn · Space fires</p>
            <p className="doom__keys">E opens doors · 1-4 switch weapons</p>
            <button className="btn btn--accent" onClick={begin}>▶ Click to play</button>
          </div>
        )}

        {ended && (
          <div className="doom__overlay">
            <h2 className="display">{ended === 'won' ? '🎁 Workshop Secured!' : '💀 Game Over'}</h2>
            <p className="muted">{ended === 'won' ? 'The North Pole is safe. Ho ho ho!' : 'The gremlins overran the workshop.'}</p>
            <button className="btn btn--accent" onClick={restart}>↻ Play again</button>
          </div>
        )}
      </div>

      <Hud hud={hud} />
    </div>
  )
}
