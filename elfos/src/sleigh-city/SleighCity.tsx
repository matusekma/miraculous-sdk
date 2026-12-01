import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PCFShadowMap } from 'three'
import { Scene, type Runtime } from './Scene'
import { controlCode, syncHeldInput } from './input'
import { buildings, createGame, emptyInput, resetSleigh, STREETS, type Game } from './model'

function drawMap(canvas: HTMLCanvasElement, game: Game) {
  const ctx = canvas.getContext('2d')!
  const size = canvas.width, scale = size / 310
  ctx.fillStyle = '#142b35'; ctx.fillRect(0, 0, size, size)
  ctx.save(); ctx.translate(size / 2, size / 2); ctx.scale(scale, scale)
  ctx.strokeStyle = '#45616b'; ctx.lineWidth = 12
  for (const s of STREETS) { ctx.beginPath(); ctx.moveTo(s, -146); ctx.lineTo(s, 146); ctx.moveTo(-146, s); ctx.lineTo(146, s); ctx.stroke() }
  ctx.fillStyle = '#233e47'
  for (const b of buildings) ctx.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth)
  ctx.fillStyle = '#85f4c7'
  for (const gift of game.targets) if (!gift.cooldown) { ctx.beginPath(); ctx.arc(gift.x, gift.z, 2.8, 0, Math.PI * 2); ctx.fill() }
  ctx.translate(game.x, game.z); ctx.rotate(-game.heading)
  ctx.fillStyle = '#fff5cf'; ctx.strokeStyle = '#172d35'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(-5, -5); ctx.lineTo(0, -2); ctx.lineTo(5, -5); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()
}

function ContextGuard({ onLost }: { onLost: () => void }) {
  const gl = useThree(state => state.gl)
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onLost)
    return () => canvas.removeEventListener('webglcontextlost', onLost)
  }, [gl, onLost])
  return null
}

