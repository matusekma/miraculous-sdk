import { useEffect, useState } from 'react'
import { Line } from '@react-three/drei'
import type { GameProps } from '../contracts'
import { clamp, fireCenters, stepFire } from '../model'
import { point, scenePosition, useClock } from '../input'
import { Slider } from './Controls'
import { Block, HolidayModel, Ring, Scene, StoveModel } from './Scene'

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
    <Scene active={active} onReady={() => setReady(true)} aria-label="Fireplace aiming area. Arrows aim; Space toggles water."
      onKeyDown={e => {
        const delta = e.shiftKey ? 2 : 10
        if (e.key === ' ') { e.preventDefault(); setWater(w => !w) }
        if (e.key.startsWith('Arrow')) { e.preventDefault(); setAim(p => ({ x: clamp(p.x + (e.key === 'ArrowRight' ? delta : e.key === 'ArrowLeft' ? -delta : 0), 0, 600), y: clamp(p.y + (e.key === 'ArrowDown' ? delta : e.key === 'ArrowUp' ? -delta : 0), 0, 360) })) }
      }}
      onPointerDown={e => { if (!active) return; e.currentTarget.setPointerCapture(e.pointerId); setAim(point(e)); setWater(true) }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setAim(point(e)) }}
      onPointerUp={e => { setWater(false); e.currentTarget.releasePointerCapture(e.pointerId) }}
      onPointerCancel={() => setWater(false)} onLostPointerCapture={() => setWater(false)}>
      {[40, 300, 560].map(x => <HolidayModel key={x} name="cabin-wall" position={scenePosition(x, 340, -170)} scale={[260, 360, 100]} />)}
      <HolidayModel name="floor-wood" position={scenePosition(300, 365, -40)} scale={[620, 100, 250]} rotation={[.85, 0, 0]} />
      <HolidayModel name="floor-stone" position={scenePosition(300, 330, 5)} scale={[490, 80, 160]} rotation={[.8, 0, 0]} />
      <StoveModel name="kitchenStove" position={scenePosition(85, 320, -10)} scale={[1000, 600, 280]} />
      <StoveModel name="hoodLarge" position={scenePosition(85, 66, -50)} scale={[1000, 260, 280]} />
      <Block x={300} y={197} z={5} size={[367, 154, 8]} color="#111e23" />
      {fireCenters.map((p, i) => <group key={i}>
        {[-1, 1].map(side => <mesh key={side} position={scenePosition(p.x, p.y + 30 + side * 5, 52)} rotation={[0, 0, Math.PI / 2 + side * .16]}>
          <cylinderGeometry args={[11, 13, 102, 7]} /><meshStandardMaterial color={fire.heat[i] ? '#50372b' : '#26363b'} roughness={1} />
        </mesh>)}
        <mesh position={scenePosition(p.x, p.y + 16, 70)} scale={[35, 12, 12]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={fire.heat[i] ? '#e77737' : '#56717b'} emissive="#ff5425" emissiveIntensity={fire.heat[i] / 55} /></mesh>
        {fire.heat[i] > 0 && <group position={scenePosition(p.x, p.y, 65)} scale={fire.heat[i] / 100}>
          {[-1, 0, 1].map((side, index) => <group key={side} position={[side * 22, 13, side * 4]} rotation={[0, 0, side * -.2]}>
            <mesh position={[0, 15 + index * 4, 0]} scale={[17, 43 - index * 5, 11]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#f37526" emissive="#ff6825" emissiveIntensity={.4} /></mesh>
            <mesh position={[2, 3, 13]} scale={[10, 23, 7]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#ffca62" emissive="#ffc35f" emissiveIntensity={.5} /></mesh>
          </group>)}
        </group>}
        {[0, 1, 2].map(n => <mesh key={n} position={scenePosition(p.x + (n - 1) * 14, p.y - 65 - n * 23, 35)} scale={[18 + n * 8, 10 + n * 4, 8]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#8ca1a7" transparent opacity={fire.heat[i] / 100 * (.18 - n * .04)} depthWrite={false} /></mesh>)}
        <pointLight position={scenePosition(p.x, p.y - 15, 125)} color="#ff933f" intensity={fire.heat[i] * 110} distance={240} />
        {fire.heat[i] === 0 && <Ring x={p.x} y={p.y + 16} radius={13} color="#81c9c5" z={85} />}
      </group>)}
      {water && active && fire.water > 0 && <>
        {Array.from({ length: 7 }, (_, i) => <Line key={i} points={[scenePosition(aim.x, 338, 120), scenePosition(aim.x + (i - 3) * 3, (338 + aim.y) / 2, 120), scenePosition(aim.x + (i - 3) * 6, aim.y + Math.abs(i - 3) * 3, 100)]} color="#a6e9f4" lineWidth={1.5} transparent opacity={.55} />)}
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={scenePosition(aim.x + Math.cos(i * 2.4) * 24, aim.y + Math.sin(i * 2.4) * 18, 115)} scale={[3, 6, 3]}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#c6f3fa" transparent opacity={.7} /></mesh>)}
        <mesh position={scenePosition(aim.x, aim.y - 12, 100)} scale={[34, 20, 12]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#d3eced" transparent opacity={.28} depthWrite={false} /></mesh>
      </>}
      <Ring x={aim.x} y={aim.y} radius={18} color="#f4f7ff" z={130} />
      <Block x={aim.x} y={340} z={100} size={[30, 22, 30]} color="#c79852" rotation={[0.2, 0.2, 0]} />
    </Scene>
    <div className="mg-controls"><Slider label="Aim across" min={0} max={600} value={aim.x} onChange={x => setAim(p => ({ ...p, x }))} /><Slider label="Aim height" min={0} max={360} value={aim.y} onChange={y => setAim(p => ({ ...p, y }))} /><button aria-pressed={water} onClick={() => setWater(w => !w)}>{water ? 'Stop water' : 'Start water'}</button></div>
    <p role="status">Water: {Math.ceil(fire.water)}% · {fire.heat.map((h, i) => `Ember ${i + 1}: ${h === 0 ? 'cool' : Math.ceil(h) + '% heat'}`).join(' · ')}</p>
  </div>
}
