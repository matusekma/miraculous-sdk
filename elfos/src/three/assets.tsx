import { useGLTF } from '@react-three/drei'
import { useMemo, type ComponentProps, type ReactNode } from 'react'
import * as THREE from 'three'
import { useTheme } from '../store/theme'
import { themedCabin, themedModel } from './themeAssets'

/** Kenney Holiday Kit (CC0) — https://kenney.nl/assets/holiday-kit */
export const ASSET_BASE = `${import.meta.env.BASE_URL}models/holiday/`

export type AssetName =
  | 'cabin-wall' | 'cabin-wall-wreath' | 'cabin-window-a' | 'cabin-window-b' | 'cabin-window-c' | 'cabin-window-large'
  | 'cabin-doorway' | 'cabin-door-rotate' | 'cabin-overhang-door-rotate' | 'cabin-corner' | 'cabin-corner-logs'
  | 'cabin-roof-snow' | 'cabin-roof-snow-chimney' | 'cabin-roof-snow-point' | 'cabin-roof-snow-dormer' | 'cabin-roof-top'
  | 'cabin-wall-roof' | 'cabin-wall-roof-center' | 'cabin-fence' | 'cabin-wall-low'
  | 'tree-snow-a' | 'tree-snow-b' | 'tree-snow-c' | 'tree' | 'tree-decorated-snow' | 'tree-decorated'
  | 'rocks-large' | 'rocks-medium' | 'rocks-small' | 'snow-pile' | 'snow-flat' | 'snow-flat-large' | 'snow-bunker'
  | 'snowman' | 'snowman-hat' | 'reindeer' | 'nutcracker' | 'gingerbread-man' | 'gingerbread-woman'
  | 'present-a-cube' | 'present-a-rectangle' | 'present-a-round' | 'present-b-cube' | 'present-b-rectangle' | 'present-b-round'
  | 'candy-cane-red' | 'candy-cane-green' | 'lantern' | 'lantern-hanging' | 'lights-colored' | 'bench' | 'sled' | 'sled-long'
  | 'train-locomotive' | 'train-tender' | 'train-wagon' | 'train-wagon-flat' | 'train-wagon-short' | 'trainset-rail-detailed-straight'
  | 'wreath-decorated' | 'sock-red-cane' | 'floor-wood-snow' | 'festivus-pole'

const PRELOAD: AssetName[] = [
  'cabin-wall', 'cabin-wall-wreath', 'cabin-window-a', 'cabin-window-b', 'cabin-window-large', 'cabin-door-rotate', 'cabin-overhang-door-rotate', 'cabin-corner',
  'cabin-roof-snow', 'cabin-roof-snow-chimney', 'cabin-wall-roof', 'tree-snow-a', 'tree-snow-b', 'tree-snow-c', 'tree', 'tree-decorated-snow',
  'rocks-large', 'rocks-medium', 'snow-pile', 'snow-flat-large', 'snowman-hat', 'reindeer', 'nutcracker', 'gingerbread-man', 'gingerbread-woman',
  'present-a-cube', 'present-b-round', 'present-a-rectangle', 'candy-cane-red', 'lantern', 'bench', 'sled-long', 'train-locomotive', 'train-tender',
  'train-wagon-flat', 'trainset-rail-detailed-straight', 'cabin-fence', 'lights-colored',
]
PRELOAD.forEach((n) => useGLTF.preload(`${ASSET_BASE}${n}.glb`))

/** Emissive map that lights only the window-glass swatch of the Kenney palette → warm glowing windows. */
let glassGlow: THREE.CanvasTexture | null = null
function getGlassGlow() {
  if (glassGlow) return glassGlow
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 512, 512)
  g.fillStyle = '#ffb347'
  g.fillRect(0, 256, 64, 128)
  glassGlow = new THREE.CanvasTexture(c)
  glassGlow.flipY = false
  glassGlow.colorSpace = THREE.SRGBColorSpace
  return glassGlow
}
const patched = new WeakSet<THREE.Material>()
export const windowGlow = { value: 2.2 }
const glowMaterials = new Set<THREE.MeshStandardMaterial>()
export function setWindowGlow(v: number) {
  windowGlow.value = v
  glowMaterials.forEach((m) => (m.emissiveIntensity = v))
}

type ModelProps = Omit<ComponentProps<'group'>, 'children'> & { name: AssetName; shadows?: boolean; tint?: string }

