import { useEffect, useState } from 'react'
import type { GameProps } from '../contracts'
import { advanceKeyTurn, createKeyTurn, keyHoldTicks, keyIsAligned, keySuccessWindow, setKeyAngle, unlockKey } from '../model'
import { point, scenePosition, useClock } from '../input'
import { Slider } from './Controls'
import { Block, HolidayModel, Ring, Scene, SceneLabel } from './Scene'

const lockCenter = { x: 360, y: 185 }
const keyHandle = (angle: number) => {
  const radians = angle * Math.PI / 180
  return { x: lockCenter.x - Math.cos(radians) * 142, y: lockCenter.y + Math.sin(radians) * 142 }
}

function TurnWindow() {
  return <>{Array.from({ length: 9 }, (_, index) => {
    const angle = keySuccessWindow.start + (keySuccessWindow.end - keySuccessWindow.start) * index / 8
    const p = keyHandle(angle)
    return <mesh key={angle} position={scenePosition(p.x, p.y, 74)}><sphereGeometry args={[7, 10, 8]} /><meshStandardMaterial color="#3fe0c5" emissive="#3fe0c5" emissiveIntensity={1.1} /></mesh>
  })}</>
}

export default function Lockpick({ active, complete, reducedMotion }: GameProps) {
  const [key, setKey] = useState(createKeyTurn)
  const [holding, setHolding] = useState(false)
  const aligned = keyIsAligned(key.angle)
  const handle = keyHandle(key.angle)
  const cylinderTurn = key.phase === 'cylinder' ? key.progress / 10 : key.phase === 'turning' ? 0 : 1
  const boltRetraction = key.phase === 'bolt' ? key.progress / 10 : ['door', 'open'].includes(key.phase) ? 1 : 0
  const doorOpening = key.phase === 'door' ? key.progress / 14 : key.phase === 'open' ? 1 : 0
  const advance = () => setKey(state => {
    if (reducedMotion && state.phase !== 'turning') {
      let next = state
      while (next.phase !== 'open') next = advanceKeyTurn(next, false)
      return next
    }
    return advanceKeyTurn(state, holding)
  })
  const unlock = () => setKey(unlockKey)
  useClock(active && (holding || key.phase !== 'turning'), advance, message => complete('errored', message))
  useEffect(() => {
    if (key.phase === 'open') complete('succeeded', 'The cylinder turned, the bolt retracted, and the front door opened.')
  }, [key.phase, complete])
  const status = key.phase === 'cylinder' ? 'The cylinder is turning.' : key.phase === 'bolt' ? 'The bolt is retracting.' : key.phase === 'door' ? 'The door is opening.' : key.phase === 'open' ? 'The door is open.' : aligned ? `Hold still in the glowing window (${Math.min(key.heldTicks, keyHoldTicks)}/${keyHoldTicks}).` : 'Drag the key head around the lock until it enters the glowing window.'
  return <div className="mg-game">
    <p><strong>Drag the large gold key around the lock, then hold it inside the glowing green turn window.</strong></p>
    <Scene active={active} annotations={<><SceneLabel x={lockCenter.x} y={72}>Turn window</SceneLabel><SceneLabel x={handle.x} y={handle.y - 38}>Key</SceneLabel></>} aria-label="A front door with a large gold key in its lock. Drag the key head around the lock, hold in the glowing turn window, or use the labelled key rotation control."
      onPointerDown={event => {
        if (!active || key.phase !== 'turning') return
        const p = point(event)
        if (Math.hypot(p.x - handle.x, p.y - handle.y) > 62) return
        setHolding(true)
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        if (!holding) return
        const p = point(event)
        const angle = Math.atan2(p.y - lockCenter.y, lockCenter.x - p.x) * 180 / Math.PI
        setKey(state => setKeyAngle(state, angle))
      }}
      onPointerUp={event => {
        setHolding(false)
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
      }}
      onPointerCancel={() => setHolding(false)}
      onLostPointerCapture={() => setHolding(false)}>
      <HolidayModel name="cabin-wall" position={scenePosition(38, 345, -80)} scale={[260, 310, 90]} />
      <HolidayModel name="wreath-decorated" position={scenePosition(108, 96, 30)} scale={90} />
      <Block x={300 + doorOpening * 85} y={185} z={5} size={[330 * (1 - doorOpening * .78), 332, 30]} color="#805c45" />
      {[150, 225, 300, 375, 450].map(x => <Block key={x} x={x + doorOpening * 85} y={185} z={28} size={[7, 326, 8]} color="#573f32" />)}
      <Block x={300 + doorOpening * 85} y={42} z={34} size={[325 * (1 - doorOpening * .78), 12, 12]} color="#e3eff2" />
      <TurnWindow />
      <group position={scenePosition(lockCenter.x, lockCenter.y, 62)} rotation={[0, 0, cylinderTurn * Math.PI / 2]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[72, 72, 30, 32]} /><meshStandardMaterial color="#cfb77d" metalness={.7} roughness={.35} /></mesh>
        <mesh position={[0, 0, 19]}><circleGeometry args={[58, 32]} /><meshStandardMaterial color="#253643" metalness={.4} roughness={.4} /></mesh>
        <mesh position={[0, 0, 23]}><circleGeometry args={[15, 16]} /><meshStandardMaterial color="#090f19" /></mesh>
        <mesh position={[0, -21, 23]}><boxGeometry args={[14, 25, 4]} /><meshStandardMaterial color="#090f19" /></mesh>
      </group>
      <Ring x={lockCenter.x} y={lockCenter.y} radius={83} color={aligned ? '#3fe0c5' : '#788599'} z={91} />
      <Block x={452 - boltRetraction * 62} y={185} z={74} size={[112, 22, 20]} color="#bec8d2" />
      <Block x={502 - boltRetraction * 62} y={185} z={74} size={[24, 46, 24]} color="#7a8794" />
      <group position={scenePosition(lockCenter.x, lockCenter.y, 116)} rotation={[0, 0, key.angle * Math.PI / 180]}>
        <mesh position={[-66, 0, 0]}><boxGeometry args={[130, 13, 12]} /><meshStandardMaterial color="#ffc857" metalness={.6} roughness={.28} /></mesh>
        <mesh position={[-136, 0, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[24, 8, 10, 20]} /><meshStandardMaterial color="#ffc857" metalness={.6} roughness={.28} /></mesh>
        <mesh position={[-30, 12, 0]}><boxGeometry args={[13, 22, 12]} /><meshStandardMaterial color="#e0aa38" /></mesh>
        <mesh position={[-49, 12, 0]}><boxGeometry args={[13, 22, 12]} /><meshStandardMaterial color="#e0aa38" /></mesh>
      </group>
      {key.phase === 'open' && <Ring x={300} y={185} radius={132} color="#3fe0c5" z={110} />}
    </Scene>
    <details className="mg-accessible-controls"><summary>Keyboard key controls</summary><div className="mg-controls"><Slider label="Key rotation" min={-45} max={145} value={key.angle} onChange={angle => setKey(state => setKeyAngle(state, angle))} /><button disabled={!aligned || key.phase !== 'turning'} onClick={unlock}>Unlock</button></div></details>
    <p role="status">{status}</p>
  </div>
}
