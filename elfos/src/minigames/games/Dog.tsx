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
    <mesh position={[0, 20, 0]}><boxGeometry args={[56, 28, 24]} /><meshStandardMaterial color="#b98058" /></mesh>
    <mesh position={[29, 36, 0]}><boxGeometry args={[26, 26, 26]} /><meshStandardMaterial color="#ddb180" /></mesh>
    <mesh position={[45, 30, 0]}><boxGeometry args={[18, 12, 18]} /><meshStandardMaterial color="#d6a374" /></mesh>
    <mesh position={[55, 31, 0]}><boxGeometry args={[5, 8, 12]} /><meshStandardMaterial color="#222d35" /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[25, 44, side * 14]} rotation={[0, 0, -0.3]}><boxGeometry args={[12, 21, 6]} /><meshStandardMaterial color="#80523e" /></mesh>
      <mesh position={[38, 40, side * 14]}><sphereGeometry args={[2.5, 6, 4]} /><meshStandardMaterial color="#121c25" /></mesh>
      {[-18, 18].map((leg, i) => <mesh key={leg} position={[leg, 3, side * 9]} rotation={[0, 0, stride * (i ? side : -side)]}><boxGeometry args={[8, 23, 8]} /><meshStandardMaterial color="#b98058" /></mesh>)}
    </group>)}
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
    <Scene active={active} annotations={<><SceneLabel x={410} y={126}>Play circle</SceneLabel><SceneLabel x={90} y={324}>Your hand</SceneLabel></>} onReady={() => setReady(true)} aria-label="3D snowy fetch garden. Pull the purple ball back from your hand and release. Enter throws."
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
      <Block x={300} y={230} z={-35} size={[600, 280, 30]} color="#d5e7e9" />
      {[80, 240, 400].map(x => <HolidayModel key={x} name="cabin-fence" position={scenePosition(x, 100, -15)} scale={70} rotation={[-0.4, 0, 0]} />)}
      <HolidayModel name="tree-snow-a" position={scenePosition(40, 125, -10)} scale={55} rotation={[-0.4, 0, 0]} />
      <HolidayModel name="tree-snow-a" position={scenePosition(560, 125, -30)} scale={50} rotation={[-0.4, 0, 0]} />
      <HolidayModel name="lantern" position={scenePosition(140, 100, 0)} scale={45} />
      <Ring x={dogTarget.x} y={dogTarget.y} radius={dogTarget.radius} color="#c6942e" z={-10} />
      <mesh position={scenePosition(dogTarget.x, dogTarget.y, -12)}><circleGeometry args={[dogTarget.radius, 40]} /><meshStandardMaterial color="#ffc857" transparent opacity={0.15} depthWrite={false} /></mesh>
      {!ball && <>
        {Array.from({ length: 20 }, (_, i) => {
          const t = flightTime * i / 19
          return <mesh key={i} position={scenePosition(90 + trajectory.vx * t, 275 + trajectory.vy * t - (trajectory.vz * t - 90 * t * t), 24)}><sphereGeometry args={[3, 6, 4]} /><meshStandardMaterial color={assistReady ? '#287f79' : '#367395'} /></mesh>
        })}
        <Ring x={preview.x} y={preview.y} radius={13} color={assistReady ? '#287f79' : '#367395'} z={5} />
      </>}
      <Ring x={90} y={275} radius={30} color="#8b6cff" z={0} />
      <Block x={70} y={300} z={18} size={[24, 24, 24]} color="#3fe0c5" rotation={[0.2, 0.2, 0]} />
      <LowPolyDog x={dog.x} y={dog.y} returning={returning || phase === 'ready' && fetches > 0} stride={reducedMotion || !['chasing', 'returning'].includes(phase) ? 0 : Math.sin((dog.x + dog.y) / 10) * 0.4} />
      <mesh position={scenePosition(displayedBall.x, displayedBall.y, 70)}><icosahedronGeometry args={[18, 1]} /><meshStandardMaterial color="#8b6cff" roughness={0.5} /></mesh>
    </Scene>
    <details className="mg-accessible-controls"><summary>Keyboard throw controls</summary><div className="mg-controls"><Slider label="Throw direction" min={-45} max={45} value={angle} onChange={setAngle} showValue={false} /><Slider label="Throw strength" min={10} max={100} value={power} onChange={setPower} showValue={false} /><button disabled={!!ball || !ready} onClick={launch}>Throw ball</button></div></details>
    <p role="status">{status} Fetches: {fetches}/2 · Misses: {misses}/3</p>
  </div>
}