export function Model({ name, shadows = true, tint, ...props }: ModelProps) {
  const theme = useTheme(s => s.theme)
  const { scene } = useGLTF(`${ASSET_BASE}${name}.glb`)
  const obj = useMemo(() => {
    if (theme !== 'classic') {
      const model = themedModel(theme, name, new THREE.Box3().setFromObject(scene)).clone(true)
      model.traverse(obj => { if (obj instanceof THREE.Mesh) obj.castShadow = shadows })
      return model
    }
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && name.startsWith('cabin-window')) {
        const mat = m.material as THREE.MeshStandardMaterial
        if (!patched.has(mat)) {
          patched.add(mat)
          mat.emissiveMap = getGlassGlow()
          mat.emissive = new THREE.Color('#ffffff')
          mat.emissiveIntensity = windowGlow.value
          glowMaterials.add(mat)
        }
      }
    })
    const c = scene.clone(true)
    c.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = shadows
        m.receiveShadow = true
        if (tint) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone()
          mat.color = new THREE.Color(tint)
          m.material = mat
        }
      }
    })
    return c
  }, [scene, shadows, tint, name, theme])
  return <primitive object={obj} dispose={null} {...props} />
}

type V3 = [number, number, number]
const R = Math.PI / 2

export interface CabinProps {
  position?: V3
  rotation?: number
  scale?: number
  depth?: number
  chimney?: boolean
  wreath?: boolean
  frontWindow?: 'cabin-window-a' | 'cabin-window-b' | 'cabin-window-large'
  children?: ReactNode
}

/** Cabin height in local units (walls + snowy roof). */
export const CABIN_HEIGHT = 2.34
export const chimneyTop = (depth: number): V3 => [0.72, 2.45, -(depth - 1) / 2]

/** Two cells wide, `depth` cells deep log cabin built from modular Kenney pieces. Front faces +z. */
export function Cabin({ position = [0, 0, 0], rotation = 0, scale = 2.2, depth = 2, chimney = true, wreath = true, frontWindow = 'cabin-window-large', children }: CabinProps) {
  const theme = useTheme(s => s.theme)
  const replacement = useMemo(() => theme === 'classic' ? null : themedCabin(theme, depth, chimney).clone(true), [theme, depth, chimney])
  if (replacement) return <group position={position} rotation={[0, rotation, 0]} scale={scale}>
    <primitive object={replacement} dispose={null} />
    {children}
  </group>

  const zs = Array.from({ length: depth }, (_, i) => i - (depth - 1) / 2)
  const front = zs[zs.length - 1]
  const back = zs[0]
  const parts: { n: AssetName; p: V3; r: number; m?: boolean }[] = []
  // front wall: door + window
  parts.push({ n: 'cabin-overhang-door-rotate', p: [-0.5, 0, front], r: 0 })
  parts.push({ n: frontWindow, p: [0.5, 0, front], r: 0 })
  // back wall
  parts.push({ n: 'cabin-wall', p: [-0.5, 0, back], r: Math.PI })
  parts.push({ n: wreath ? 'cabin-wall-wreath' : 'cabin-wall', p: [0.5, 0, back], r: Math.PI })
  // side walls
  zs.forEach((z, i) => {
    parts.push({ n: i % 2 ? 'cabin-window-b' : 'cabin-window-a', p: [0.5, 0, z], r: R })
    parts.push({ n: i % 2 ? 'cabin-window-a' : 'cabin-wall', p: [-0.5, 0, z], r: -R })
  })
  // corners
  parts.push({ n: 'cabin-corner', p: [-0.5, 0, front], r: 0 })
  parts.push({ n: 'cabin-corner', p: [0.5, 0, front], r: R })
  parts.push({ n: 'cabin-corner', p: [0.5, 0, back], r: Math.PI })
  parts.push({ n: 'cabin-corner', p: [-0.5, 0, back], r: -R })
  // roof
  zs.forEach((z, i) => {
    parts.push({ n: chimney && i === 0 ? 'cabin-roof-snow-chimney' : 'cabin-roof-snow', p: [0.5, 1, z], r: 0 })
    parts.push({ n: 'cabin-roof-snow', p: [-0.5, 1, z], r: Math.PI })
  })
  // gables (one half is mirrored so both slopes meet at the ridge)
  parts.push({ n: 'cabin-wall-roof', p: [0.5, 1, front], r: 0 })
  parts.push({ n: 'cabin-wall-roof', p: [-0.5, 1, front], r: 0, m: true })
  parts.push({ n: 'cabin-wall-roof', p: [0.5, 1, back], r: Math.PI, m: true })
  parts.push({ n: 'cabin-wall-roof', p: [-0.5, 1, back], r: Math.PI })

  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {parts.map((pt, i) => (
        <Model key={i} name={pt.n} position={pt.p} rotation={[0, pt.r, 0]} scale={pt.m ? [-1, 1, 1] : 1} />
      ))}
      {children}
    </group>
  )
}
