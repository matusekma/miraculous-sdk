import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../contracts'
import { clamp, createDog, dogStart, dogTarget, landing, launchDog, playerPosition, stepDog, throwBall } from '../model'
import { point, scenePosition, useClock } from '../input'
import { Slider } from './Controls'
import { Block, HolidayModel, Ring, Scene, SceneLabel } from './Scene'
import { ThemeCharacter } from '../../three/ThemeCharacter'

function LowPolyDog({ x, y, returning, stride }: { x: number; y: number; returning: boolean; stride: number }) {
  return <group position={scenePosition(x, y, 26)} rotation={[-0.5, returning ? Math.PI : 0, 0]} scale={0.75}>
    <ThemeCharacter kind="dog">
    <mesh castShadow position={[0, 20, 0]} scale={[33, 19, 17]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#b98058" /></mesh>
    <mesh castShadow position={[29, 36, 0]} scale={[18, 17, 15]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#ddb180" /></mesh>
    <mesh position={[45, 30, 0]}><boxGeometry args={[18, 12, 18]} /><meshStandardMaterial color="#d6a374" /></mesh>
    <mesh position={[55, 31, 0]}><boxGeometry args={[5, 8, 12]} /><meshStandardMaterial color="#222d35" /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[25, 44, side * 14]} rotation={[0, 0, -0.3]}><boxGeometry args={[12, 21, 6]} /><meshStandardMaterial color="#80523e" /></mesh>
      <mesh position={[38, 40, side * 14]}><sphereGeometry args={[2.5, 6, 4]} /><meshStandardMaterial color="#121c25" /></mesh>
      {[-18, 18].map((leg, i) => <mesh key={leg} position={[leg, 3, side * 9]} rotation={[0, 0, stride * (i ? side : -side)]}><boxGeometry args={[8, 23, 8]} /><meshStandardMaterial color="#b98058" /></mesh>)}
    </group>)}
    <mesh position={[14, 19, 13]} scale={[17, 12, 2]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#ecd2ad" /></mesh>
    <mesh position={[23, 24, 0]}><boxGeometry args={[7, 28, 26]} /><meshStandardMaterial color="#3fe0c5" /></mesh>
    <mesh position={[-35, 30, 0]} rotation={[0, 0, -0.7]}><boxGeometry args={[8, 28, 8]} /><meshStandardMaterial color="#b98058" /></mesh>
    </ThemeCharacter>
  </group>
}

