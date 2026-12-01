import { HolidayModel } from './City'

type V3 = [number, number, number]
function Part({ p, s, color, round = false }: { p: V3; s: V3; color: string; round?: boolean }) {
  return <mesh position={p} scale={s} castShadow>
    {round ? <sphereGeometry args={[1, 16, 12]} /> : <boxGeometry />}
    <meshStandardMaterial color={color} roughness={0.45} metalness={color === '#eebf5c' ? 0.6 : 0} />
  </mesh>
}

/** Santa and his hot-rod sleigh, facing local +Z. */
export function Sleigh() {
  return <group>
    <Part p={[0, 0.65, 0]} s={[2.15, 0.5, 3.3]} color="#b51e39" />
    <Part p={[0, 0.95, -1.5]} s={[2.2, 1.2, 0.25]} color="#c72840" />
    <Part p={[0, 0.95, 1.4]} s={[2.2, 0.8, 0.3]} color="#cf3249" />
    <Part p={[0, 1.48, -1.5]} s={[2.3, 0.12, 0.3]} color="#eebf5c" />
    {[-1, 1].map(side => <group key={side}>
      <Part p={[side * 1.05, 1, 0]} s={[0.18, 0.75, 3.2]} color="#d62b48" />
      <Part p={[side * 1.08, 1.4, 0]} s={[0.13, 0.12, 3.3]} color="#eebf5c" />
      <Part p={[side * 0.95, 0.2, 0.1]} s={[0.13, 0.14, 4.2]} color="#eebf5c" />
      {[-1, 1].map(z => <Part key={z} p={[side * 0.95, 0.4, z]} s={[0.12, 0.5, 0.12]} color="#eebf5c" />)}
      <mesh position={[side * 0.95, 0.67, 2.1]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[0.48, 0.075, 8, 16, Math.PI]} /><meshStandardMaterial color="#eebf5c" metalness={0.6} roughness={0.3} />
      </mesh>
      <Part p={[side * 0.65, 1.42, 0.7]} s={[0.2, 0.22, 0.4]} color="#f6eee3" round />
      <Part p={[side * 0.65, 0.95, 0.9]} s={[0.35, 0.3, 0.6]} color="#202739" />
      <mesh position={[side * 0.65, 1.15, 2.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 3.3, 6]} /><meshStandardMaterial color="#f2c875" />
      </mesh>
      <HolidayModel name="reindeer" position={[side * 0.95, 0, 4.2]} scale={1.35} />
    </group>)}
    {/* Coat, fur trim, belt, face and a silhouette-readable Santa hat. */}
    <Part p={[0, 1.65, 0]} s={[0.72, 0.8, 0.56]} color="#ed334b" round />
    <Part p={[0, 1.14, 0.15]} s={[1.4, 0.18, 1]} color="#fff1e6" />
    <Part p={[0, 1.4, 0.51]} s={[1.1, 0.16, 0.1]} color="#272331" />
    <Part p={[0, 1.4, 0.58]} s={[0.25, 0.23, 0.1]} color="#eebf5c" />
    <Part p={[0, 2.53, 0.15]} s={[0.44, 0.45, 0.42]} color="#f6c0a0" round />
    <Part p={[0, 2.3, 0.44]} s={[0.48, 0.43, 0.25]} color="#fff6e7" round />
    <Part p={[0, 2.55, 0.59]} s={[0.14, 0.14, 0.13]} color="#f09b85" round />
    <Part p={[0, 2.87, 0.13]} s={[0.53, 0.12, 0.49]} color="#fff6e7" round />
    <mesh position={[0.08, 3.22, 0.13]} rotation={[0, 0, -0.2]} castShadow>
      <coneGeometry args={[0.46, 0.85, 16]} /><meshStandardMaterial color="#ef3347" />
    </mesh>
    <Part p={[0.19, 3.66, 0.13]} s={[0.16, 0.16, 0.16]} color="#fff6e7" round />
    <Part p={[0, 1.6, -1.03]} s={[0.74, 0.8, 0.6]} color="#926045" round />
    <HolidayModel name="present-a-cube" position={[-0.6, 1.3, -1.2]} scale={0.7} />
    <HolidayModel name="present-b-cube" position={[0.6, 1.3, -1.2]} scale={0.65} />
  </group>
}

export function Car({ color }: { color: string }) {
  return <group>
    <Part p={[0, 0.7, 0]} s={[1.85, 0.85, 3.7]} color={color} />
    <Part p={[0, 1.35, -0.15]} s={[1.65, 0.65, 1.95]} color="#243c51" />
    <Part p={[0, 1.72, -0.15]} s={[1.8, 0.15, 2.15]} color="#e5eef0" />
    {[-1, 1].flatMap(x => [-1, 1].map(z => <Part key={`${x}${z}`} p={[x * 0.95, 0.38, z * 1.2]} s={[0.16, 0.35, 0.35]} color="#17232c" round />))}
    {[-0.6, 0.6].map(x => <mesh key={x} position={[x, 0.8, 1.87]}><boxGeometry args={[0.4, 0.25, 0.06]} /><meshBasicMaterial color="#fff0b7" /></mesh>)}
  </group>
}
