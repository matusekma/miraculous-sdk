import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ASSET_PALETTES, type AssetTheme } from '../themes/assetPalette'

/* Original procedural asset packs. Cache shared, merged geometry per asset/theme,
   not per instance. Model instances must use dispose={null}; this bounded cache
   owns their GPU resources for the application's lifetime. */
const cache = new Map<string, THREE.Group>()
type V3 = [number, number, number]

class Builder {
  private parts = new Map<string, THREE.BufferGeometry[]>()
  private theme: AssetTheme
  constructor(theme: AssetTheme) { this.theme = theme }

  add(geometry: THREE.BufferGeometry, color: string, position: V3, rotation: V3 = [0, 0, 0]) {
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(1, 1, 1)))
    const parts = this.parts.get(color) ?? []
    parts.push(geometry)
    this.parts.set(color, parts)
  }
  box(size: V3, position: V3, color: string) { this.add(new THREE.BoxGeometry(...size), color, position) }
  cylinder(radius: number, height: number, position: V3, color: string, rotation: V3 = [0, 0, 0]) {
    this.add(new THREE.CylinderGeometry(radius, radius, height, this.theme === 'pixel' ? 4 : 12), color, position, rotation)
  }
  sphere(radius: number, position: V3, color: string) {
    this.add(this.theme === 'pixel' ? new THREE.BoxGeometry(radius * 1.6, radius * 1.6, radius * 1.6) : new THREE.SphereGeometry(radius, 12, 8), color, position)
  }
  ring(radius: number, position: V3, color: string) { this.add(new THREE.TorusGeometry(radius, radius * .15, 6, 16), color, position) }
  studs(width: number, depth: number, y: number, color: string) {
    for (let x = -.5 * width + .2; x < width / 2; x += .4) {
      for (let z = -.5 * depth + .2; z < depth / 2; z += .4) this.cylinder(.105, .09, [x, y, z], color)
    }
  }
  finish(name: string) {
    const group = new THREE.Group()
    group.name = name
    this.parts.forEach((parts, color) => {
      const geometry = mergeGeometries(parts)
      parts.forEach(part => part.dispose())
      if (!geometry) return
      const palette = ASSET_PALETTES[this.theme]
      const material = new THREE.MeshStandardMaterial({
        color, roughness: this.theme === 'lego' ? .3 : this.theme === 'abyss' ? .45 : .75,
        metalness: this.theme === 'abyss' ? .45 : 0,
        emissive: color === palette.glass ? color : '#000000', emissiveIntensity: .35,
        flatShading: this.theme === 'pixel',
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    })
    return group
  }
}

function tree(b: Builder, theme: AssetTheme) {
  const p = ASSET_PALETTES[theme]
  if (theme === 'abyss') {
    // Branching kelp, with luminous air bladders instead of snow-covered firs.
    b.cylinder(.08, 1.9, [0, .95, 0], p.trim)
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1
      b.add(new THREE.BoxGeometry(.14, .9, .12), p.body, [side * .25, .55 + i * .27, 0], [0, 0, -side * .6])
      b.sphere(.12, [side * .46, .9 + i * .27, 0], p.glass)
    }
  } else if (theme === 'sap') {
    b.box([.75, .23, .75], [0, .115, 0], p.body)
    b.cylinder(.06, 1.1, [0, .7, 0], p.trim)
    b.sphere(.5, [0, 1.45, 0], '#509b88')
    b.sphere(.35, [.23, 1.75, 0], '#70b69b')
  } else {
    b.box([.2, .5, .2], [0, .25, 0], theme === 'lego' ? '#75452c' : p.trim)
    for (let i = 0; i < 4; i++) {
      const width = 1.3 - i * .28
      b.box([width, .28, width], [0, .6 + i * .3, 0], theme === 'lego' ? '#168348' : i % 2 ? p.glass : '#459b87')
      if (theme === 'lego') b.studs(width, width, .78 + i * .3, '#168348')
    }
    b.box([.16, .16, .16], [0, 1.82, 0], p.accent)
  }
}

