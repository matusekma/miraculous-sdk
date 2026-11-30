import { useEffect, useRef, useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import type { GameProps } from '../contracts'
import { createDoorCleaning, doorGrimeZones, doorIsClean, scrubDoor } from '../model'
import { scenePosition } from '../input'
import { Block, HolidayModel, Ring, Scene, SceneLabel } from './Scene'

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

export default function DoorCleaning({ active, complete }: GameProps) {
  const [cleaning, setCleaning] = useState(createDoorCleaning)
  const [brush, setBrush] = useState({ x: -132, y: -118 })
  const cleanedCount = cleaning.cleaned.length
  const nextZone = doorGrimeZones.find(zone => !cleaning.cleaned.includes(zone.id))
  const scrub = (point: { x: number; y: number }) => { if (active) setCleaning(state => scrubDoor(state, point)) }
  const cleanNext = () => { if (nextZone) scrub({ x: nextZone.x, y: nextZone.y }) }
  useEffect(() => {
    if (doorIsClean(cleaning)) complete('succeeded', 'Every patch is clean. The cabin door is ready for its delivery.')
  }, [cleaning, complete])
  return <div className="mg-game">
    <p><strong>Drag the sponge over each visible grime patch on the cabin door. Each patch vanishes when the sponge reaches it.</strong></p>
    <Scene active={active} annotations={<><SceneLabel x={300} y={42}>Scrub every patch</SceneLabel>{doorGrimeZones.filter(zone => !cleaning.cleaned.includes(zone.id)).map(zone => <SceneLabel key={zone.id} x={zone.x + 300} y={180 - zone.y}>{zone.label}</SceneLabel>)}</>} aria-label="A snowy cabin door with packed snow, chimney soot, and muddy salt patches. Drag the sponge across every visible patch or use the labelled cleaning controls.">
      <HolidayModel name="cabin-wall" position={scenePosition(35, 345, -90)} scale={[265, 310, 90]} />
      <HolidayModel name="cabin-overhang-door-rotate" position={scenePosition(300, 45, -22)} scale={218} />
      <Block x={300} y={184} z={8} size={[322, 334, 24]} color="#62483b" />
      <HolidayModel name="cabin-door-rotate" position={scenePosition(300, 182, 34)} scale={218} />
      <HolidayModel name="lantern" position={scenePosition(111, 92, 48)} scale={42} />
      <HolidayModel name="snow-pile" position={scenePosition(490, 328, 12)} scale={100} />
      {doorGrimeZones.map(zone => !cleaning.cleaned.includes(zone.id) && <mesh key={zone.id} position={[zone.x, zone.y, 84]} scale={[zone.radius, zone.radius * .72, 1]}><circleGeometry args={[1, 28]} /><meshStandardMaterial color={zone.color} roughness={.92} emissive={zone.id === 'snow' ? '#7896aa' : '#000000'} emissiveIntensity={zone.id === 'snow' ? .15 : 0} /></mesh>)}
      <ScrubSurface onScrub={scrub} onBrush={setBrush} />
      <group position={[brush.x, brush.y, 112]} rotation={[0, 0, -.25]}>
        <mesh><boxGeometry args={[42, 24, 12]} /><meshStandardMaterial color="#f6d76d" roughness={.8} /></mesh>
        <mesh position={[0, -17, 0]}><boxGeometry args={[48, 10, 10]} /><meshStandardMaterial color="#d9a74f" roughness={.7} /></mesh>
      </group>
      {doorIsClean(cleaning) && <Ring x={300} y={182} radius={140} color="#3fe0c5" z={118} />}
    </Scene>
    <div className="mg-controls"><button disabled={!nextZone} onClick={cleanNext}>{nextZone ? `Clean ${nextZone.label}` : 'Door cleaned'}</button></div>
    <p role="status">{doorIsClean(cleaning) ? 'Door cleaned. The delivery can continue.' : `${cleanedCount}/${doorGrimeZones.length} patches cleaned. ${nextZone ? `Next: ${nextZone.label}.` : ''}`}</p>
  </div>
}
