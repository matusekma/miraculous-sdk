import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const furniture = new URL('../public/models/kenney-furniture/', import.meta.url)

test('the minigame furniture subset has two complete GLBs and its CC0 license', () => {
  assert.deepEqual(readdirSync(furniture).sort(), ['LICENSE-Kenney-CC0.txt', 'hoodLarge.glb', 'kitchenStove.glb'])
  const license = readFileSync(new URL('LICENSE-Kenney-CC0.txt', furniture), 'utf8')
  assert.match(license, /Furniture Kit \(2\.0\)/)
  assert.match(license, /Kenney/)
  assert.match(license, /Creative Commons Zero, CC0/)
  for (const name of ['hoodLarge', 'kitchenStove']) {
    const file = readFileSync(new URL(`${name}.glb`, furniture))
    assert.equal(file.toString('ascii', 0, 4), 'glTF')
    assert.equal(file.readUInt32LE(4), 2)
    assert.equal(file.readUInt32LE(8), file.length)
    assert.equal(file.toString('ascii', 16, 20), 'JSON')
    const model = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
    assert.ok(model.meshes.length > 0)
    assert.ok(model.buffers.every((buffer: { uri?: string }) => !buffer.uri))
    assert.equal(model.images?.length ?? 0, 0)
    if (name === 'kitchenStove') assert.ok(model.nodes.some((node: { name: string }) => node.name === 'door'))
  }
})