function cargo(b: Builder, theme: AssetTheme) {
  const p = ASSET_PALETTES[theme]
  if (theme === 'abyss') {
    b.sphere(.46, [0, .5, 0], p.accent)
    b.cylinder(.32, .2, [0, .9, 0], p.trim)
    b.ring(.22, [0, .5, .42], p.trim)
    b.sphere(.18, [0, .5, .44], p.glass)
  } else {
    b.box([.85, .7, .7], [0, .35, 0], p.body)
    b.box([.95, .12, .8], [0, .76, 0], p.trim)
    if (theme === 'lego') b.studs(.85, .7, .87, p.trim)
    else if (theme === 'sap') {
      b.box([.38, .25, .015], [0, .4, .36], p.trim)
      for (let x = -.13; x < .15; x += .05) b.box([.015, .14, .02], [x, .4, .38], p.body)
    } else {
      b.box([.13, .7, .73], [0, .35, 0], p.accent)
      b.box([.86, .13, .72], [0, .4, 0], p.accent)
    }
  }
}

function vehicle(b: Builder, theme: AssetTheme, train: boolean) {
  const p = ASSET_PALETTES[theme]
  if (theme === 'abyss') {
    b.add(new THREE.CylinderGeometry(.36, .36, 1.25, 16), p.accent, [0, .5, 0], [Math.PI / 2, 0, 0])
    b.sphere(.36, [0, .5, .6], p.body)
    b.sphere(.34, [0, .5, -.6], p.body)
    b.ring(.2, [0, .5, .9], p.accent)
    b.sphere(.17, [0, .5, .88], p.glass)
    b.cylinder(.1, .4, [0, .98, 0], p.accent)
    b.box([.8, .07, .35], [0, .4, -.6], p.trim)
  } else {
    b.box([.8, .25, 1.8], [0, .32, 0], p.trim)
    b.box([.75, .6, train ? 1 : .7], [0, .73, -.35], p.body)
    b.box([.64, .28, .04], [0, .83, train ? .17 : .02], p.glass)
    b.box([.9, .1, train ? 1.15 : .85], [0, 1.08, -.35], p.accent)
    b.box([.65, .18, .55], [0, .52, .55], p.body)
    if (theme === 'lego') b.studs(.8, .7, 1.2, p.accent)
    for (const x of [-.4, .4]) for (const z of [-.65, .65]) {
      if (theme === 'pixel') b.box([.2, .28, .28], [x, .18, z], p.accent)
      else b.cylinder(.19, .13, [x, .18, z], theme === 'lego' ? '#182b43' : p.trim, [0, 0, Math.PI / 2])
    }
  }
}

function figure(b: Builder, theme: AssetTheme, animal: boolean, antlers = true) {
  const p = ASSET_PALETTES[theme]
  if (animal) {
    b.box([.6, .35, .9], [0, .55, 0], p.body)
    for (const x of [-.24, .24]) for (const z of [-.32, .32]) {
      if (theme === 'abyss') b.cylinder(.13, .3, [x, .3, z], p.accent, [Math.PI / 2, 0, 0])
      else b.box([.1, .42, .13], [x, .21, z], p.trim)
    }
    b.box([.25, .32, .25], [0, .83, .4], p.body)
    b.box([.34, .25, .35], [0, 1.02, .5], theme === 'lego' ? p.accent : p.body)
    b.sphere(.08, [0, 1.03, .7], p.glass)
    if (!antlers) for (const x of [-.2, .2]) b.box([.1, .3, .2], [x, 1.1, .45], p.trim)
    if (antlers && theme !== 'abyss') for (const x of [-.14, .14]) {
      b.box([.07, .4, .07], [x, 1.3, .47], p.trim)
      b.box([.17, .07, .07], [x, 1.43, .47], p.trim)
    }
  } else {
    b.box([.5, .55, .3], [0, .75, 0], p.body)
    for (const x of [-.15, .15]) b.box([.18, .5, .25], [x, .25, 0], p.trim)
    for (const x of [-.34, .34]) b.box([.16, .55, .23], [x, .75, 0], p.body)
    if (theme === 'lego') { b.cylinder(.22, .34, [0, 1.2, 0], p.accent); b.cylinder(.1, .08, [0, 1.4, 0], p.accent) }
    else b.sphere(.27, [0, 1.23, 0], theme === 'abyss' ? p.accent : p.body)
    b.box([.3, .12, .04], [0, 1.25, .25], p.glass)
    if (theme === 'abyss') b.ring(.2, [0, 1.23, .23], p.trim)
  }
}

