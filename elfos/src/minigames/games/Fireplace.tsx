import { useEffect, useState } from 'react'
import type { GameProps } from '../contracts'
import { clamp, fireCenters, stepFire } from '../model'
import { point, scenePosition, useClock } from '../input'
import { Slider } from './Controls'
import { Block, HolidayModel, Ring, Scene, SceneLabel } from './Scene'

export default function Fireplace({ active, complete }: GameProps) {
  const [fire, setFire] = useState({ heat: [100, 100, 100], water: 100 })
  const [aim, setAim] = useState({ x: 300, y: 230 })
  const [water, setWater] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => { if (active) return () => setWater(false) }, [active])
  useClock(active && ready, () => setFire(f => stepFire(f, aim.x, aim.y, water)), message => complete('errored', message))
  useEffect(() => {
    if (fire.heat.every(h => h === 0)) complete('succeeded', 'All three embers cooled. The hearth is safe.')
    else if (fire.water <= 0) complete('failed', 'The tank ran dry. Aim closer to each ember and retry.')
  }, [fire, complete])
  return <div className="mg-game">
    <p><strong>Aim at an ember and hold to spray. Release to save water.</strong></p>
    <Scene active={active} annotations={fireCenters.map((p, i) => <SceneLabel key={i} x={p.x} y={p.y + 65}>{fire.heat[i] === 0 ? 'Cool' : `Ember ${i + 1}`}</SceneLabel>)} onReady={() => setReady(true)} aria-label="Fireplace aiming area. Arrows aim; Space toggles water."
      onKeyDown={e => {
        const delta = e.shiftKey ? 2 : 10
        if (e.key === ' ') { e.preventDefault(); setWater(w => !w) }
        if (e.key.startsWith('Arrow')) { e.preventDefault(); setAim(p => ({ x: clamp(p.x + (e.key === 'ArrowRight' ? delta : e.key === 'ArrowLeft' ? -delta : 0), 0, 600), y: clamp(p.y + (e.key === 'ArrowDown' ? delta : e.key === 'ArrowUp' ? -delta : 0), 0, 360) })) }
      }}
      onPointerDown={e => { if (!active) return; e.currentTarget.setPointerCapture(e.pointerId); setAim(point(e)); setWater(true) }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setAim(point(e)) }}
      onPointerUp={e => { setWater(false); e.currentTarget.releasePointerCapture(e.pointerId) }}
      onPointerCancel={() => setWater(false)} onLostPointerCapture={() => setWater(false)}>
      <HolidayModel name="cabin-wall" position={scenePosition(40, 345, -85)} scale={[260, 310, 90]} />
      <HolidayModel name="cabin-wall" position={scenePosition(300, 345, -85)} scale={[260, 310, 90]} />
      <HolidayModel name="sock-red-cane" position={scenePosition(480, 135, 60)} scale={80} />
      <Block x={300} y={180} z={-25} size={[470, 270, 50]} color="#292b31" />
      {[110, 490].map(x => <Block key={x} x={x} y={180} z={5} size={[60, 270, 100]} color="#92999c" />)}
      <Block x={300} y={50} z={15} size={[470, 45, 120]} color="#b6bdbe" />
      <Block x={300} y={310} z={25} size={[500, 35, 140]} color="#c5cdcc" />
      <HolidayModel name="lantern" position={scenePosition(100, 27, 30)} scale={22} />
      {fireCenters.map((p, i) => <group key={i}>
        <Block x={p.x} y={p.y + 35} z={35} size={[95, 17, 25]} color="#795442" rotation={[0.2, 0.25, 0.2]} />
        <Block x={p.x} y={p.y + 35} z={50} size={[95, 17, 25]} color="#684332" rotation={[-0.2, -0.25, -0.2]} />
        {fire.heat[i] > 0 && <group position={scenePosition(p.x, p.y, 40)} scale={0.2 + fire.heat[i] / 125}>
          <mesh position={[0, 20, 0]} rotation={[0, 0, -0.15]}><coneGeometry args={[32, 100, 5]} /><meshStandardMaterial color="#ff8545" emissive="#ff632e" emissiveIntensity={0.7} /></mesh>
          <mesh position={[10, 4, 26]} rotation={[0, 0, 0.15]}><coneGeometry args={[19, 65, 5]} /><meshStandardMaterial color="#ffc857" emissive="#ffc857" emissiveIntensity={0.6} /></mesh>
        </group>}
        {fire.heat[i] === 0 && <Ring x={p.x} y={p.y + 20} radius={16} color="#3fe0c5" z={70} />}
      </group>)}
      {water && active && fire.water > 0 && <>
        <Block x={aim.x} y={(345 + aim.y) / 2} z={100} size={[6, Math.max(1, Math.abs(345 - aim.y)), 6]} color="#8ddfff" />
        <mesh position={scenePosition(aim.x, aim.y, 100)}><icosahedronGeometry args={[28, 0]} /><meshStandardMaterial color="#79d5ee" transparent opacity={0.35} /></mesh>
      </>}
      <Ring x={aim.x} y={aim.y} radius={18} color="#f4f7ff" z={130} />
      <Block x={aim.x} y={340} z={100} size={[30, 22, 30]} color="#3fe0c5" rotation={[0.2, 0.2, 0]} />
    </Scene>
    <div className="mg-controls"><Slider label="Aim across" min={0} max={600} value={aim.x} onChange={x => setAim(p => ({ ...p, x }))} /><Slider label="Aim height" min={0} max={360} value={aim.y} onChange={y => setAim(p => ({ ...p, y }))} /><button aria-pressed={water} onClick={() => setWater(w => !w)}>{water ? 'Stop water' : 'Start water'}</button></div>
    <p role="status">Water: {Math.ceil(fire.water)}% · {fire.heat.map((h, i) => `Ember ${i + 1}: ${h === 0 ? 'cool' : Math.ceil(h) + '% heat'}`).join(' · ')}</p>
  </div>
}