export default function SleighCity({ onExit }: { onExit: () => void }) {
  const [initialGame] = useState(createGame)
  const runtime = useRef<Runtime>({ game: initialGame, input: emptyInput(), paused: true, pointer: null, aimOffset: 0, cameraReset: true })
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [paused, setPaused] = useState(false)
  const [telemetry, setTelemetry] = useState({ speed: 0, boost: 100, cheer: 0, deliveries: 0, burst: 0 })
  const root = useRef<HTMLDivElement>(null), map = useRef<HTMLCanvasElement>(null)
  const held = useRef(new Set<string>())
  const onReady = useCallback(() => { setReady(true); runtime.current.paused = document.hidden; setPaused(document.hidden); if (!document.hidden) root.current?.focus() }, [])
  const clear = useCallback(() => { held.current.clear(); runtime.current.input = emptyInput(); runtime.current.pointer = null; runtime.current.aimOffset = 0 }, [])
  const pause = useCallback((value: boolean) => { runtime.current.paused = value; clear(); setPaused(value) }, [clear])
  const onContextLost = useCallback(() => { pause(true); setUnavailable(true) }, [pause])
  const reset = useCallback(() => { resetSleigh(runtime.current.game); runtime.current.cameraReset = true; clear() }, [clear])
  const syncInput = useCallback(() => syncHeldInput(runtime.current.input, held.current), [])
  useEffect(() => {
    const id = window.setInterval(() => {
      if (runtime.current.paused) return
      const game = runtime.current.game
      const aim = Number(held.current.has('KeyQ')) - Number(held.current.has('KeyE'))
      if (aim) { runtime.current.pointer = null; runtime.current.aimOffset += aim * 0.22 }
      setTelemetry({ speed: Math.round(Math.abs(game.speed) * 3.6), boost: game.boost, cheer: game.cheer, deliveries: game.deliveries, burst: game.burstCooldown })
      if (map.current) drawMap(map.current, game)
    }, 100)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    const controlled = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyC', 'KeyQ', 'KeyE'])
    const down = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const code = controlCode(event)
      if (code === 'Escape') { event.preventDefault(); if (!event.repeat && ready) pause(!runtime.current.paused); return }
      if (!ready || runtime.current.paused) return
      // Keep native button activation and Tab navigation usable while the game has focus.
      if (event.target instanceof HTMLButtonElement && ['Space', 'Enter'].includes(code)) return
      if (code === 'KeyR') { event.preventDefault(); reset(); return }
      if (controlled.has(code)) { event.preventDefault(); held.current.add(code); syncInput() }
    }
    const up = (event: KeyboardEvent) => { held.current.delete(controlCode(event)); syncInput() }
    const blur = () => { if (ready) pause(true); else clear() }
    const visibility = () => { if (document.hidden) blur() }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', visibility)
    return () => { clear(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', visibility) }
  }, [ready, pause, reset, clear, syncInput])
  const touch = (code: string, label: string, text: string) => <button aria-label={label} onKeyDown={e => {
    if (!runtime.current.paused && ready && ['Enter', ' '].includes(e.key)) { e.preventDefault(); held.current.add(code); syncInput() }
  }} onKeyUp={() => { held.current.delete(code); syncInput() }} onBlur={() => { held.current.delete(code); syncInput() }} onPointerDown={e => {
    if (runtime.current.paused || !ready) return
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); held.current.add(code); syncInput()
  }} onPointerUp={() => { held.current.delete(code); syncInput() }} onLostPointerCapture={() => { held.current.delete(code); syncInput() }} onPointerCancel={() => { held.current.delete(code); syncInput() }}>{text}</button>

  if (unavailable) return <div className="sleigh-message" role="alert"><h1>The sleigh lost its signal.</h1><p>The graphics context was interrupted. Return to ElfOS and reopen the snowflake to try again.</p><button autoFocus onClick={onExit}>Return to ElfOS</button></div>

  return <div className="sleigh-game" ref={root} tabIndex={-1} aria-label="Sleigh City driving game" onContextMenu={e => e.preventDefault()}>
    <div className="sleigh-viewport" inert={paused} onPointerMove={e => {
      if (e.pointerType !== 'mouse' || runtime.current.paused) return
      const rect = e.currentTarget.getBoundingClientRect()
      runtime.current.pointer = { x: (e.clientX - rect.left) / rect.width * 2 - 1, y: -(e.clientY - rect.top) / rect.height * 2 + 1 }
    }} onPointerDown={e => {
      if (!ready || runtime.current.paused || e.button !== 0) return
      root.current?.focus(); e.currentTarget.setPointerCapture(e.pointerId); held.current.add('PointerFire'); syncInput()
    }} onPointerUp={() => { held.current.delete('PointerFire'); syncInput() }} onLostPointerCapture={() => { held.current.delete('PointerFire'); syncInput() }}>
      <Canvas shadows={{ type: PCFShadowMap }} frameloop={paused ? 'demand' : 'always'} dpr={[1, 1.5]} camera={{ position: [0, 7.5, 122], fov: 58, near: 0.15, far: 420 }} gl={{ antialias: true, powerPreference: 'high-performance' }} fallback={<span>3D sleigh driving view. WebGL is required.</span>}>
        <ContextGuard onLost={onContextLost} />
        <Suspense fallback={null}><Scene runtime={runtime} onReady={onReady} /></Suspense>
      </Canvas>
    </div>
    <div className="sleigh-hud" inert={paused || !ready}>
      <header className="sleigh-top">
        <div className="sleigh-brand"><span>ElfOS presents</span><h1>SLEIGH<span>CITY</span></h1><p>NORTH POLE · FREE ROAM</p></div>
        <div className="sleigh-stats"><div className="sleigh-stars" aria-label={`${Math.min(5, Math.floor(telemetry.deliveries / 3))} of 5 cheer stars`}>{Array.from({ length: 5 }, (_, i) => <span key={i} className={i < Math.floor(telemetry.deliveries / 3) ? 'lit' : ''}>★</span>)}</div><b>{String(telemetry.cheer).padStart(6, '0')}</b><span>CHRISTMAS CHEER</span></div>
        <div className="sleigh-actions"><button onClick={() => pause(true)} disabled={!ready} aria-label="Pause game">Ⅱ</button><button onClick={onExit}>Exit to ElfOS ↗</button></div>
      </header>
      <div className="sleigh-mission"><span className="sleigh-mission-icon">✧</span><div><b>Paint the town peppermint.</b><p>Hit the glowing gifts with candy. Spread a little chaos.</p></div><span className="sleigh-deliveries">{telemetry.deliveries}<small>GIFTS HIT</small></span></div>
      <div className="sleigh-bottom">
        <div className="sleigh-map-block"><div className="sleigh-map"><canvas ref={map} width={260} height={260} aria-label="North-up city minimap. Green dots are gift targets." /><span>N</span></div><p><i /> NORTH POLE CITY <span>23:59</span></p></div>
        <div className="sleigh-controls"><p><kbd>W A S D</kbd> drive <kbd>SHIFT</kbd> boost <kbd>R</kbd> unstuck</p><p><kbd>MOUSE / Q E</kbd> aim <kbd>CLICK / SPACE</kbd> candy</p><p><kbd>C</kbd> candy nova <span className={telemetry.burst > 0 ? '' : 'nova-ready'}>{telemetry.burst > 0 ? `${telemetry.burst.toFixed(1)}s` : 'READY'}</span><kbd>ESC</kbd> pause</p></div>
        <div className="sleigh-speed"><div><b>{String(telemetry.speed).padStart(3, '0')}</b><span>KM/H</span></div><div className="sleigh-boost" role="meter" aria-label="Sleigh boost" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(telemetry.boost)}><i style={{ width: `${telemetry.boost}%` }} /></div><p>REINDEER OVERDRIVE <span>{Math.round(telemetry.boost)}%</span></p></div>
      </div>
    </div>
    <div className="sleigh-touch" inert={paused || !ready}><div>{touch('KeyA', 'Steer left', '←')}{touch('KeyW', 'Accelerate', '↑')}{touch('KeyD', 'Steer right', '→')}{touch('KeyS', 'Brake or reverse', '↓')}</div><div>{touch('ShiftLeft', 'Boost', 'BOOST')}{touch('Space', 'Shoot candy', 'FIRE')}{touch('KeyC', 'Fire candy in all directions', 'NOVA')}</div></div>
    {!ready && <div className="sleigh-loading" role="status"><span>✦</span><h2>Warming up the reindeer…</h2><p>Building your midnight getaway.</p><button onClick={onExit}>Return to ElfOS</button></div>}
    {paused && <div className="sleigh-pause" role="dialog" aria-modal="true" aria-labelledby="sleigh-pause-title" onKeyDown={e => {
      if (e.key !== 'Tab') return
      const buttons = [...e.currentTarget.querySelectorAll('button')]
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
      e.preventDefault(); buttons[(index + (e.shiftKey ? buttons.length - 1 : 1)) % buttons.length]?.focus()
    }}><div><span className="sleigh-eyebrow">EVEN SANTA TAKES A BREAK</span><h2 id="sleigh-pause-title">On ice.</h2><p>The city can wait. Your candy is safe.</p><button autoFocus className="sleigh-primary" onClick={() => { pause(false); root.current?.focus() }}>Back to the sleigh →</button><button onClick={() => { reset(); pause(false); root.current?.focus() }}>Reset sleigh position</button><button onClick={onExit}>Return to ElfOS</button></div></div>}
  </div>
}
