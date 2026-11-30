import { useMinigames } from '../minigames/store'
import { useTheme } from '../store/theme'
import { ASSET_PALETTES } from '../themes/assetPalette'
import { ThemeCharacter } from './ThemeCharacter'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, TiltShift2, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { create } from 'zustand'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { lineHealth, useFactory, workshopHealth, type FactoryEvent } from '../store/factory'
import { useOS, type FocusTarget } from '../store/os'
import { sfx } from '../lib/sfx'
import { Cabin, CABIN_HEIGHT, chimneyTop, Model, setWindowGlow, type AssetName } from './assets'

type V3 = [number, number, number]
const tmpV = new THREE.Vector3()
const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1) * 43758.5453
  return x - Math.floor(x)
}

/* ------------------------------------------------------------------ aurora */

const auroraVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`

const auroraFrag = /* glsl */ `
varying vec2 vUv;
uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform float uIntensity; uniform float uSpeed;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 uv = vUv; float t = uTime * 0.06 * uSpeed;
  float n = noise(vec2(uv.x*2.5 + t, t*1.7))*0.6 + noise(vec2(uv.x*6.0 - t*1.3, t*0.7))*0.3;
  float y = uv.y - 0.25 - n*0.4;
  float band = smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.08, 0.6, y));
  float curtain = 0.55 + 0.45*sin(uv.x*90.0 + n*25.0 + uTime*0.4*uSpeed);
  vec3 col = mix(uColA, uColB, clamp(y*1.8 + n*0.3, 0.0, 1.0));
  float edge = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x);
  float a = band * curtain * uIntensity * edge;
  gl_FragColor = vec4(col * a, a);
}`

const MOOD_COLORS = {
  calm: ['#3FE0C5', '#8B6CFF'],
  busy: ['#7FE0A8', '#B36CFF'],
  strained: ['#FF4D6D', '#8B6CFF'],
  grinch: ['#7CFF2E', '#2E5E10'],
} as const

function Aurora() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: auroraVert,
        fragmentShader: auroraFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uColA: { value: new THREE.Color(MOOD_COLORS.calm[0]) },
          uColB: { value: new THREE.Color(MOOD_COLORS.calm[1]) },
          uIntensity: { value: 1 },
          uSpeed: { value: 1 },
        },
      }),
    [],
  )
  const ca = useMemo(() => new THREE.Color(), [])
  const cb = useMemo(() => new THREE.Color(), [])
  useFrame((state, dt) => {
    const os = useOS.getState()
    const f = useFactory.getState()
    const mood = os.grinch ? 'grinch' : workshopHealth(f.lines, f.orders).mood
    const k = 1 - Math.pow(0.3, dt)
    ca.set(MOOD_COLORS[mood][0])
    cb.set(MOOD_COLORS[mood][1])
    mat.uniforms.uColA.value.lerp(ca, k)
    mat.uniforms.uColB.value.lerp(cb, k)
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uIntensity.value = THREE.MathUtils.lerp(mat.uniforms.uIntensity.value, 0.7 + os.urgency * 0.9, k)
    mat.uniforms.uSpeed.value = 1 + os.urgency * 2.5 + (mood === 'strained' ? 1.5 : 0)
  })
  return (
    <mesh position={[0, 13, -55]} material={mat}>
      <planeGeometry args={[220, 50]} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ helpers */

function snowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.4, 'rgba(255,255,255,0.7)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

function Snow() {
  const COUNT = 2600
  const ref = useRef<THREE.Points>(null)
  const { positions, vel } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3)
    const vel = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70
      positions[i * 3 + 1] = Math.random() * 30
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60
      vel[i * 3 + 1] = -(0.6 + Math.random() * 0.9)
    }
    return { positions, vel }
  }, [])
  const tex = useMemo(snowTexture, [])
  const lastShake = useRef(0)
  useFrame((state, dt) => {
    const os = useOS.getState()
    const p = ref.current!.geometry.attributes.position as THREE.BufferAttribute
    const arr = p.array as Float32Array
    const speed = 0.5 + os.urgency * 1.6
    if (os.shakeAt !== lastShake.current) {
      lastShake.current = os.shakeAt
      for (let i = 0; i < COUNT; i++) {
        vel[i * 3] = (Math.random() - 0.5) * 14
        vel[i * 3 + 1] = 4 + Math.random() * 10
        vel[i * 3 + 2] = (Math.random() - 0.5) * 14
      }
    }
    const t = state.clock.elapsedTime
    for (let i = 0; i < COUNT; i++) {
      const ix = i * 3
      vel[ix] *= 0.985
      vel[ix + 2] *= 0.985
      vel[ix + 1] = THREE.MathUtils.lerp(vel[ix + 1], -(0.6 + (i % 7) * 0.12) * speed, 0.02)
      arr[ix] += (vel[ix] + Math.sin(t * 0.7 + i) * 0.3) * dt
      arr[ix + 1] += vel[ix + 1] * dt
      arr[ix + 2] += vel[ix + 2] * dt
      if (arr[ix + 1] < 0) {
        arr[ix + 1] = 28
        arr[ix] = (Math.random() - 0.5) * 70
        arr[ix + 2] = (Math.random() - 0.5) * 60
      }
      if (arr[ix + 1] > 40) arr[ix + 1] = 40
    }
    p.needsUpdate = true
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={tex} size={0.22} transparent depthWrite={false} opacity={0.9} color="#ffffff" sizeAttenuation />
    </points>
  )
}

/* ------------------------------------------------------------------ terrain & nature */

function Ground() {
  const theme = useTheme(s => s.theme)
  const hills = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2 + 0.3
        const r = 34 + rand(i) * 8
        return { pos: [Math.cos(a) * r, -1.5, Math.sin(a) * r - 8] as V3, s: 8 + rand(i + 9) * 8 }
      }),
    [],
  )
  const patches = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        pos: [(rand(i + 40) - 0.5) * 36, 0, (rand(i + 70) - 0.5) * 26 - 2] as V3,
        r: rand(i + 3) * Math.PI,
        s: 1.6 + rand(i + 5) * 1.8,
        n: (i % 3 === 0 ? 'snow-pile' : 'snow-flat-large') as AssetName,
      })),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[80, 64]} />
        <meshStandardMaterial color={ASSET_PALETTES[theme].ground} roughness={0.92} />
      </mesh>
      {hills.map((h, i) => (
        <mesh key={i} position={h.pos} scale={[h.s, h.s * 0.45, h.s]} receiveShadow>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={theme === 'classic' ? '#E6EDFF' : ASSET_PALETTES[theme].ground} roughness={1} />
        </mesh>
      ))}
      {patches.map((p, i) => (
        <Model key={i} name={p.n} position={p.pos} rotation={[0, p.r, 0]} scale={p.s} shadows={false} />
      ))}
      <Pond />
    </group>
  )
}

function Pond() {
  const theme = useTheme(s => s.theme)
  return (
    <group position={[7, 0, 7]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
        <circleGeometry args={[2.6, 48]} />
        <meshStandardMaterial color={theme === 'classic' ? '#8FD0FF' : ASSET_PALETTES[theme].glass} roughness={0.08} metalness={0.5} emissive="#2a6fa8" emissiveIntensity={0.25} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return <Model key={i} name="snow-pile" position={[Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8]} rotation={[0, -a, 0]} scale={1.6} shadows={false} />
      })}
    </group>
  )
}

const TREE_NAMES: AssetName[] = ['tree-snow-a', 'tree-snow-b', 'tree-snow-c', 'tree', 'tree-snow-a']

function Forest() {
  const items = useMemo(() => {
    const out: { pos: V3; s: number; n: AssetName; r: number }[] = []
    let i = 0
    while (out.length < 64 && i < 3000) {
      i++
      const x = (rand(i) - 0.5) * 70
      const z = -34 + rand(i + 500) * 46
      if (Math.abs(x) < 18 && z > -17) continue
      if (z > -2 && Math.abs(x) < 26) continue
      out.push({ pos: [x, 0, z], s: 2.2 + rand(i + 900) * 1.6, n: TREE_NAMES[i % TREE_NAMES.length], r: rand(i + 3) * 6 })
    }
    return out
  }, [])
  const rocks: { pos: V3; s: number; n: AssetName; r: number }[] = [
    { pos: [-17, 0, -9], s: 2.4, n: 'rocks-large', r: 0.4 },
    { pos: [18, 0, -6], s: 2.2, n: 'rocks-large', r: 2.2 },
    { pos: [-15, 0, 2], s: 2, n: 'rocks-medium', r: 1 },
    { pos: [16, 0, 3], s: 1.8, n: 'rocks-medium', r: 3 },
    { pos: [3, 0, -19], s: 2.6, n: 'rocks-large', r: 5 },
  ]
  return (
    <group>
      {items.map((t, k) => (
        <Model key={k} name={t.n} position={t.pos} rotation={[0, t.r, 0]} scale={t.s} />
      ))}
      {rocks.map((t, k) => (
        <Model key={`r${k}`} name={t.n} position={t.pos} rotation={[0, t.r, 0]} scale={t.s} />
      ))}
    </group>
  )
}

const LANTERNS: V3[] = [
  [-3.2, 0, 8.6],
  [3.2, 0, 8.6],
  [-8.6, 0, 1.2],
  [9.2, 0, 2.6],
  [-3.4, 0, -8.6],
  [3.6, 0, -8.6],
]

function Lanterns() {
  return (
    <>
      {LANTERNS.map((p, i) => (
        <group key={i} position={p}>
          <Model name="lantern" scale={1.7} />
          <mesh position={[0, 2.62, 0]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color="#FFD27A" emissive="#FFB347" emissiveIntensity={5} toneMapped={false} />
          </mesh>
          <pointLight position={[0, 2.5, 0]} color="#FFB347" intensity={9} distance={9} decay={2} />
        </group>
      ))}
    </>
  )
}

function Decor() {
  return (
    <group>
      {[-1.3, 1.3].map((x) => <Model key={x} name="candy-cane-red" position={[x, 0, 10.4]} scale={2.2} rotation={[0, x > 0 ? Math.PI : 0, 0]} />)}
      <Model name="bench" position={[10.6, 0, 7.4]} rotation={[0, -Math.PI / 2, 0]} scale={2} />
      <Model name="bench" position={[3.6, 0, 9.9]} rotation={[0, Math.PI * 0.85, 0]} scale={2} />
      <Model name="sled" position={[-9.5, 0, 6.5]} rotation={[0, 0.8, 0]} scale={2.2} />
      <Model name="present-a-cube" position={[-9.6, 0.8, 6.6]} scale={1.6} rotation={[0, 0.5, 0]} />
    </group>
  )
}

/* ------------------------------------------------------------------ labels (DOM, projected each frame) */

export const useVillageUI = create<{ hover: string | null }>(() => ({ hover: null }))
export const labelEls = new Map<string, HTMLElement>()

function LabelProjector() {
  const { camera, size } = useThree()
  const anchors = useMemo(() => {
    const m = new Map<string, THREE.Vector3>()
    for (const b of BUILDINGS) m.set(b.key, new THREE.Vector3(b.pos[0], b.height + 1.1, b.pos[2]))
    m.set('sleigh', new THREE.Vector3(SLEIGH_POS[0], 4.4, SLEIGH_POS[2]))
    return m
  }, [])
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    anchors.forEach((a, key) => {
      const el = labelEls.get(key)
      if (!el) return
      v.copy(a).project(camera)
      const x = ((v.x + 1) / 2) * size.width
      const y = ((1 - v.y) / 2) * size.height
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
      el.style.visibility = v.z > 1 ? 'hidden' : 'visible'
    })
  })
  return null
}

/* ------------------------------------------------------------------ buildings */

const S = 2.3

interface BuildingDef {
  key: Exclude<FocusTarget, null | 'launch' | 'sleigh'>
  label: string
  emoji: string
  pos: V3
  rotY: number
  depth: number
  height: number
  chimney: boolean
}

export const BUILDINGS: BuildingDef[] = [
  { key: 'factory', label: 'Toy Factory', emoji: '🏭', pos: [-10, 0, -4.5], rotY: 0.35, depth: 3, height: CABIN_HEIGHT * S, chimney: true },
  { key: 'wrap', label: 'Wrapping Hall', emoji: '🎀', pos: [0, 0, -11.5], rotY: 0, depth: 2, height: CABIN_HEIGHT * S, chimney: false },
  { key: 'santa', label: "Santa's House", emoji: '🎅', pos: [8, 0, -12.5], rotY: -0.3, depth: 2, height: CABIN_HEIGHT * S, chimney: true },
  { key: 'stables', label: 'Reindeer Stables', emoji: '🦌', pos: [14.5, 0, -15], rotY: -0.45, depth: 2, height: CABIN_HEIGHT * S, chimney: false },
  { key: 'post', label: 'Wish Post Office', emoji: '💌', pos: [-8, 0, -14], rotY: 0.25, depth: 1, height: CABIN_HEIGHT * S, chimney: true },
]
export const SLEIGH_POS: V3 = [11.2, 0, -2.2]

function Smoke({ position, color }: { position: V3; color: string }) {
  const group = useRef<THREE.Group>(null)
  const seeds = useMemo(() => Array.from({ length: 7 }, (_, i) => i / 7), [])
  const c = useMemo(() => new THREE.Color(color), [color])
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.35
    group.current!.children.forEach((m, i) => {
      const life = (t + seeds[i]) % 1
      m.position.set(Math.sin(life * 6 + i) * 0.25 + life * 0.6, life * 3.2, 0)
      m.scale.setScalar(0.25 + life * 0.9)
      const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial
      mat.opacity = (1 - life) * 0.75
      mat.color.lerp(c, 0.05)
    })
  })
  return (
    <group ref={group} position={position}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.5, 10, 8]} />
          <meshStandardMaterial transparent depthWrite={false} color={color} roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

export function useBuildingStatus(key: Exclude<FocusTarget, null>): { text: string; tone: 'ok' | 'busy' | 'bad' } {
  const raw = useFactory((s) => {
    if (key === 'factory') {
      const hs = s.lines.map((l) => ({ l, h: lineHealth(l, s.orders) }))
      const worst = hs.find((x) => x.h.status === 'bottleneck')
      return worst ? `bad|${worst.l.emoji} ${worst.l.name} bottleneck` : `ok|${s.lines.reduce((a, l) => a + l.elves, 0)} elves on shift`
    }
    if (key === 'wrap') {
      const n = s.orders.filter((o) => o.stage === 'wrap').length
      return `${n >= 5 ? 'busy' : 'ok'}|${n} in wrapping`
    }
    if (key === 'post') return `ok|${s.orders.filter((o) => o.stage === 'design').length} fresh wishes`
    if (key === 'stables') return 'ok|9 reindeer ready'
    if (key === 'sleigh') return `ok|${s.orders.filter((o) => o.stage === 'sleigh').length} wishes loaded`
    return 'ok|Santa is in'
  })
  const [tone, text] = raw.split('|') as ['ok' | 'busy' | 'bad', string]
  return { tone, text }
}

function Building({ def, onSelect }: { def: BuildingDef; onSelect: (k: BuildingDef['key']) => void }) {
  const ref = useRef<THREE.Group>(null)
  const hover = useVillageUI((s) => s.hover === def.key)
  const setHover = (v: boolean) => useVillageUI.setState({ hover: v ? def.key : null })
  const status = useBuildingStatus(def.key)
  const focused = useOS((s) => s.focus === def.key)
  const beacon = useRef<THREE.Mesh>(null)
  const frontZ = (def.depth - 1) / 2 + 0.5
  useFrame((state, dt) => {
    const k = hover || focused ? 1.05 : 1
    ref.current!.scale.lerp(tmpV.set(k, k, k), 1 - Math.pow(0.001, dt))
    if (beacon.current) (beacon.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 3 + Math.sin(state.clock.elapsedTime * 6) * 2.5
  })
  return (
    <group
      ref={ref}
      position={def.pos}
      rotation={[0, def.rotY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ''
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(def.key)
      }}
    >
      <Cabin scale={S} depth={def.depth} chimney={def.chimney} wreath={def.key !== 'factory'} frontWindow={def.key === 'post' ? 'cabin-window-a' : 'cabin-window-large'}>
        {def.chimney && (
          <group position={chimneyTop(def.depth)} scale={1 / S}>
            <Smoke position={[0, 0, 0]} color={status.tone === 'bad' ? '#5b6170' : '#ffffff'} />
          </group>
        )}
        {def.key === 'factory' && (
          <group position={[0, 1.55, frontZ + 0.08]} scale={1 / S}>
            <Gear />
          </group>
        )}
        <Model name="lights-colored" position={[0.5, 0.98, frontZ + 0.32]} scale={[1.1, 1, 1]} />
        <Model name="lights-colored" position={[-0.5, 0.98, frontZ + 0.32]} scale={[1.1, 1, 1]} />
        {status.tone === 'bad' && (
          <group position={[0, CABIN_HEIGHT + 0.25, 0]} scale={1 / S}>
            <mesh ref={beacon}>
              <sphereGeometry args={[0.32, 16, 12]} />
              <meshStandardMaterial color="#FF4D6D" emissive="#FF2D55" emissiveIntensity={3} toneMapped={false} />
            </mesh>
            <pointLight color="#FF2D55" intensity={14} distance={10} />
          </group>
        )}
      </Cabin>
      <BuildingProps k={def.key} depth={def.depth} />
    </group>
  )
}

const PRESENT_NAMES: AssetName[] = ['present-a-cube', 'present-b-round', 'present-a-rectangle', 'present-b-cube', 'present-a-round', 'present-b-rectangle']

function BuildingProps({ k, depth }: { k: BuildingDef['key']; depth: number }) {
  const front = ((depth - 1) / 2 + 0.5) * S
  if (k === 'wrap')
    return (
      <group>
        {Array.from({ length: 7 }, (_, i) => (
          <Model key={i} name={PRESENT_NAMES[i % 6]} position={[2.6 + (i % 3) * 0.75, (Math.floor(i / 3) * 0.6), front - 0.4 - (i % 2) * 0.7]} rotation={[0, i, 0]} scale={2.1} />
        ))}
      </group>
    )
  if (k === 'stables')
    return (
      <group>
        <Model name="reindeer" position={[1.8, 0, front + 1.8]} rotation={[0, 0.4, 0]} scale={1.8} />
        <Model name="reindeer" position={[-1.4, 0, front + 2.2]} rotation={[0, -0.6, 0]} scale={1.8} />
        {[-2, -1, 0, 1, 2].map((x) => (
          <Model key={x} name="cabin-fence" position={[x * 2.5 + 1.25, 0, front + 3.6]} scale={2.3} />
        ))}
      </group>
    )
  if (k === 'santa')
    return (
      <group>
        <Model name="present-b-round" position={[2.9, 0, front + 0.6]} scale={2} />
        <Model name="present-a-cube" position={[3.4, 0, front - 0.4]} scale={2} rotation={[0, 0.6, 0]} />
        <Model name="snowman-hat" position={[-3.4, 0, front + 1]} scale={1.6} rotation={[0, 0.4, 0]} />
      </group>
    )
  if (k === 'factory')
    return (
      <group>
        {Array.from({ length: 5 }, (_, i) => (
          <Model key={i} name={PRESENT_NAMES[(i + 2) % 6]} position={[3 + (i % 2) * 0.8, Math.floor(i / 2) * 0.62, front - 1.2 - i * 0.5]} rotation={[0, i * 0.7, 0]} scale={2} />
        ))}
      </group>
    )
  return null
}

function Gear() {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    const elves = useFactory.getState().lines.reduce((a, l) => a + l.elves, 0)
    ref.current!.rotation.z -= dt * elves * 0.05
  })
  return (
    <group ref={ref}>
      <mesh castShadow>
        <torusGeometry args={[0.5, 0.16, 10, 24]} />
        <meshStandardMaterial color="#FFC857" metalness={0.7} roughness={0.25} emissive="#7a4a00" emissiveIntensity={0.4} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} rotation={[0, 0, (i / 8) * Math.PI * 2]} position={[Math.cos((i / 8) * Math.PI * 2) * 0.7, Math.sin((i / 8) * Math.PI * 2) * 0.7, 0]}>
          <boxGeometry args={[0.2, 0.24, 0.16]} />
          <meshStandardMaterial color="#FFC857" metalness={0.7} roughness={0.25} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ sleigh */

function Sleigh({ presents = 4, nose = true }: { presents?: number; nose?: boolean }) {
  const noseRef = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    if (noseRef.current) (noseRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 6 + Math.sin(state.clock.elapsedTime * 4) * 3
  })
  return (
    <group>
      <Model name="sled-long" scale={3.2} tint="#E0303F" />
      {Array.from({ length: Math.min(6, presents) }, (_, i) => (
        <Model key={i} name={PRESENT_NAMES[i % 6]} position={[((i % 2) - 0.5) * 0.9, 1.05 + Math.floor(i / 4) * 0.7, -0.9 + (Math.floor(i / 2) % 2) * 0.9]} rotation={[0, i * 0.8, 0]} scale={1.7} />
      ))}
      {[0, 1].map((row) =>
        [-0.5, 0.5].map((x) => (
          <Model key={`${row}${x}`} name="reindeer" position={[x * 1.1, 0, 2.8 + row * 1.7]} rotation={[0, Math.PI, 0]} scale={1.35} />
        )),
      )}
      {nose && (
        <mesh ref={noseRef} position={[-0.55, 1.08, 5.4]}>
          <sphereGeometry args={[0.1, 12, 10]} />
          <meshStandardMaterial color="#FF2020" emissive="#FF1010" emissiveIntensity={6} toneMapped={false} />
        </mesh>
      )}
      <mesh position={[0, 0.75, 2.3]}>
        <boxGeometry args={[0.05, 0.05, 3.2]} />
        <meshStandardMaterial color="#FFC857" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  )
}

function SleighBay({ onSelect }: { onSelect: (k: 'sleigh') => void }) {
  const loaded = useFactory((s) => s.orders.filter((o) => o.stage === 'sleigh').length)
  const setHover = (v: boolean) => useVillageUI.setState({ hover: v ? 'sleigh' : null })
  const lights = useRef<THREE.Group>(null)
  useFrame((state) => {
    lights.current?.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial
      m.emissiveIntensity = 1 + (Math.sin(state.clock.elapsedTime * 4 - i * 0.6) + 1) * 2.5
    })
  })
  return (
    <group
      position={SLEIGH_POS}
      rotation={[0, Math.PI + 0.35, 0]}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ''
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect('sleigh')
      }}
    >
      <mesh position={[0, 0.1, 1.6]} receiveShadow>
        <cylinderGeometry args={[3.3, 3.5, 0.2, 48]} />
        <meshStandardMaterial color="#2A3358" metalness={0.4} roughness={0.5} />
      </mesh>
      <group ref={lights}>
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 3.15, 0.25, 1.6 + Math.sin(a) * 3.15]}>
              <sphereGeometry args={[0.1, 8, 6]} />
              <meshStandardMaterial color="#3FE0C5" emissive="#3FE0C5" toneMapped={false} />
            </mesh>
          )
        })}
      </group>
      <group position={[0, 0.2, -0.6]}>
        <Sleigh presents={loaded} />
      </group>
      <Model name="nutcracker" position={[-2.4, 0.2, -0.6]} scale={1.8} rotation={[0, Math.PI - 0.4, 0]} />
      <Model name="nutcracker" position={[2.4, 0.2, -0.6]} scale={1.8} rotation={[0, Math.PI + 0.4, 0]} />
    </group>
  )
}

function LaunchingSleigh({ onDone }: { onDone: () => void }) {
  const ref = useRef<THREE.Group>(null)
  const trail = useRef<THREE.Points>(null)
  const start = useRef<number | null>(null)
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(SLEIGH_POS[0], 0.6, SLEIGH_POS[2]),
        new THREE.Vector3(14, 3, -6),
        new THREE.Vector3(8, 10, -16),
        new THREE.Vector3(-10, 16, -22),
        new THREE.Vector3(-40, 26, -40),
      ]),
    [],
  )
  const trailPos = useMemo(() => new Float32Array(120 * 3).fill(-999), [])
  const tex = useMemo(snowTexture, [])
  useFrame((state) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = (state.clock.elapsedTime - start.current) / 6
    if (t >= 1.25) return onDone()
    const u = Math.min(1, t * t * (3 - 2 * t))
    const p = curve.getPointAt(Math.min(0.999, u))
    ref.current!.position.copy(p)
    ref.current!.lookAt(curve.getPointAt(Math.min(1, u + 0.01)))
    trailPos.copyWithin(3, 0, trailPos.length - 3)
    trailPos[0] = p.x + (Math.random() - 0.5) * 0.6
    trailPos[1] = p.y + (Math.random() - 0.5) * 0.6
    trailPos[2] = p.z + (Math.random() - 0.5) * 0.6
    ;(trail.current!.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
  })
  return (
    <>
      <group ref={ref} scale={0.8}>
        <Sleigh presents={6} />
        <pointLight color="#FFC857" intensity={20} distance={12} />
      </group>
      <points ref={trail} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[trailPos, 3]} />
        </bufferGeometry>
        <pointsMaterial map={tex} size={0.7} color="#FFC857" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </>
  )
}

function SkySleigh() {
  const ref = useRef<THREE.Group>(null)
  const next = useMemo(() => new THREE.Vector3(), [])
  useFrame((state) => {
    const pos = (t: number, v: THREE.Vector3) => v.set(Math.cos(t) * 34, 19 + Math.sin(t * 3) * 1.2, Math.sin(t) * 14 - 30)
    const t = state.clock.elapsedTime * 0.1
    pos(t, ref.current!.position)
    ref.current!.lookAt(pos(t + 0.02, next))
  })
  return (
    <group ref={ref} scale={0.55}>
      <Sleigh presents={4} />
    </group>
  )
}

/* ------------------------------------------------------------------ paper-plane wishes */

const planeGeo = (() => {
  const g = new THREE.BufferGeometry()
  const v = new Float32Array([0, 0, 0.6, -0.4, 0.05, -0.4, 0, -0.08, -0.3, 0, 0, 0.6, 0.4, 0.05, -0.4, 0, -0.08, -0.3])
  g.setAttribute('position', new THREE.BufferAttribute(v, 3))
  g.computeVertexNormals()
  return g
})()

function PaperPlane({ onDone }: { onDone: () => void }) {
  const ref = useRef<THREE.Group>(null)
  const start = useRef<number | null>(null)
  const curve = useMemo(() => {
    const side = Math.random() > 0.5 ? 1 : -1
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 34, 18, -30),
      new THREE.Vector3(side * 10, 12, -22),
      new THREE.Vector3(-4, 8, -16),
      new THREE.Vector3(-6.5, 3.5, -12),
      new THREE.Vector3(-8.6, 1.6, -11.2),
    ])
  }, [])
  useFrame((state) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = (state.clock.elapsedTime - start.current) / 4.5
    if (t >= 1) return onDone()
    const p = curve.getPointAt(t)
    ref.current!.position.copy(p)
    ref.current!.lookAt(curve.getPointAt(Math.min(1, t + 0.01)))
    ref.current!.rotateZ(Math.sin(state.clock.elapsedTime * 5) * 0.4)
  })
  return (
    <group ref={ref} scale={1.4}>
      <mesh geometry={planeGeo}>
        <meshStandardMaterial color="#FFFFFF" side={THREE.DoubleSide} emissive="#FFF4D6" emissiveIntensity={0.6} />
      </mesh>
      <pointLight color="#FFF4D6" intensity={3} distance={4} />
    </group>
  )
}

function WishPlanes() {
  const [planes, setPlanes] = useState<number[]>([])
  useEffect(
    () =>
      useFactory.subscribe((s, prev) => {
        const e: FactoryEvent | null = s.lastEvent
        if (e && e !== prev.lastEvent && e.kind === 'wish') setPlanes((p) => [...p, e.id])
      }),
    [],
  )
  return (
    <>
      {planes.map((id) => (
        <PaperPlane key={id} onDone={() => setPlanes((p) => p.filter((x) => x !== id))} />
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ tree, train, villagers */

function ChristmasTree() {
  const lights = useRef<THREE.Group>(null)
  const bulbs = useMemo(
    () =>
      Array.from({ length: 64 }, (_, i) => {
        const t = i / 64
        const y = 1.2 + t * 5.6
        const r = 2.15 * (1 - t) + 0.35
        const a = t * Math.PI * 12
        return { pos: [Math.cos(a) * r, y, Math.sin(a) * r] as V3, color: ['#FF4D6D', '#FFC857', '#3FE0C5', '#8B6CFF'][i % 4] }
      }),
    [],
  )
  useFrame((state) => {
    const spirit = useOS.getState().spirit
    const lit = Math.round((spirit / 100) * bulbs.length)
    lights.current!.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial
      m.emissiveIntensity = i < lit ? 3 + Math.sin(state.clock.elapsedTime * 3 + i) * 2.5 : 0
    })
  })
  return (
    <group position={[0, 0, 1.5]}>
      <Model name="tree-decorated-snow" scale={3.4} />
      <group ref={lights}>
        {bulbs.map((b, i) => (
          <mesh key={i} position={b.pos}>
            <sphereGeometry args={[0.07, 8, 6]} />
            <meshStandardMaterial color={b.color} emissive={b.color} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 7.45, 0]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color="#FFD86B" emissive="#FFC857" emissiveIntensity={6} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 7.2, 0.6]} color="#FFC857" intensity={22} distance={16} />
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + 0.3
        const r = 2.4 + (i % 2) * 0.5
        return <Model key={i} name={PRESENT_NAMES[i % 6]} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[0, a * 2, 0]} scale={1.9} />
      })}
    </group>
  )
}

const TRACK = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-6.8, 0, -0.5),
    new THREE.Vector3(-5.4, 0, -6.2),
    new THREE.Vector3(0, 0, -7.6),
    new THREE.Vector3(5.6, 0, -6.4),
    new THREE.Vector3(7.6, 0, -1),
    new THREE.Vector3(5.8, 0, 4.6),
    new THREE.Vector3(0, 0, 6.6),
    new THREE.Vector3(-5.8, 0, 4.6),
  ],
  true,
  'centripetal',
)
const TRACK_LEN = TRACK.getLength()

function Rails() {
  const pieces = useMemo(() => {
    const n = Math.round(TRACK_LEN / 1.5)
    const len = TRACK_LEN / n
    return Array.from({ length: n }, (_, i) => {
      const u = (i + 0.5) / n
      const p = TRACK.getPointAt(u)
      const t = TRACK.getTangentAt(u)
      return { p: [p.x, 0.02, p.z] as V3, r: Math.atan2(-t.z, t.x), sx: (len / 0.5) * 1.02 }
    })
  }, [])
  return (
    <group>
      {pieces.map((pc, i) => (
        <Model key={i} name="trainset-rail-detailed-straight" position={pc.p} rotation={[0, pc.r, 0]} scale={[pc.sx, 3, 3]} shadows={false} />
      ))}
    </group>
  )
}

const CARS: { n: AssetName; len: number; present?: AssetName }[] = [
  { n: 'train-locomotive', len: 0.66 },
  { n: 'train-tender', len: 0.34 },
  { n: 'train-wagon-flat', len: 0.7, present: 'present-a-cube' },
  { n: 'train-wagon-flat', len: 0.7, present: 'present-b-round' },
  { n: 'train-wagon-flat', len: 0.7, present: 'present-a-rectangle' },
  { n: 'train-wagon-flat', len: 0.7, present: 'present-b-cube' },
]
const TRAIN_SCALE = 3

function Train() {
  const cars = useRef<(THREE.Group | null)[]>([])
  const dist = useRef(0)
  const steam = useRef<THREE.Group>(null)
  const offsets = useMemo(() => {
    let acc = 0
    return CARS.map((c, i) => {
      if (i > 0) acc += ((CARS[i - 1].len + c.len) / 2 + 0.06) * TRAIN_SCALE
      return acc
    })
  }, [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const t = useMemo(() => new THREE.Vector3(), [])
  useFrame((state, dt) => {
    const elves = useFactory.getState().lines.reduce((a, l) => a + l.elves, 0)
    dist.current = (dist.current + dt * (0.8 + elves * 0.06)) % TRACK_LEN
    cars.current.forEach((g, i) => {
      if (!g) return
      const u = (((dist.current - offsets[i]) % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / TRACK_LEN
      TRACK.getPointAt(u, p)
      TRACK.getTangentAt(u, t)
      g.position.set(p.x, 0.08, p.z)
      g.rotation.y = Math.atan2(-t.z, t.x)
    })
    if (steam.current && cars.current[0]) {
      const head = cars.current[0]
      steam.current.children.forEach((c, i) => {
        const life = (state.clock.elapsedTime * 0.9 + i / steam.current!.children.length) % 1
        if (life < 0.05) c.position.copy(head.position).add(tmpV.set(Math.cos(head.rotation.y) * 0.6, 1.45, -Math.sin(head.rotation.y) * 0.6))
        c.position.y += 0.03
        c.scale.setScalar(0.15 + life * 0.6)
        ;((c as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = (1 - life) * 0.8
      })
    }
  })
  return (
    <group>
      {CARS.map((c, i) => (
        <group key={i} ref={(g) => void (cars.current[i] = g)}>
          <Model name={c.n} scale={TRAIN_SCALE} />
          {c.present && <Model name={c.present} position={[0, 0.5, 0]} scale={1.8} rotation={[0, i, 0]} />}
          {i === 0 && <pointLight position={[1.2, 0.8, 0]} color="#FFE6A8" intensity={6} distance={5} />}
        </group>
      ))}
      <group ref={steam}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshStandardMaterial color="#ffffff" transparent depthWrite={false} roughness={1} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Gingerbread({ seed, name }: { seed: number; name: AssetName }) {
  const ref = useRef<THREE.Group>(null)
  const next = useMemo(() => new THREE.Vector3(), [])
  const cfg = useMemo(() => ({ cx: (rand(seed) - 0.5) * 14, cz: 9 + rand(seed + 1) * 3, r: 2 + rand(seed + 2) * 3, sp: 0.2 + rand(seed + 3) * 0.2 }), [seed])
  useFrame((state) => {
    const pos = (tt: number, v: THREE.Vector3) => v.set(cfg.cx + Math.cos(tt) * cfg.r, 0, cfg.cz + Math.sin(tt) * cfg.r * 0.35)
    const tt = state.clock.elapsedTime * cfg.sp + seed
    pos(tt, ref.current!.position)
    ref.current!.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 7 + seed)) * 0.15
    ref.current!.lookAt(pos(tt + 0.05, next).setY(ref.current!.position.y))
  })
  return (
    <group ref={ref}>
      <Model name={name} scale={2.6} />
    </group>
  )
}

function Elf({ seed }: { seed: number }) {
  const ref = useRef<THREE.Group>(null)
  const next = useMemo(() => new THREE.Vector3(), [])
  const cfg = useMemo(
    () => ({ r: 3.4 + rand(seed) * 2.2, speed: 0.12 + rand(seed + 1) * 0.2, phase: seed * 1.7, dir: seed % 2 ? 1 : -1, hat: ['#D7263D', '#3FE0C5', '#8B6CFF', '#FFC857'][seed % 4] }),
    [seed],
  )
  useFrame((state) => {
    const u = useOS.getState().urgency
    const pos = (t: number, v: THREE.Vector3) => v.set(Math.cos(t) * cfg.r, 0, 1.5 + Math.sin(t) * cfg.r * 0.8)
    const t = state.clock.elapsedTime * cfg.speed * (1 + u * 1.5) * cfg.dir + cfg.phase
    pos(t, ref.current!.position)
    ref.current!.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 9 + seed)) * 0.1
    ref.current!.lookAt(pos(t + 0.05 * cfg.dir, next).setY(ref.current!.position.y))
  })
  return (
    <group ref={ref} scale={0.95}>
      <ThemeCharacter kind="elf">
      <mesh position={[0, 0.42, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.3, 6, 12]} />
        <meshStandardMaterial color="#2E9E6A" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.66, 0]}>
        <torusGeometry args={[0.17, 0.05, 8, 16]} />
        <meshStandardMaterial color={cfg.hat} />
      </mesh>
      <mesh position={[0, 0.86, 0]} castShadow>
        <sphereGeometry args={[0.18, 16, 12]} />
        <meshStandardMaterial color="#F5C9A6" roughness={0.6} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.18, 0.9, 0]} rotation={[0, 0, s * -1.1]}>
          <coneGeometry args={[0.05, 0.16, 6]} />
          <meshStandardMaterial color="#F5C9A6" />
        </mesh>
      ))}
      <mesh position={[0, 1.08, -0.04]} rotation={[-0.35, 0, 0]} castShadow>
        <coneGeometry args={[0.17, 0.46, 12]} />
        <meshStandardMaterial color={cfg.hat} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.27, -0.13]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color="#FFFFFF" />
      </mesh>
      <mesh position={[0, 0.16, 0.05]}>
        <boxGeometry args={[0.32, 0.1, 0.22]} />
        <meshStandardMaterial color="#5A3A2E" />
      </mesh>
      </ThemeCharacter>
    </group>
  )
}

function Villagers() {
  const count = useFactory((s) => Math.min(24, Math.round(s.lines.reduce((a, l) => a + l.elves, 0) * 0.6)))
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Elf key={i} seed={i + 1} />
      ))}
      <Gingerbread seed={3} name="gingerbread-man" />
      <Gingerbread seed={7} name="gingerbread-woman" />
      <Gingerbread seed={11} name="gingerbread-man" />
    </>
  )
}

function Snowman() {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    ref.current!.rotation.z = Math.sin(state.clock.elapsedTime * 1.5) * 0.04
  })
  return (
    <group ref={ref} position={[-7.5, 0, 8]} rotation={[0, 0.5, 0]}>
      <Model name="snowman-hat" scale={2.4} />
    </group>
  )
}

function SkatingElf() {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.9
    ref.current!.position.set(7 + Math.cos(t) * 1.5, 0, 7 + Math.sin(t * 2) * 0.9)
    ref.current!.rotation.y = -t + Math.PI
    ref.current!.rotation.z = Math.sin(t * 2) * 0.15
  })
  return (
    <group ref={ref} scale={0.8}>
      <ThemeCharacter kind="elf">
      <mesh position={[0, 0.3, 0]}>
        <coneGeometry args={[0.22, 0.6, 8]} />
        <meshStandardMaterial color="#8B6CFF" />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <sphereGeometry args={[0.16, 12, 10]} />
        <meshStandardMaterial color="#F5C9A6" />
      </mesh>
      <mesh position={[0, 0.95, 0]} rotation={[0, 0, 0.3]}>
        <coneGeometry args={[0.15, 0.4, 8]} />
        <meshStandardMaterial color="#3FE0C5" />
      </mesh>
      <mesh position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.9, 6]} />
        <meshStandardMaterial color="#FFC857" />
      </mesh>
      </ThemeCharacter>
    </group>
  )
}

/* ------------------------------------------------------------------ grinch */

function GrinchEyes() {
  const ref = useRef<THREE.Group>(null)
  useFrame((state, dt) => {
    const on = useOS.getState().grinch
    const g = ref.current!
    g.position.y = THREE.MathUtils.lerp(g.position.y, on ? 4 : -6, 1 - Math.pow(0.05, dt))
    const blink = Math.sin(state.clock.elapsedTime * 1.3) > 0.97 ? 0.1 : 1
    g.children.forEach((c) => c.scale.set(1, blink, 1))
  })
  return (
    <group ref={ref} position={[0, -6, -30]}>
      {[-2.2, 2.2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh scale={[1.6, 1, 1]}>
            <sphereGeometry args={[1, 20, 14]} />
            <meshStandardMaterial color="#E8FF3A" emissive="#C8FF00" emissiveIntensity={2.5} />
          </mesh>
          <mesh position={[x > 0 ? -0.4 : 0.4, -0.1, 0.9]}>
            <sphereGeometry args={[0.35, 12, 10]} />
            <meshStandardMaterial color="#B00000" emissive="#600" />
          </mesh>
        </group>
      ))}
      <pointLight color="#9CFF2E" intensity={40} distance={40} />
    </group>
  )
}

/* ------------------------------------------------------------------ camera + scene */

function focusShot(key: Exclude<FocusTarget, null>): { pos: V3; look: V3 } {
  if (key === 'launch') return { pos: [8, 6, 24], look: [-2, 10, -18] }
  const b = key === 'sleigh' ? SLEIGH_POS : BUILDINGS.find((x) => x.key === key)!.pos
  return { pos: [b[0] * 0.55, 8.5, b[2] + 17], look: [b[0] + 3.5, 2, b[2]] }
}

function CameraRig() {
  const { camera } = useThree()
  const look = useRef(new THREE.Vector3(0, 2, 0))
  const target = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  useFrame((state, dt) => {
    const { focus, shakeAt, urgency } = useOS.getState()
    if (focus) {
      const shot = focusShot(focus)
      target.set(...shot.pos)
      lookTarget.set(...shot.look)
    } else {
      const a = Math.sin(state.clock.elapsedTime * 0.05) * 0.3 + state.pointer.x * 0.1
      target.set(Math.sin(a) * 31, 12.5 + state.pointer.y * 1.2, Math.cos(a) * 31)
      lookTarget.set(0, 1.2, -3)
    }
    const k = 1 - Math.pow(0.15, dt)
    camera.position.lerp(target, k)
    look.current.lerp(lookTarget, k)
    const since = (performance.now() - shakeAt) / 1000
    if (since < 1.2) {
      const amp = (1.2 - since) * 0.35
      camera.position.x += (Math.random() - 0.5) * amp
      camera.position.y += (Math.random() - 0.5) * amp
    }
    if (urgency > 0.97) camera.position.y += Math.sin(state.clock.elapsedTime * 30) * 0.01
    camera.lookAt(look.current)
  })
  return null
}

function SceneFog() {
  const { scene } = useThree()
  useFrame((_, dt) => {
    const os = useOS.getState()
    const fog = scene.fog as THREE.Fog
    tmpV.set(0, 0, 0)
    const palette = ASSET_PALETTES[useTheme.getState().theme]
    const c = new THREE.Color(os.grinch ? '#0d2a0a' : palette.fog)
    fog.color.lerp(c, 1 - Math.pow(0.2, dt))
    ;(scene.background as THREE.Color).lerp(os.grinch ? new THREE.Color('#06140a') : new THREE.Color(palette.sky), 1 - Math.pow(0.2, dt))
  })
  return null
}

function Effects() {
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={1.6} intensity={2.2} distanceFalloff={1.2} halfRes />
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.85} luminanceSmoothing={0.25} />
      <TiltShift2 blur={0.09} />
      <Vignette offset={0.28} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.AGX} />
    </EffectComposer>
  )
}

function Moonlight() {
  const ref = useRef<THREE.DirectionalLight>(null)
  useEffect(() => {
    const l = ref.current!
    l.shadow.camera.left = -34
    l.shadow.camera.right = 34
    l.shadow.camera.top = 26
    l.shadow.camera.bottom = -26
    l.shadow.camera.far = 90
    l.shadow.bias = -0.0004
    l.shadow.normalBias = 0.03
    l.shadow.camera.updateProjectionMatrix()
  }, [])
  useFrame(() => setWindowGlow(2.6 + useOS.getState().urgency * 1.8))
  return <directionalLight ref={ref} position={[-16, 28, 22]} intensity={1.6} color="#C9D6FF" castShadow shadow-mapSize={[2048, 2048]} />
}

export function Village() {
  const pixelTheme = useTheme(s => s.theme === 'pixel')
  const gameActive = useMinigames(s => !!s.session)
  const reducedMotion = useMinigames(s => s.reducedMotion)
  const launches = useOS((s) => s.launches)
  const [flying, setFlying] = useState<number[]>([])
  const prevLaunches = useRef(launches)
  useEffect(() => {
    if (launches !== prevLaunches.current) {
      prevLaunches.current = launches
      setFlying((f) => [...f, launches])
    }
  }, [launches])

  const select = (k: Exclude<FocusTarget, null | 'launch'>) => {
    const os = useOS.getState()
    sfx.open()
    os.setFocus(k)
    if (k === 'factory' || k === 'wrap' || k === 'sleigh') {
      os.setFactoryFilter({ stage: k === 'factory' ? null : k })
      os.open('factory')
    } else if (k === 'santa') os.open('about')
    else if (k === 'stables') os.open('reindeer')
    else if (k === 'post') os.open('wishes')
  }

  return (
    <Canvas frameloop={gameActive ? 'never' : reducedMotion ? 'demand' : 'always'} shadows camera={{ position: [0, 12.5, 31], fov: 45 }} dpr={pixelTheme ? 0.4 : [1, 1.75]} gl={{ antialias: false, toneMapping: THREE.NoToneMapping }}>
      <color attach="background" args={['#060B1D']} />
      <fog attach="fog" args={['#0A1330', 32, 90]} />
      <SceneFog />
      <Stars radius={110} depth={40} count={3000} factor={3.5} fade speed={0.6} />
      <Aurora />
      <ambientLight intensity={0.55} color="#A9B8FF" />
      <hemisphereLight args={['#9FB8FF', '#2B3566', 0.9]} />
      <Moonlight />
      <Suspense fallback={null}>
        <Ground />
        <Forest />
        <Lanterns />
        <Decor />
        <ChristmasTree />
        {BUILDINGS.map((b) => (
          <Building key={b.key} def={b} onSelect={select} />
        ))}
        <SleighBay onSelect={select} />
        <Rails />
        <Train />
        <Villagers />
        <Snowman />
        <SkatingElf />
        <SkySleigh />
        <WishPlanes />
        {flying.map((id) => (
          <LaunchingSleigh key={id} onDone={() => setFlying((f) => f.filter((x) => x !== id))} />
        ))}
      </Suspense>
      <GrinchEyes />
      <Snow />
      <CameraRig />
      <LabelProjector />
      <Effects />
    </Canvas>
  )
}
