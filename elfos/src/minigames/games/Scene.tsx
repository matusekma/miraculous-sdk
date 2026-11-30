import { Canvas, useThree } from '@react-three/fiber'
import { OrthographicCamera, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react'
import { Mesh, MeshStandardMaterial } from 'three'
import * as THREE from 'three'
import { useTheme } from '../../store/theme'
import { ASSET_PALETTES } from '../../themes/assetPalette'
import { themedModel } from '../../three/themeAssets'
import { scenePosition } from '../input'

function CameraFit() {
  const size = useThree(s => s.size)
  return <OrthographicCamera makeDefault position={[0, 0, 900]} zoom={size.width / 600} near={1} far={2000} />
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady])
  return null
}

export function Scene({ active, children, annotations, onReady, outdoors = false, ...events }: Omit<ComponentProps<'div'>, 'children'> & { active: boolean; children: ReactNode; annotations?: ReactNode; onReady?: () => void; outdoors?: boolean }) {
  const theme = useTheme(s => s.theme)
  const [ready, setReady] = useState(false)
  const loaded = useMemo(() => () => { setReady(true); onReady?.() }, [onReady])
  return <div {...events} className="mg-scene" tabIndex={0} role="group">
    {active && <Canvas shadows orthographic frameloop="demand" dpr={theme === 'pixel' ? .7 : [1, 1.25]} camera={{ position: [0, 0, 900], near: 1, far: 2000 }} gl={{ antialias: true }}>
      <color attach="background" args={[theme === 'classic' ? '#172e40' : ASSET_PALETTES[theme].sky]} />
      <ambientLight intensity={0.8} />
      <directionalLight castShadow position={[-250, 400, 600]} intensity={1.8} color={outdoors ? '#d4eef8' : '#ffdfab'} shadow-mapSize={[512, 512]} shadow-camera-left={-400} shadow-camera-right={400} shadow-camera-top={400} shadow-camera-bottom={-400} shadow-camera-far={1500} shadow-bias={-.001} />
      <directionalLight position={[300, -100, 300]} intensity={0.9} color="#8bcbdc" />
      <CameraFit />
      <Suspense fallback={null}>{children}<Ready onReady={loaded} /></Suspense>
    </Canvas>}
    <div className="mg-scene-annotations" aria-hidden>{annotations}</div>
    {active && !ready && <span className="mg-scene-loading" role="status">Loading the snowy scene…</span>}
  </div>
}

export function HolidayModel({ name, doorOpening = 0, ...props }: Omit<ComponentProps<'group'>, 'children'> & { name: 'tree-snow-a' | 'tree-snow-b' | 'cabin-fence' | 'lantern' | 'wreath-decorated' | 'sock-red-cane' | 'cabin-wall' | 'cabin-door-rotate' | 'cabin-overhang-door-rotate' | 'snow-pile' | 'cabin-window-a' | 'floor-wood' | 'floor-stone' | 'bench' | 'present-a-cube'; doorOpening?: number }) {
  const theme = useTheme(s => s.theme)
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/holiday/${name}.glb`)
  const clone = useMemo(() => {
    const model = theme === 'classic' ? scene.clone(true) : themedModel(theme, name, new THREE.Box3().setFromObject(scene)).clone(true)
    model.traverse(object => { if (object instanceof Mesh) { object.castShadow = true; object.receiveShadow = true } })
    const door = model.getObjectByName('door')
    if (door) door.rotation.y = -doorOpening * 1.25
    return model
  }, [scene, theme, name, doorOpening])
  return <group {...props} dispose={null}><primitive object={clone} /></group>
}

export function StoveModel({ name, doorOpening = 0, ...props }: Omit<ComponentProps<'group'>, 'children'> & { name: 'kitchenStove' | 'hoodLarge'; doorOpening?: number }) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/kenney-furniture/${name}.glb`)
  const clone = useMemo(() => {
    const model = scene.clone(true)
    model.traverse(object => {
      if (!(object instanceof Mesh)) return
      const tint = (material: MeshStandardMaterial) => {
        const copy = material.clone()
        copy.color.set(material.name === 'wood' ? '#40555d' : '#61747b')
        copy.metalness = .55
        copy.roughness = .48
        return copy
      }
      object.material = Array.isArray(object.material) ? object.material.map(tint) : tint(object.material)
      object.castShadow = true
      object.receiveShadow = true
    })
    const door = model.getObjectByName('door')
    if (door) door.rotation.y = doorOpening
    return model
  }, [scene, doorOpening])
  useEffect(() => () => {
    clone.traverse(object => {
      if (object instanceof Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose()
    })
  }, [clone])
  return <group {...props} dispose={null}><primitive object={clone} /></group>
}

export function CabinEntry({ doorOpening = 0 }: { doorOpening?: number }) {
  return <>
    <HolidayModel name="cabin-wall" position={scenePosition(25, 350, -85)} scale={[250, 350, 100]} />
    <HolidayModel name="cabin-wall" position={scenePosition(575, 350, -85)} scale={[250, 350, 100]} />
    <Block x={300} y={185} z={-35} size={[330, 330, 20]} color="#142733" />
    <HolidayModel name="cabin-door-rotate" position={scenePosition(300, 350, -25)} scale={[330, 330, 80]} doorOpening={doorOpening} />
    <HolidayModel name="cabin-overhang-door-rotate" position={scenePosition(300, 55, -105)} scale={[360, 150, 110]} />
    <HolidayModel name="lantern" position={scenePosition(95, 165, 30)} scale={36} />
    <HolidayModel name="wreath-decorated" position={scenePosition(300, 96, 35)} scale={54} />
    <HolidayModel name="snow-pile" position={scenePosition(75, 355, 35)} scale={[155, 70, 70]} />
    <HolidayModel name="snow-pile" position={scenePosition(535, 355, 35)} scale={[145, 60, 70]} />
    <pointLight position={scenePosition(95, 125, 95)} intensity={8000} distance={270} color="#ffc879" />
  </>
}

export function Block({ x, y, z = 0, size, color, ...props }: Omit<ComponentProps<'mesh'>, 'position' | 'children'> & { x: number; y: number; z?: number; size: [number, number, number]; color: string }) {
  return <mesh castShadow receiveShadow {...props} position={scenePosition(x, y, z)}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>
}

export function Ring({ x, y, z = 0, radius, color }: { x: number; y: number; z?: number; radius: number; color: string }) {
  return <mesh position={scenePosition(x, y, z)}><torusGeometry args={[radius, 2, 6, 40]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
}

export function SceneLabel({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <span className="mg-scene-label" style={{ left: `${x / 6}%`, top: `${y / 3.6}%` }}>{children}</span>
}
