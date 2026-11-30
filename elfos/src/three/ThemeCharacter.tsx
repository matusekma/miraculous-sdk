import { useMemo, type ReactNode } from 'react'
import { Box3, Vector3 } from 'three'
import { useTheme } from '../store/theme'
import { themedModel } from './themeAssets'

const BOUNDS = {
  elf: new Box3(new Vector3(-.4, 0, -.25), new Vector3(.4, 1.36, .25)),
  dog: new Box3(new Vector3(-40, 0, -18), new Vector3(58, 58, 18)),
}

/** Swap only the drawing; the caller still owns movement, pose and game state. */
export function ThemeCharacter({ kind, children }: { kind: 'elf' | 'dog'; children: ReactNode }) {
  const theme = useTheme(s => s.theme)
  const object = useMemo(() => theme === 'classic' ? null : themedModel(theme, kind === 'elf' ? 'crew-elf' : 'fetch-dog', BOUNDS[kind]).clone(true), [theme, kind])
  return object ? <primitive object={object} dispose={null} /> : <>{children}</>
}