export default function Dog({ active, complete, reducedMotion }: GameProps) {
  const [angle, setAngle] = useState(-7)
  const [power, setPower] = useState(87)
  const [play, setPlay] = useState(createDog)
  const [ready, setReady] = useState(false)
  const { ball, fetches, misses, phase } = play
  const [pull, setPull] = useState<{ x: number; y: number } | null>(null)
  const dragging = useRef(false)
  const preview = landing(angle, power)
  const assistReady = Math.hypot(preview.x - dogTarget.x, preview.y - dogTarget.y) <= dogTarget.radius
  const launch = () => { if (active && ready && !ball) { setPlay(p => launchDog(p, angle, power)); setPull(null) } }
  useEffect(() => { if (active) return () => { dragging.current = false; setPull(null) } }, [active])
  useClock(active && ready, () => setPlay(stepDog), message => complete('errored', message))
  useEffect(() => {
    if (fetches >= 2) complete('succeeded', 'Two happy fetches. The dog returned both balls to your hand.')
    else if (misses >= 3) complete('failed', 'Three throws missed the play area. Try the landing preview.')
  }, [fetches, misses, complete])
  const returning = phase === 'returning'
  const dog = reducedMotion ? returning || phase === 'ready' && fetches ? playerPosition : phase === 'pickup' ? ball! : phase === 'chasing' ? ball! : dogStart : play.dog
  const displayedBall = pull ?? (ball?.caught ? { x: dog.x + (returning ? -40 : 40), y: dog.y - 22 } : ball ? reducedMotion && phase === 'flying' ? preview : { x: ball.x, y: ball.y - ball.z } : playerPosition)
  const trajectory = throwBall(angle, power)
  const flightTime = 2 * trajectory.vz / 180
  const status = phase === 'flying' ? 'Ball in flight. The dog is waiting outside the circle.' : phase === 'chasing' ? 'Ball landed! The dog runs to it.' : phase === 'pickup' ? 'The dog picked up the ball.' : returning ? 'The dog runs back with the ball. The fetch counts at your hand.' : fetches ? 'Ball returned! Ready for another throw.' : assistReady ? 'Aim assist is ready. The dog waits outside the gold play circle.' : 'Pull the ball toward the gold play circle.'
  return <div className="mg-game">
    <p><strong>Pull the ball back from your hand, then release. Land in the gold circle; the dog fetches it and brings it back.</strong></p>
    <Scene outdoors active={active} annotations={<><SceneLabel x={410} y={126}>Play circle</SceneLabel><SceneLabel x={90} y={324}>Your hand</SceneLabel></>} onReady={() => setReady(true)} aria-label="3D snowy fetch garden. Pull the purple ball back from your hand and release. Enter throws."
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); launch() } }}
      onPointerDown={e => {
        const p = point(e)
        if (!active || !ready || ball || Math.hypot(p.x - playerPosition.x, p.y - playerPosition.y) > 28) return
        dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); setPull(p)
      }} onPointerMove={e => {
        if (!dragging.current) return
        const p = point(e); setPull(p)
        setAngle(clamp(Math.atan2(275 - p.y, 90 - p.x) * 180 / Math.PI, -45, 45)); setPower(clamp(Math.hypot(90 - p.x, 275 - p.y) * 1.5, 10, 100))
      }} onPointerUp={e => { if (dragging.current) { dragging.current = false; launch(); e.currentTarget.releasePointerCapture(e.pointerId) } }}
      onPointerCancel={() => { dragging.current = false; setPull(null) }} onLostPointerCapture={() => { dragging.current = false; setPull(null) }}>
      <Block x={300} y={215} z={-55} size={[610, 300, 36]} color="#8ba9b1" />
      <Block x={300} y={215} z={-32} size={[610, 300, 18]} color="#bedee8" />
      {[100, 205, 310, 415, 520, 625].map(x => <HolidayModel key={x} name="cabin-fence" position={scenePosition(x, 110, -78)} scale={95} rotation={[-.35, 0, 0]} />)}
      {[{ x: 30, y: 147, scale: 94 }, { x: 160, y: 90, scale: 62 }, { x: 465, y: 98, scale: 68 }, { x: 585, y: 180, scale: 112 }].map(({ x, y, scale }, i) => <HolidayModel key={x} name={i % 2 ? 'tree-snow-b' : 'tree-snow-a'} position={scenePosition(x, y, -80)} scale={scale} rotation={[-.35, 0, 0]} />)}
      <HolidayModel name="bench" position={scenePosition(265, 122, -20)} scale={60} rotation={[-.4, 0, 0]} />
      <HolidayModel name="lantern" position={scenePosition(140, 115, 0)} scale={25} />
      <pointLight position={scenePosition(140, 85, 60)} intensity={6500} distance={170} color="#ffcf88" />
      {[[32, 338, 90], [553, 340, 95], [210, 110, 60]].map(([x, y, size]) => <HolidayModel key={x} name="snow-pile" position={scenePosition(x, y, -10)} scale={[size, size * .3, size * .5]} rotation={[-.5, 0, 0]} />)}
      {Array.from({ length: 7 }, (_, i) => <group key={i} position={scenePosition(120 + i * 25, 305 - i * 16, -18)} rotation={[0, 0, -.4]}>
        {[-1, 1].map(side => <mesh key={side} position={[side * 7, side * 5, 0]} scale={[3, 6, 1]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#97b9c0" roughness={1} /></mesh>)}
      </group>)}
      <Ring x={dogTarget.x} y={dogTarget.y} radius={dogTarget.radius} color="#b48b42" z={-10} />
      <mesh position={scenePosition(dogTarget.x, dogTarget.y, -12)}><circleGeometry args={[dogTarget.radius - 3, 48]} /><meshStandardMaterial color="#fff3d4" transparent opacity={0.32} depthWrite={false} /></mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const angle = i * Math.PI / 6
        return <mesh key={i} position={scenePosition(dogTarget.x + Math.cos(angle) * 100, dogTarget.y + Math.sin(angle) * 100, -4)} scale={[4, 4, 3]}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#eac878" roughness={.7} /></mesh>
      })}
      {!ball && <>
        {Array.from({ length: 20 }, (_, i) => {
          const t = flightTime * i / 19
          return <mesh key={i} position={scenePosition(90 + trajectory.vx * t, 275 + trajectory.vy * t - (trajectory.vz * t - 90 * t * t), 24)}><sphereGeometry args={[3, 6, 4]} /><meshStandardMaterial color={assistReady ? '#287f79' : '#367395'} /></mesh>
        })}
        <Ring x={preview.x} y={preview.y} radius={13} color={assistReady ? '#287f79' : '#367395'} z={5} />
      </>}
      <Ring x={90} y={275} radius={30} color="#8b6cff" z={0} />
      <group position={scenePosition(80, 298, 24)} rotation={[0, 0, -.35]}>
        <mesh position={[-4, -24, 0]}><cylinderGeometry args={[12, 16, 42, 8]} /><meshStandardMaterial color="#366e76" roughness={.9} /></mesh>
        <mesh position={[0, 1, 0]} scale={[15, 21, 12]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#bd986a" roughness={.9} /></mesh>
        <mesh position={[14, -2, 0]} scale={[7, 11, 9]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#bd986a" roughness={.9} /></mesh>
      </group>
      <LowPolyDog x={dog.x} y={dog.y} returning={returning || phase === 'ready' && fetches > 0} stride={reducedMotion || !['chasing', 'returning'].includes(phase) ? 0 : Math.sin((dog.x + dog.y) / 10) * 0.4} />
      <mesh position={scenePosition(displayedBall.x, displayedBall.y, 70)}><icosahedronGeometry args={[18, 1]} /><meshStandardMaterial color="#8b6cff" roughness={0.5} /></mesh>
    </Scene>
    <details className="mg-accessible-controls"><summary>Keyboard throw controls</summary><div className="mg-controls"><Slider label="Throw direction" min={-45} max={45} value={angle} onChange={setAngle} showValue={false} /><Slider label="Throw strength" min={10} max={100} value={power} onChange={setPower} showValue={false} /><button disabled={!!ball || !ready} onClick={launch}>Throw ball</button></div></details>
    <p role="status">{status} Fetches: {fetches}/2 · Misses: {misses}/3</p>
  </div>
}
