import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../contracts'
import { clamp, pinTargets, tension } from '../model'
import { point, scenePosition } from '../input'
import { Slider } from './Controls'
import { Block, HolidayModel, Ring, Scene, SceneLabel } from './Scene'

export default function Lockpick({ session, active, complete }: GameProps) {
  const [lock, setLock] = useState({ pin: 0, picks: 3, strain: 0, open: false })
  const [depth, setDepth] = useState(25)
  const [angle, setAngle] = useState(0)
  const [force, setForce] = useState(0)
  const drag = useRef<'pick' | 'wrench' | null>(null)
  const applied = useRef(false)
  const dragOffset = useRef({ x: 0, y: 0 })
  const targets = pinTargets(session.seed)
  const target = targets[lock.pin]
  const depthAligned = !!target && Math.abs(depth - target.depth) <= 5
  const angleAligned = !!target && Math.abs(angle - target.angle) <= 5
  const aligned = depthAligned && angleAligned
  const apply = (value: number) => {
    setForce(value)
    if (value < 20) applied.current = false
    if (value >= 55 && !applied.current && active) { applied.current = true; setLock(s => tension(s, session.seed, depth, angle, value)) }
  }
  useEffect(() => { if (active) return () => { drag.current = null; applied.current = false; setForce(0) } }, [active])
  useEffect(() => {
    if (lock.open) complete('succeeded', 'The pins clicked into place and the door opened.')
    else if (!lock.picks) complete('failed', 'All three picks broke. Release tension before adjusting the pick.')
  }, [lock, complete])
  return <div className="mg-game">
    <p><strong>1. Align the teal pick with the glowing notch. 2. Pull the gold tension wrench down to set the pin.</strong></p>
    <Scene active={active} annotations={<><SceneLabel x={22.5 + depth * 3.5} y={250 - angle * 2}>Pick</SceneLabel><SceneLabel x={538} y={316}>Tension</SceneLabel></>} aria-label="A locked front door. Drag the teal pick to align a pin notch, then pull the gold tension wrench."
      onPointerDown={e => {
        if (!active) return
        const p = point(e)
        const tool = Math.abs(p.x - (22.5 + depth * 3.5)) <= 32 && Math.abs(p.y - (250 - angle * 2)) <= 28 ? 'pick' : p.x >= 490 && p.x <= 580 && p.y >= 285 && p.y <= 345 ? 'wrench' : null
        if (!tool) return
        if (tool === 'pick') dragOffset.current = { x: p.x - (22.5 + depth * 3.5), y: p.y - (250 - angle * 2) }
        drag.current = tool; e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e => {
        if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const p = point(e)
        if (drag.current === 'pick') { setDepth(clamp((p.x - 22.5 - dragOffset.current.x) / 3.5, 0, 100)); setAngle(clamp((250 - p.y + dragOffset.current.y) / 2, -40, 40)) }
        else apply(clamp((p.y - 240) * 1.3, 0, 100))
      }} onPointerUp={e => { drag.current = null; apply(0); e.currentTarget.releasePointerCapture(e.pointerId) }}
      onPointerCancel={() => { drag.current = null; apply(0) }} onLostPointerCapture={() => { drag.current = null; apply(0) }}>
      <HolidayModel name="cabin-wall" position={scenePosition(25, 345, -75)} scale={[275, 330, 100]} />
      <Block x={300} y={180} z={-10} size={[450, 340, 35]} color="#805c45" />
      {[105, 200, 300, 400, 495].map(x => <Block key={x} x={x} y={180} z={12} size={[6, 335, 5]} color="#573f32" />)}
      <HolidayModel name="wreath-decorated" position={scenePosition(130, 100, 30)} scale={90} />
      <mesh position={scenePosition(350, 185, 25)} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[114, 114, 30, 32]} /><meshStandardMaterial color="#cfb77d" metalness={0.65} roughness={0.4} /></mesh>
      <mesh position={scenePosition(350, 185, 43)} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[98, 98, 12, 32]} /><meshStandardMaterial color="#253643" metalness={0.35} roughness={0.5} /></mesh>
      <Ring x={350} y={185} radius={84} color="#788599" z={55} />
      <mesh position={scenePosition(350, 177, 65)}><circleGeometry args={[14, 16]} /><meshStandardMaterial color="#090f19" /></mesh>
      <Block x={350} y={199} z={64} size={[14, 30, 4]} color="#090f19" />
      {targets.map((pin, i) => {
        const x = 190 + pin.depth * 2.1
        const notchY = 150 - pin.angle * .65
        const pinY = i < lock.pin ? notchY : i === lock.pin ? 188 - angle * .65 : 188
        const set = i < lock.pin
        const current = i === lock.pin
        const color = set || current && aligned ? '#3fe0c5' : '#d8dfef'
        return <group key={i}>
          <Block x={x} y={(92 + notchY) / 2} z={75} size={[23, notchY - 92, 16]} color="#788599" />
          <Block x={x} y={notchY} z={85} size={[32, 6, 20]} color={set || current && aligned ? '#3fe0c5' : '#ffc857'} />
          <Block x={x} y={(246 + pinY) / 2} z={78} size={[15, 246 - pinY, 18]} color={color} />
          <mesh position={scenePosition(x, 76, 80)}><sphereGeometry args={[8, 8, 6]} /><meshStandardMaterial color={set ? '#3fe0c5' : current ? '#ffc857' : '#788599'} /></mesh>
        </group>
      })}
      <group position={scenePosition(465, 245, 110)} rotation={[0, 0, -force / 7 * Math.PI / 180]}>
        <mesh position={[0, -38, 0]}><boxGeometry args={[12, 76, 14]} /><meshStandardMaterial color="#ffc857" metalness={0.5} /></mesh>
        <mesh position={[35, -71, 0]}><boxGeometry args={[70, 12, 14]} /><meshStandardMaterial color="#ffc857" metalness={0.5} /></mesh>
        <mesh position={[73, -71, 0]}><boxGeometry args={[75, 44, 20]} /><meshStandardMaterial color="#b38b42" /></mesh>
      </group>
      <group position={scenePosition(110 + depth * 3.5, 250 - angle * 2, 140)}>
        <group rotation={[0, 0, angle * Math.PI / 180]}>
          <mesh position={[-45, 0, 0]}><boxGeometry args={[90, 7, 8]} /><meshStandardMaterial color="#bcece7" metalness={0.6} roughness={0.3} /></mesh>
          <mesh position={[6, 6, 0]} rotation={[0, 0, -0.7]}><boxGeometry args={[7, 20, 8]} /><meshStandardMaterial color="#bcece7" metalness={0.6} /></mesh>
        </group>
        <mesh position={[-87.5, 0, 0]}><boxGeometry args={[55, 44, 22]} /><meshStandardMaterial color="#287f79" /></mesh>
      </group>
    </Scene>
    <details className="mg-accessible-controls"><summary>Keyboard controls</summary><div className="mg-controls"><Slider label="Pick placement" min={0} max={100} value={depth} onChange={setDepth} showValue={false} /><Slider label="Pick tilt" min={-40} max={40} value={angle} onChange={setAngle} showValue={false} /><Slider label="Tension wrench" min={0} max={100} value={force} onChange={apply} showValue={false} /></div></details>
    <p role="status">{lock.pin < 3 ? `Pin ${lock.pin + 1} ${aligned ? 'is aligned. Hold the gold wrench to set it.' : depthAligned ? 'has the right placement. Adjust its tilt.' : angleAligned ? 'has the right tilt. Adjust its placement.' : 'needs alignment. Move the teal pick until the notch glows.'}` : 'Door open.'} {lock.picks} picks left{lock.strain ? ' · Tension is straining' : ''}.</p>
  </div>
}
