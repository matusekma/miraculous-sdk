import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { bridgeScript, readSlideMessage, slideLabel } from '../src/apps/santa-point/bridge.ts'
import { buildDocument } from '../src/apps/santa-point/model.ts'

const channel = 'test-session'
const source = {}
const message = (state: object = { index: 0, count: 3, adapter: 'slides' }) => ({ source, origin: 'null', data: { type: 'santa-point:state', channel, ...state } })

test('slide reports require the active iframe, opaque origin, session and bounded numbers', () => {
  assert.deepEqual(readSlideMessage(message(), source, channel), { index: 0, count: 3, adapter: 'slides' })
  for (const event of [
    { ...message(), source: {} }, { ...message(), origin: 'https://other.example' },
    { ...message(), data: { ...message().data, channel: 'old-document' } },
    message({ index: -1, count: 3, adapter: 'slides' }), message({ index: 3, count: 3, adapter: 'slides' }),
    message({ index: 0, count: 1e9, adapter: 'slides' }), message({ index: 0.5, count: 3, adapter: 'slides' }),
    message({ index: 0, count: 3, adapter: 'open_app' }), message({ index: 0, count: 3, adapter: {} }), message({ index: 0, count: null, adapter: 'keyboard' }),
  ]) assert.equal(readSlideMessage(event, source, channel), null)
})

test('unknown dynamic HTML is never reported as one slide or one of the file count', () => {
  assert.equal(slideLabel(null, true), 'HTML-controlled')
  assert.equal(slideLabel({ index: null, count: null, adapter: 'keyboard' }, true), 'HTML-controlled')
  assert.equal(slideLabel({ index: 2, count: 9, adapter: 'slides' }, true), 'Slide 3 of 9')
  assert.equal(slideLabel(null, false), 'Enable interactive HTML')
})

function frameRuntime(reveal?: object, slides: object[] = []) {
  const sent: unknown[] = [], keys: unknown[] = []
  const handlers: Record<string, (event: unknown) => void> = {}
  const parent = { postMessage: (data: unknown) => sent.push(JSON.parse(JSON.stringify(data))) }
  const body = { dispatchEvent: (event: unknown) => { keys.push(event); return true } }
  const window = { parent, Reveal: reveal, addEventListener: (name: string, fn: (event: unknown) => void) => { handlers[name] = fn } }
  const document = { readyState: 'complete', body, activeElement: body, addEventListener: () => {}, querySelector: () => null, querySelectorAll: () => slides }
  const script = bridgeScript(channel).replace(/^<script>/, '').replace(/<\/script>$/, '')
  runInNewContext(script, { window, document, parent, getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1' }), setTimeout: (fn: () => void) => fn(), setInterval: () => 1, KeyboardEvent: class { constructor(type: string, options: object) { Object.assign(this, { type }, options) } } })
  return { sent, keys, command: (direction: number, sender = parent) => handlers.message({ source: sender, data: { type: 'santa-point:navigate', channel, direction } }) }
}

test('one HTML document reports its actual Reveal slides and navigates via the deck API', () => {
  let current = 0
  const slides = [{}, {}, {}]
  const frame = frameRuntime({ isReady: () => true, getSlides: () => slides, getCurrentSlide: () => slides[current], next: () => { current = Math.min(2, current + 1) }, prev: () => { current = Math.max(0, current - 1) } })
  assert.deepEqual(frame.sent.at(-1), message({ index: 0, count: 3, adapter: 'reveal' }).data)
  frame.command(1)
  assert.equal(current, 1)
  assert.deepEqual(frame.sent.at(-1), message({ index: 1, count: 3, adapter: 'reveal' }).data)
  frame.command(-1)
  assert.equal(current, 0)
  frame.command(1, {} as never)
  frame.command(99)
  assert.equal(current, 0)
})

test('ordinary active slide markup is counted; unsupported decks receive arrow events', () => {
  const slides = [0, 1, 2].map(i => ({ querySelector: () => null, matches: () => i === 1, getClientRects: () => i === 1 ? [{}] : [], getBoundingClientRect: () => ({ width: 1280, height: 720 }) }))
  const frame = frameRuntime(undefined, slides)
  assert.deepEqual(frame.sent.at(-1), message({ index: 1, count: 3, adapter: 'slides' }).data)
  frame.command(1)
  assert.equal((frame.keys[0] as { key: string }).key, 'ArrowRight')
  assert.equal((frame.keys[0] as { keyCode: number }).keyCode, 39)
  const unknown = frameRuntime()
  assert.deepEqual(unknown.sent.at(-1), message({ index: null, count: null, adapter: 'keyboard' }).data)
})

test('the bridge is injected only into trusted HTML and escapes its channel inside script markup', () => {
  const html = '<main>Deck</main><script>startPresentation()</script>'
  assert.ok(!buildDocument(html, false, channel).includes('santa-point:navigate'))
  assert.ok(buildDocument(html, true, channel).includes('santa-point:navigate'))
  assert.ok(buildDocument(html, true, channel).indexOf('santa-point:navigate') < buildDocument(html, true, channel).indexOf(html))
  assert.equal((bridgeScript('</script><script>bad()').match(/<\/script>/g) ?? []).length, 1)
})
