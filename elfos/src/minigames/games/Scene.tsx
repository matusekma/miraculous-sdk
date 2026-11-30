import { Canvas, useThree } from '@react-three/fiber'
import { OrthographicCamera, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react'
import { scenePosition } from '../input'
import * as THREE from 'three'
import { useTheme } from '../../store/theme'
import { ASSET_PALETTES } from '../../themes/assetPalette'
import { themedModel } from '../../three/themeAssets'

function CameraFit() {
  const size = useThree(s => s.size)
  return <OrthographicCamera makeDefault position={[0, 0, 900]} zoom={size.width / 600} near={1} far={2000} />
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady])
  return null
}

export function Scene({ active, children, annotations, onReady, ...events }: Omit<ComponentProps<'div'>, 'children'> & { active: boolean; children: ReactNode; annotations?: ReactNode; onReady?: () => void }) {
  const theme = useTheme(s => s.theme)
  const [ready, setReady] = useState(false)
  const loaded = useMemo(() => () => { setReady(true); onReady?.() }, [onReady])
  return <div {...events} className="mg-scene" tabIndex={0} role="group">
    {active && <Canvas orthographic frameloop="demand" dpr={theme === 'pixel' ? .7 : [1, 1.5]} camera={{ position: [0, 0, 900], near: 1, far: 2000 }} gl={{ antialias: true }}>
      <color attach="background" args={[theme === 'classic' ? '#172e40' : ASSET_PALETTES[theme].sky]} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[-250, 400, 600]} intensity={2.4} color="#ffe4b4" />
      <directionalLight position={[300, -100, 300]} intensity={0.7} color="#9ad9f2" />
      <CameraFit />
      <Suspense fallback={null}>{children}<Ready onReady={loaded} /></Suspense>
    </Canvas>}
    <div className="mg-scene-annotations" aria-hidden>{annotations}</div>
    {active && !ready && <span className="mg-scene-loading" role="status">Loading the snowy scene…</span>}
  </div>
}

export function HolidayModel({ name, ...props }: Omit<ComponentProps<'group'>, 'children'> & { name: 'tree-snow-a' | 'cabin-fence' | 'lantern' | 'wreath-decorated' | 'sock-red-cane' | 'cabin-wall' | 'cabin-door-rotate' | 'cabin-overhang-door-rotate' | 'snow-pile' }) {
  const theme = useTheme(s => s.theme)
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/holiday/${name}.glb`)
  const clone = useMemo(() => theme === 'classic' ? scene.clone(true) : themedModel(theme, name, new THREE.Box3().setFromObject(scene)).clone(true), [scene, theme, name])
  return <group {...props} dispose={null}><primitive object={clone} /></group>
}

export function Block({ x, y, z = 0, size, color, ...props }: Omit<ComponentProps<'mesh'>, 'position' | 'children'> & { x: number; y: number; z?: number; size: [number, number, number]; color: string }) {
  return <mesh {...props} position={scenePosition(x, y, z)}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>
}

export function Ring({ x, y, z = 0, radius, color }: { x: number; y: number; z?: number; radius: number; color: string }) {
  return <mesh position={scenePosition(x, y, z)}><torusGeometry args={[radius, 2, 6, 40]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
}

export function SceneLabel({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <span className="mg-scene-label" style={{ left: `${x / 6}%`, top: `${y / 3.6}%` }}>{children}</span>
}
