import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildDocument, deckReducer, emptyDeck, importPages, MAX_FILE_BYTES, MAX_TOTAL_BYTES, MAX_PAGES, frameSandbox, type Page } from '../src/apps/santa-point/model.ts'

const file = (name: string, html = '<h1>Hello</h1>') => ({ name, size: Buffer.byteLength(html), text: async () => html })
const pages: Page[] = ['one', 'two', 'three'].map(id => ({ id, name: `${id}.html`, html: `<h1>${id}</h1>`, size: 12, trusted: false }))

test('Santa Point is a separate ElfOS window with minimize, restore, maximize and close', async () => {
  const { useOS } = await import('../src/store/os.ts')
  const os = () => useOS.getState()
  os().open('santa-point')
  assert.equal(os().windows['santa-point']?.id, 'santa-point')
  os().toggleMax('santa-point'); os().minimize('santa-point')
  assert.equal(os().windows['santa-point']?.minimized, true)
  os().open('santa-point')
  assert.equal(os().windows['santa-point']?.minimized, false)
  assert.equal(os().windows['santa-point']?.maximized, true)
  os().close('santa-point')
  assert.equal(os().windows['santa-point'], undefined)
})

test('imports arbitrary full HTML documents and fragments in natural filename order', async () => {
  const full = '<!doctype html><html><head><style>h1{color:red}</style></head><body><h1>Deck</h1></body></html>'
  const imported = await importPages([file('10-last.HTML'), file('2-middle.htm', full), file('1-first.html', '<p>Fragment</p>')])
  assert.deepEqual(imported.map(p => p.name), ['1-first.html', '2-middle.htm', '10-last.HTML'])
  assert.equal(imported[1].html, full)
  assert.equal(new Set(imported.map(p => p.id)).size, 3)
  assert.ok(imported.every(p => !p.trusted))
})

test('validates the whole selection before reading and enforces file/deck limits', async () => {
  let reads = 0
  const read = { name: 'valid.html', size: 30, text: async () => { reads++; return '<h1>ok</h1>' } }
  await assert.rejects(importPages([read, file('not-html.txt')]), /HTML/i)
  assert.equal(reads, 0)
  await assert.rejects(importPages([{ ...read, size: MAX_FILE_BYTES + 1 }]), /10 MiB/)
  await assert.rejects(importPages([read], { count: MAX_PAGES, bytes: 0 }), /30/)
  await assert.rejects(importPages([read], { count: 0, bytes: MAX_TOTAL_BYTES }), /50 MiB/)
  await assert.rejects(importPages([file('empty.html', '')]), /empty/i)
})

test('read failures are actionable and do not produce a partial import', async () => {
  await assert.rejects(importPages([file('first.html'), { ...file('denied.html'), text: async () => { throw new Error('denied') } }]), /Could not read.*denied.html/)
  await assert.rejects(importPages([file('blank.html', '  \n  ')]), /empty/i)
})

test('selection, add, reordering and removal keep a valid selected page without mutation', () => {
  const initial = deckReducer(emptyDeck(), { type: 'import', pages, append: false })
  const selected = deckReducer(initial, { type: 'select', id: 'two' })
  const moved = deckReducer(selected, { type: 'move', direction: -1 })
  assert.deepEqual(moved.pages.map(p => p.id), ['two', 'one', 'three'])
  assert.equal(moved.selected, 'two')
  assert.deepEqual(initial.pages.map(p => p.id), ['one', 'two', 'three'])
  assert.equal(deckReducer(moved, { type: 'move', direction: -1 }), moved)
  assert.equal(deckReducer(moved, { type: 'select', id: 'unknown' }), moved)
  const removed = deckReducer(moved, { type: 'remove' })
  assert.equal(removed.selected, 'one')
  const last = deckReducer(deckReducer(removed, { type: 'remove' }), { type: 'remove' })
  assert.deepEqual(last, emptyDeck())
  const added = deckReducer(selected, { type: 'import', pages: [{ ...pages[0], id: 'four' }], append: true })
  assert.equal(added.pages.length, 4)
  assert.equal(added.selected, 'four')
})

test('navigation clamps at deck edges and trust is scoped to the selected file', () => {
  const deck = deckReducer(emptyDeck(), { type: 'import', pages, append: false })
  assert.equal(deckReducer(deck, { type: 'navigate', direction: -1 }), deck)
  const next = deckReducer(deck, { type: 'navigate', direction: 1 })
  const trusted = deckReducer(next, { type: 'trust', enabled: true })
  assert.deepEqual(trusted.pages.map(p => p.trusted), [false, true, false])
  const replaced = deckReducer(trusted, { type: 'import', pages: [pages[0]], append: false })
  assert.equal(replaced.pages[0].trusted, false)
})

test('safe and trusted frames remain opaque origins; restrictive CSP precedes user markup', () => {
  const html = '<meta http-equiv="Content-Security-Policy" content="default-src *"><script>parent.document.body.innerHTML="bad"</script>'
  const safe = buildDocument(html, false), trusted = buildDocument(html, true)
  assert.equal(frameSandbox(false), '')
  assert.equal(frameSandbox(true), 'allow-scripts')
  assert.ok(safe.indexOf("default-src 'none'") < safe.indexOf(html))
  assert.ok(safe.includes("script-src 'none'"))
  assert.ok(trusted.includes("script-src 'unsafe-inline'"))
  for (const doc of [safe, trusted]) {
    assert.ok(doc.includes("object-src 'none'"))
    assert.ok(doc.includes("form-action 'none'"))
    assert.ok(doc.includes("frame-src 'none'"))
  }
})