/** Whole cabins are replaced, not merely recolored modular log walls. */
export function themedCabin(theme: AssetTheme, depth: number, chimney: boolean): THREE.Group {
  const key = `${theme}:cabin:${depth}:${chimney}`
  const cached = cache.get(key)
  if (cached) return cached
  const b = new Builder(theme), p = ASSET_PALETTES[theme]
  const front = depth / 2
  b.box([2.3, .18, depth + .35], [0, .09, 0], p.trim)
  if (theme === 'abyss') {
    b.add(new THREE.CylinderGeometry(.95, 1, 1.3, 16), p.body, [0, .8, 0])
    b.add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), p.accent, [0, 1.45, 0])
    for (const x of [-.53, .53]) {
      b.ring(.25, [x, 1, .82], p.accent)
      b.sphere(.2, [x, 1, .84], p.glass)
    }
    b.box([.5, .8, .3], [0, .5, 1], p.trim)
    b.ring(.19, [0, .6, 1.17], p.accent)
    // Service tanks retain the original footprint for deeper buildings.
    if (depth > 1) for (const x of [-.82, .82]) b.cylinder(.25, 1.7, [x, .95, -.55], p.accent)
  } else if (theme === 'sap') {
    b.box([2, 1.8, depth], [0, 1, 0], p.body)
    b.box([2.2, .16, depth + .2], [0, 1.98, 0], p.trim)
    for (const x of [-.65, 0, .65]) for (const y of [.65, 1.4]) b.box([.45, .47, .025], [x, y, front + .02], p.glass)
    for (const x of [-1.01, 1.01]) b.box([.025, 1.15, depth * .7], [x, 1.1, 0], p.glass)
    b.box([.5, .12, .5], [0, 2.12, 0], p.accent)
    b.box([.7, .15, .4], [0, .25, front + .18], p.trim)
  } else {
    const layers = theme === 'lego' ? 5 : 4
    for (let i = 0; i < layers; i++) {
      b.box([2, 1.4 / layers - .015, depth], [0, .2 + (i + .5) * 1.4 / layers, 0], theme === 'lego' ? (i % 2 ? p.accent : p.body) : p.body)
    }
    for (let i = 0; i < 4; i++) b.box([2.4 - i * .5, .18, depth + .3], [0, 1.65 + i * .18, 0], p.trim)
    for (const x of [-.55, .55]) {
      b.box([.5, .58, .06], [x, .95, front + .04], p.trim)
      b.box([.34, .4, .07], [x, .97, front + .08], p.glass)
    }
    b.box([.32, .65, .08], [0, .5, front + .06], p.accent)
    if (theme === 'lego') b.studs(.9, depth + .3, 2.33, p.trim)
  }
  if (chimney) b.cylinder(.16, .65, [.72, 2.12, -(depth - 1) / 2], p.trim)
  const group = b.finish(`asset:${key}`)
  cache.set(key, group)
  return group
}

/** Fit replacement geometry to the source bounds so every existing transform,
 * placement, pointer target and gameplay coordinate keeps its original meaning. */
