import { useEffect, useMemo, useRef, useState } from 'react'
import { Shape } from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import type { GameProps } from '../contracts'
import { createDoorCleaning, doorGrimeZones, doorIsClean, scrubDoor } from '../model'
import { CabinEntry, Ring, Scene } from './Scene'

function ScrubSurface({ onScrub, onBrush }: { onScrub: (point: { x: number; y: number }) => void; onBrush: (point: { x: number; y: number }) => void }) {
  const dragging = useRef(false)
  const scrub = (event: ThreeEvent<PointerEvent>) => {
    const point = { x: event.point.x, y: event.point.y }
    onBrush(point)
    onScrub(point)
  }
  const capture = (event: ThreeEvent<PointerEvent>, method: 'setPointerCapture' | 'releasePointerCapture') => {
    const target = event.nativeEvent.target
    if (target instanceof HTMLElement) target[method](event.pointerId)
  }
  return <mesh position={[0, -8, 100]} onPointerDown={event => {
    dragging.current = true
    capture(event, 'setPointerCapture')
    scrub(event)
  }} onPointerMove={event => {
    if (dragging.current) scrub(event)
  }} onPointerUp={event => {
    dragging.current = false
    capture(event, 'releasePointerCapture')
  }} onPointerCancel={() => { dragging.current = false }}>
    <planeGeometry args={[310, 328]} />
    <meshBasicMaterial transparent opacity={.001} depthWrite={false} />
  </mesh>
}

function GrimePatch({ radius, color, snow }: { radius: number; color: string; snow: boolean }) {
  const shape = useMemo(() => {
    const outline = new Shape()
    for (let i = 0; i <= 16; i++) {
      const angle = (i % 16) * Math.PI / 8
      const size = radius * (.67 + Math.sin(i % 16 * 7.3) * .13)
      const x = Math.cos(angle) * size, y = Math.sin(angle) * size * .8
      if (i === 0) outline.moveTo(x, y)
      else outline.lineTo(x, y)
    }
    return outline
  }, [radius])
  return <>
    <mesh castShadow receiveShadow><extrudeGeometry args={[shape, {depth:snow ? 6 : 1, bevelEnabled:true, bevelSegments:1, steps:1, bevelSize:snow ? 4 : 1, bevelThickness:2}]} /><meshStandardMaterial color={color} roughness={1} /></mesh>
    {Array.from({length:11}, (_, i) => <mesh key={i} castShadow position={[Math.sin(i * 17.4) * radius * .63, Math.cos(i * 8.7) * radius * .5, 4]} scale={[radius * .14, radius * .11, snow ? 6 : 2]} rotation={[0, 0, i * .73]}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={snow ? '#e9f6f6' : color} roughness={1} /></mesh>)}
  </>
}

export default function DoorCleaning({ active, complete }: GameProps) {
  const [cleaning, setCleaning] = useState(createDoorCleaning)
  const [brush, setBrush] = useState({ x: -132, y: -118 })
  const cleanedCount = cleaning.cleaned.length
  const nextZone = doorGrimeZones.find(zone => !cleaning.cleaned.includes(zone.id))
  const scrub = (point: { x: number; y: number }) => { if (active) setCleaning(state => scrubDoor(state, point)) }
  const cleanNext = () => { if (nextZone) { setBrush({ x: nextZone.x, y: nextZone.y }); scrub(nextZone) } }
  useEffect(() => {
    if (doorIsClean(cleaning)) complete('succeeded', 'Every patch is clean. The cabin door is ready for its delivery.')
  }, [cleaning, complete])
  return <div className="mg-game">
    <p><strong>Drag the sponge over each visible grime patch on the cabin door. Each patch vanishes when the sponge reaches it.</strong></p>
    <Scene active={active} aria-label="A snowy cabin door with packed snow, chimney soot, and muddy salt patches. Drag the sponge across every visible patch or use the labelled cleaning controls.">
      <CabinEntry />
      {doorGrimeZones.map(zone => !cleaning.cleaned.includes(zone.id) && <group key={zone.id} position={[zone.x, zone.y, 84]}>
        <GrimePatch radius={zone.radius} color={zone.id === 'snow' ? '#c8e2e8' : zone.id === 'soot' ? '#344249' : '#72533e'} snow={zone.id === 'snow'} />
      </group>)}
      <ScrubSurface onScrub={scrub} onBrush={setBrush} />
      <group position={[brush.x, brush.y, 112]} rotation={[0, 0, -.25]}>
        <mesh><boxGeometry args={[42, 24, 12]} /><meshStandardMaterial color="#f6d76d" roughness={.8} /></mesh>
        <mesh position={[0, -17, 0]}><boxGeometry args={[48, 10, 10]} /><meshStandardMaterial color="#d9a74f" roughness={.7} /></mesh>
      </group>
      {cleaning.cleaned.map(id => {
        const zone = doorGrimeZones.find(patch => patch.id === id)!
        return <group key={id} position={[zone.x, zone.y, 83]}>
          {[0, 1, 2].map(i => <mesh key={i} position={[-12 + i * 14, -15 + i * 9, 0]} scale={[2, 10, 2]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#b8e3e5" transparent opacity={.55} /></mesh>)}
        </group>
      })}
      {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[brush.x - 24 + i * 11, brush.y + 19 + i % 2 * 5, 115]}><sphereGeometry args={[3 + i % 2, 8, 6]} /><meshStandardMaterial color="#d4f4ee" transparent opacity={.7} /></mesh>)}
      {doorIsClean(cleaning) && <Ring x={300} y={182} radius={140} color="#3fe0c5" z={118} />}
    </Scene>
    <div className="mg-controls"><button disabled={!nextZone} onClick={cleanNext}>{nextZone ? `Clean ${nextZone.label}` : 'Door cleaned'}</button></div>
    <p role="status">{doorIsClean(cleaning) ? 'Door cleaned. The delivery can continue.' : `${cleanedCount}/${doorGrimeZones.length} patches cleaned. ${nextZone ? `Next: ${nextZone.label}.` : ''}`}</p>
  </div>
}
