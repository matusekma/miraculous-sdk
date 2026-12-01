import { useLayoutEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { buildings, random, STREETS } from './model'

type V3 = [number, number, number]
type Box = { p: V3; s: V3; c: string }

/** One draw call per material, including the thousands of city windows. */
function Boxes({ items, glow = false }: { items: Box[]; glow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current!, transform = new THREE.Object3D(), color = new THREE.Color()
    items.forEach((box, i) => {
      transform.position.set(...box.p); transform.scale.set(...box.s); transform.updateMatrix()
      mesh.setMatrixAt(i, transform.matrix); mesh.setColorAt(i, color.set(box.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={!glow} receiveShadow={!glow}>
    <boxGeometry />
    {glow ? <meshBasicMaterial toneMapped={false} /> : <meshStandardMaterial roughness={0.82} />}
  </instancedMesh>
}

export function HolidayModel({ name, ...props }: { name: string; position?: V3; rotation?: V3; scale?: number }) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/holiday/${name}.glb`)
  const clone = useMemo(() => {
    const object = scene.clone(true)
    object.traverse(child => { if (child instanceof THREE.Mesh) { child.castShadow = true; child.receiveShadow = true } })
    return object
  }, [scene])
  return <primitive object={clone} dispose={null} {...props} />
}

const solid: Box[] = [], luminous: Box[] = []
const add = (p: V3, s: V3, c: string) => solid.push({ p, s, c })
const light = (p: V3, s: V3, c: string) => luminous.push({ p, s, c })
// Snow beneath the road grid, broad sidewalks and snow-capped city blocks.
add([0, -0.35, 0], [310, 0.6, 310], '#d6e7ed')
for (const street of STREETS) {
  add([street, 0.005, 0], [13, 0.08, 292], '#26394b')
  add([0, 0.01, street], [292, 0.08, 13], '#26394b')
  for (let n = -138; n < 140; n += 8) {
    if (STREETS.some(s => Math.abs(n - s) < 9)) continue
    add([street, 0.065, n], [0.15, 0.015, 3.5], '#d1bc79')
    add([n, 0.07, street], [3.5, 0.015, 0.15], '#d1bc79')
  }
  for (const cross of STREETS) for (let i = -4; i <= 4; i += 2) {
    add([street + i, 0.08, cross + 9], [1.1, 0.015, 3], '#abbfc7')
    add([street + 9, 0.085, cross + i], [3, 0.015, 1.1], '#abbfc7')
  }
}
for (const x of [-90, -30, 30, 90]) for (const z of [-90, -30, 30, 90]) add([x, 0.13, z], [45, 0.25, 45], '#b2c7d4')
for (const b of buildings) {
  add([b.x, b.height / 2, b.z], [b.width, b.height, b.depth], b.color)
  add([b.x, 1.4, b.z], [b.width + 0.2, 2.8, b.depth + 0.2], '#304955')
  add([b.x, b.height + 0.15, b.z], [b.width + 0.6, 0.6, b.depth + 0.6], '#e6f3f5')
  add([b.x + 2, b.height + 1, b.z - 2], [3.5, 1.4, 3.5], '#70848b')
  const neon = b.id % 3 ? '#ffd397' : '#5be7d4'
  light([b.x, 3.1, b.z + b.depth / 2 + 0.12], [b.width, 0.14, 0.14], neon)
  for (let y = 4.5; y < b.height - 1; y += 3.2) for (let n = -5.8; n <= 6; n += 3) {
    const c = random(b.id * 34 + y * 10 + n) > 0.24 ? '#ffe2a0' : '#334e64'
    light([b.x + n, y, b.z + b.depth / 2 + 0.025], [1.3, 1.65, 0.08], c)
    light([b.x + n, y, b.z - b.depth / 2 - 0.025], [1.3, 1.65, 0.08], c)
    light([b.x + b.width / 2 + 0.025, y, b.z + n], [0.08, 1.65, 1.3], c)
    light([b.x - b.width / 2 - 0.025, y, b.z + n], [0.08, 1.65, 1.3], c)
  }
  // Ground-floor storefront windows and a recessed door.
  for (const dx of [-5, 5]) light([b.x + dx, 1.65, b.z + b.depth / 2 + 0.13], [3.1, 1.8, 0.08], '#d6a877')
  add([b.x, 1.2, b.z + b.depth / 2 + 0.16], [1.4, 2.4, 0.1], '#1a2a38')
}
// Street lamps: emissive bulbs, not dozens of expensive point lights.
for (const street of STREETS) for (const z of [-105, -75, -45, -15, 15, 45, 75, 105]) {
  const x = street + 7.4
  add([x, 2.7, z], [0.16, 5.4, 0.16], '#344557')
  add([x - 0.8, 5.4, z], [1.8, 0.14, 0.2], '#344557')
  light([x - 1.5, 5.3, z], [0.9, 0.12, 0.55], '#fff0b8')
}

function ShopSign({ text, position }: { text: string; position: V3 }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 96
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#102c36'; ctx.fillRect(0, 0, 512, 96)
    ctx.strokeStyle = '#9ff7dc'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 504, 88)
    ctx.fillStyle = '#eeffe8'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 50)
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [text])
  useLayoutEffect(() => () => texture.dispose(), [texture])
  return <mesh position={position}><planeGeometry args={[9, 1.7]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
}

export function City() {
  return <group>
    <Boxes items={solid} /><Boxes items={luminous} glow />
    {buildings.filter(b => b.id % 4 === 1).map((b, i) => <ShopSign key={b.id} text={['POLAR POST', 'COCOA CLUB', 'NORTH STAR', 'ELF RECORDS', 'SUGAR RUSH', 'TOY DISTRICT', 'THE NIGHT SHIFT', 'SNOW & CO.'][i % 8]} position={[b.x, 3.8, b.z + b.depth / 2 + 0.3]} />)}
    {[-120, -60, 0, 60, 120].flatMap((x, i) => [-90, -30, 30, 90].map((z, j) =>
      <HolidayModel key={`${i}-${j}`} name="tree-decorated-snow" position={[x - 8.5, 0, z]} scale={2.5} />,
    ))}
    {Array.from({ length: 20 }, (_, i) => {
      const angle = i / 20 * Math.PI * 2, height = 30 + random(i + 77) * 45
      return <mesh key={i} position={[Math.sin(angle) * 220, height / 2 - 4, Math.cos(angle) * 220]}>
        <coneGeometry args={[35 + random(i) * 20, height, 4]} /><meshStandardMaterial color="#9caecb" flatShading />
      </mesh>
    })}
    <mesh position={[-100, 125, -190]}><sphereGeometry args={[11, 24, 24]} /><meshBasicMaterial color="#fff4d8" fog={false} /></mesh>
  </group>
}
