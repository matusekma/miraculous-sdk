import { memo, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { City } from './City'
import { Car, Sleigh } from './Sleigh'
import { MAX_CANDIES, createGame, isBlocked, random, stepGame, type Game, type Input } from './model'

export type Runtime = { game: Game; input: Input; paused: boolean; pointer: { x: number; y: number } | null; aimOffset: number; cameraReset: boolean }

function Snow({ runtime }: { runtime: RefObject<Runtime> }) {
  const points = useRef<THREE.Points>(null)
  const positions = useMemo(() => Float32Array.from({ length: 600 * 3 }, (_, i) => random(i + 12) * (i % 3 === 1 ? 35 : 110) - (i % 3 === 1 ? 0 : 55)), [])
  useFrame((_, dt) => {
    if (runtime.current.paused) return
    const array = points.current!.geometry.attributes.position
    const positions = array.array as Float32Array
    for (let i = 0; i < 600; i++) {
      positions[i * 3 + 1] -= Math.min(dt, 0.05) * (1.8 + (i % 5) * 0.4)
      if (positions[i * 3 + 1] < 0) positions[i * 3 + 1] = 35
    }
    points.current!.position.set(runtime.current.game.x, 0, runtime.current.game.z)
    array.needsUpdate = true
  })
  return <points ref={points} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <pointsMaterial color="#e4f9ff" size={0.09} transparent opacity={0.72} depthWrite={false} />
  </points>
}

const layout = createGame()
const candyProfile = [[0.38, -1.2], [0.15, -0.65], [0.55, -0.45], [0.6, 0], [0.55, 0.45], [0.15, 0.65], [0.38, 1.2]].map(([x, y]) => new THREE.Vector2(x, y))

export const Scene = memo(function Scene({ runtime: runtimeRef, onReady }: { runtime: RefObject<Runtime>; onReady: () => void }) {
  const sleigh = useRef<THREE.Group>(null)
  const cars = useRef<(THREE.Group | null)[]>([])
  const gifts = useRef<(THREE.Group | null)[]>([])
  const candies = useRef<THREE.InstancedMesh>(null)
  const sparks = useRef<THREE.InstancedMesh>(null)
  const marker = useRef<THREE.Mesh>(null)
  const engine = useRef<THREE.Mesh>(null)
  const scratch = useMemo(() => ({ transform: new THREE.Object3D(), color: new THREE.Color(), camera: new THREE.Vector3(), look: new THREE.Vector3(), ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.2), hit: new THREE.Vector3(), pointer: new THREE.Vector2() }), [])
  useEffect(onReady, [onReady])

  useFrame(({ camera }, delta) => {
    const runtime = runtimeRef.current
    const game = runtime.game
    if (!runtime.paused) {
      if (runtime.pointer) {
        scratch.pointer.set(runtime.pointer.x, runtime.pointer.y)
        scratch.ray.setFromCamera(scratch.pointer, camera)
        if (scratch.ray.ray.intersectPlane(scratch.plane, scratch.hit)) runtime.input.aim = Math.atan2(scratch.hit.x - game.x, scratch.hit.z - game.z)
      } else runtime.input.aim = game.heading + runtime.aimOffset
      stepGame(game, runtime.input, delta)
    }
    sleigh.current!.position.set(game.x, 0.1 + Math.sin(game.time * 8) * Math.min(0.07, Math.abs(game.speed) / 200), game.z)
    sleigh.current!.rotation.set(0, game.heading, -runtime.input.steer * game.speed * 0.002)
    const dx = Math.sin(game.heading), dz = Math.cos(game.heading)
    // Shorten the chase arm against buildings instead of putting the camera inside a wall.
    let distance = 12
    for (let d = 2; d < 12; d += 0.5) if (isBlocked(game.x - dx * d, game.z - dz * d, 0.4)) { distance = Math.max(2, d - 1); break }
    scratch.camera.set(game.x - dx * distance, 5.8 + distance * 0.12, game.z - dz * distance)
    const snap = runtime.cameraReset
    if (snap || isBlocked(camera.position.x, camera.position.z, 0.4)) { camera.position.copy(scratch.camera); runtime.cameraReset = false }
    else if (!runtime.paused) camera.position.lerp(scratch.camera, 1 - Math.exp(-6 * Math.min(delta, 0.1)))
    scratch.look.set(game.x + dx * 7, 1.6, game.z + dz * 7)
    camera.lookAt(scratch.look)
    const perspective = camera as THREE.PerspectiveCamera
    const fov = 58 + Math.max(0, game.speed - 25) * 0.45
    if (Math.abs(perspective.fov - fov) > 0.1) { perspective.fov = fov; perspective.updateProjectionMatrix() }
    game.traffic.forEach((car, i) => { const object = cars.current[i]; if (object) { object.position.set(car.x, 0, car.z); object.rotation.y = car.heading } })
    game.targets.forEach((gift, i) => {
      const object = gifts.current[i]
      if (object) { object.visible = gift.cooldown === 0; object.position.y = 1.1 + Math.sin(game.time * 2 + i) * 0.2; object.rotation.y = game.time * 0.6 }
    })
    const aim = runtime.input.aim ?? game.heading
    marker.current!.position.set(game.x + Math.sin(aim) * 11, 0.13, game.z + Math.cos(aim) * 11)
    engine.current!.visible = runtime.input.boost && game.speed > 10 && game.boost > 1
    engine.current!.scale.setScalar(0.7 + Math.sin(game.time * 48) * 0.2)
    const transform = scratch.transform
    const candyMesh = candies.current!
    candyMesh.count = game.candies.length
    game.candies.forEach((candy, i) => {
      transform.position.set(candy.x, 1.25, candy.z); transform.rotation.set(game.time * 12, game.time * 6, 0); transform.scale.setScalar(0.55); transform.updateMatrix()
      candyMesh.setMatrixAt(i, transform.matrix)
      candyMesh.setColorAt(i, scratch.color.set(i % 2 ? '#ff567d' : '#a6ffe6'))
    })
    candyMesh.instanceMatrix.needsUpdate = true
    if (candyMesh.instanceColor) candyMesh.instanceColor.needsUpdate = true
    const sparkMesh = sparks.current!
    sparkMesh.count = game.effects.length
    game.effects.forEach((effect, i) => {
      transform.position.set(effect.x, effect.y, effect.z); transform.scale.setScalar(effect.life * 0.32); transform.updateMatrix()
      sparkMesh.setMatrixAt(i, transform.matrix); sparkMesh.setColorAt(i, scratch.color.set(effect.color))
    })
    sparkMesh.instanceMatrix.needsUpdate = true
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true
  })

  return <>
    <color attach="background" args={['#7c94b5']} />
    <fog attach="fog" args={['#7c94b5', 85, 235]} />
    <hemisphereLight args={['#d9eaff', '#536b86', 2.4]} />
    <directionalLight position={[-45, 90, 55]} intensity={2.8} color="#ffe5ce" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-155} shadow-camera-right={155} shadow-camera-top={155} shadow-camera-bottom={-155} shadow-camera-far={300} shadow-bias={-0.001} />
    <City />
    <Snow runtime={runtimeRef} />
    <group ref={sleigh}>
      <Sleigh />
      <mesh ref={engine} position={[0, 0.7, -2.1]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.65, 3, 12]} /><meshBasicMaterial color="#68ffe7" transparent opacity={0.75} />
      </mesh>
    </group>
    {layout.traffic.map((car, i) => <group key={i} ref={node => { cars.current[i] = node }}><Car color={car.color} /></group>)}
    {layout.targets.map((gift, i) => <group key={i} position={[gift.x, 1, gift.z]} ref={node => { gifts.current[i] = node }}>
      <mesh castShadow><boxGeometry args={[1.4, 1.4, 1.4]} /><meshStandardMaterial color="#41d8b1" emissive="#1d9b83" emissiveIntensity={0.4} /></mesh>
      <mesh><boxGeometry args={[1.45, 1.45, 0.18]} /><meshBasicMaterial color="#fff0ad" /></mesh>
      <mesh><boxGeometry args={[0.18, 1.45, 1.45]} /><meshBasicMaterial color="#fff0ad" /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.7, 0]}><torusGeometry args={[0.45, 0.045, 6, 24]} /><meshBasicMaterial color="#9affdd" /></mesh>
    </group>)}
    <mesh ref={marker} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.65, 0.8, 32]} /><meshBasicMaterial color="#fff3bc" transparent opacity={0.8} /></mesh>
    <instancedMesh ref={candies} args={[undefined, undefined, MAX_CANDIES]} frustumCulled={false}>
      <latheGeometry args={[candyProfile, 10]} /><meshBasicMaterial toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={sparks} args={[undefined, undefined, 160]} frustumCulled={false}>
      <boxGeometry /><meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  </>
})