export function themedModel(theme: AssetTheme, name: string, bounds: THREE.Box3): THREE.Group {
  const key = `${theme}:${name}`
  const cached = cache.get(key)
  if (cached) return cached
  const b = new Builder(theme), p = ASSET_PALETTES[theme]
  if (name.startsWith('tree')) tree(b, theme)
  else if (name.startsWith('present')) cargo(b, theme)
  else if (name.startsWith('sled') || name.startsWith('train-')) vehicle(b, theme, name.startsWith('train-'))
  else if (name === 'reindeer' || name === 'fetch-dog') figure(b, theme, true, name === 'reindeer')
  else if (/snowman|nutcracker|gingerbread|crew-elf/.test(name)) figure(b, theme, false)
  else if (/rock|snow-|floor/.test(name)) {
    if (theme === 'lego') { b.box([1.2, .18, 1], [0, .09, 0], '#43934f'); b.studs(1.2, 1, .22, '#43934f') }
    else if (theme === 'pixel') { b.box([1.2, .3, .8], [0, .15, 0], p.body); b.box([.8, .25, .65], [.1, .4, 0], p.trim) }
    else { b.sphere(.5, [0, .2, 0], p.ground); b.sphere(.3, [.35, .12, 0], p.trim); if (theme === 'abyss') for (let i = 0; i < 3; i++) b.cylinder(.06, .5 + i * .15, [i * .16, .45, 0], p.glass) }
  } else if (name.includes('rail')) {
    for (const x of [-.3, .3]) b.box([.08, .07, 1.2], [x, .08, 0], p.accent)
    for (const z of [-.4, 0, .4]) b.box([.9, .07, .13], [0, .03, z], p.trim)
  } else if (name.includes('fence') || name === 'bench') {
    for (const x of [-.45, .45]) b.box([.12, .8, .12], [x, .4, 0], p.trim)
    for (const y of [.25, .6]) b.box([1.1, .12, .12], [0, y, 0], p.accent)
    if (name === 'bench') b.box([1.1, .1, .5], [0, .3, .2], p.body)
  } else if (name.includes('lantern') || name.includes('cane') || name === 'festivus-pole') {
    b.cylinder(.06, 1.2, [0, .6, 0], p.trim)
    if (theme === 'abyss') { b.sphere(.25, [0, 1.35, 0], p.glass); b.ring(.3, [0, 1.35, 0], p.accent) }
    else { b.box([.4, .3, .4], [0, 1.3, 0], p.glass); b.box([.55, .1, .55], [0, 1.5, 0], p.body) }
    b.box([.35, .12, .35], [0, .06, 0], p.body)
  } else if (name.includes('lights')) {
    b.box([1, .06, .06], [0, 0, 0], p.trim)
    for (let i = 0; i < 5; i++) b.sphere(.07, [-.4 + i * .2, -.08, 0], i % 2 ? p.accent : p.glass)
  } else if (name.includes('wreath') || name.includes('sock')) {
    if (theme === 'pixel' || theme === 'lego') { b.box([.7, .7, .1], [0, .4, 0], p.body); b.box([.4, .4, .15], [0, .4, 0], p.accent) }
    else { b.ring(.3, [0, .4, 0], p.accent); b.sphere(.16, [0, .4, 0], p.glass) }
  } else {
    // Modular walls/roofs used by the obstacle scenes share the pack's language.
    b.box([1, 1, .2], [0, .5, 0], p.body)
    b.box([1.05, .13, .3], [0, 1, 0], p.trim)
    if (theme === 'lego') b.studs(1, .4, 1.1, p.accent)
    else if (theme === 'abyss') { b.ring(.25, [0, .55, .14], p.accent); b.sphere(.19, [0, .55, .14], p.glass) }
    else b.box([.55, .5, .04], [0, .58, .13], p.glass)
  }
  const group = b.finish(`asset:${key}`)
  if (name === 'fetch-dog') group.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.rotateY(Math.PI / 2) })
  const source = new THREE.Box3().setFromObject(group)
  const size = bounds.getSize(new THREE.Vector3()), generatedSize = source.getSize(new THREE.Vector3())
  const scale = new THREE.Vector3(size.x / generatedSize.x, size.y / generatedSize.y, size.z / generatedSize.z)
  const offset = bounds.min.clone().sub(source.min.clone().multiply(scale))
  const matrix = new THREE.Matrix4().compose(offset, new THREE.Quaternion(), scale)
  group.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.applyMatrix4(matrix) })
  cache.set(key, group)
  return group
}
