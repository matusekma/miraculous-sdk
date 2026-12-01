export interface SlideState { index: number | null; count: number | null; adapter: 'reveal' | 'slides' | 'custom' | 'keyboard' }
interface BridgeMessage { source: unknown; origin: string; data: unknown }

/** Only status from the active opaque-origin frame can cross into the host. */
export function readSlideMessage(event: BridgeMessage, source: unknown, channel: string): SlideState | null {
  if (!source || event.source !== source || event.origin !== 'null' || !event.data || typeof event.data !== 'object') return null
  const data = event.data as Record<string, unknown>
  if (data.type !== 'santa-point:state' || data.channel !== channel || typeof data.adapter !== 'string' || !['reveal', 'slides', 'custom', 'keyboard'].includes(data.adapter)) return null
  if (data.count !== null && (!Number.isInteger(data.count) || Number(data.count) < 1 || Number(data.count) > 10000)) return null
  if (data.index !== null && (data.count === null || !Number.isInteger(data.index) || Number(data.index) < 0 || Number(data.index) >= Number(data.count))) return null
  return { index: data.index as number | null, count: data.count as number | null, adapter: data.adapter as SlideState['adapter'] }
}
export function slideLabel(state: SlideState | null, trusted: boolean) {
  if (!trusted) return 'Enable interactive HTML'
  if (state?.count && state.index !== null) return `Slide ${state.index + 1} of ${state.count}`
  if (state?.count) return `${state.count} slides · HTML-controlled`
  return 'HTML-controlled'
}

interface RevealDeck {
  isReady?: () => boolean
  getSlides: () => HTMLElement[]
  getCurrentSlide: () => HTMLElement
  next: () => void
  prev: () => void
}
interface CustomDeck { getState: () => { index: number; count: number }; next: () => void; previous: () => void }

/** Serialized into the sandbox. Keep this function self-contained: no module closures. */
function installPresentationBridge(channel: string) {
  const host = window as typeof window & { Reveal?: RevealDeck; SantaPointPresentation?: CustomDeck }
  const selector = '.slide, [data-slide], .slides section'
  const unknown = (): SlideState => ({ index: null, count: null, adapter: 'keyboard' })
  const reveal = () => {
    const deck = host.Reveal
    return deck && typeof deck.getSlides === 'function' && typeof deck.getCurrentSlide === 'function' && deck.isReady?.() !== false ? deck : null
  }
  const visible = (element: HTMLElement) => {
    const style = getComputedStyle(element)
    return element.getClientRects().length > 0 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
  }
  const state = (): SlideState => {
    const custom = host.SantaPointPresentation
    if (custom?.getState) { const value = custom.getState(); return { index: value.index, count: value.count, adapter: 'custom' } }
    const deck = reveal()
    if (deck) {
      const slides = Array.from(deck.getSlides()), index = slides.indexOf(deck.getCurrentSlide())
      return slides.length ? { index: index < 0 ? null : index, count: slides.length, adapter: 'reveal' } : unknown()
    }
    const counter = document.querySelector('#slide-counter, #slideCounter, .slide-counter, [data-slide-counter]')?.textContent?.match(/(\d+)\s*(?:\/|of)\s*(\d+)/i)
    if (counter && Number(counter[1]) > 0 && Number(counter[1]) <= Number(counter[2])) return { index: Number(counter[1]) - 1, count: Number(counter[2]), adapter: 'keyboard' }
    const slides = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(element => !element.querySelector(selector))
    if (!slides.length) return unknown()
    let index = slides.findIndex(element => element.matches('.active, .current, .present, [aria-current="true"], [aria-current="step"], [aria-current="page"], [aria-hidden="false"]'))
    if (index < 0) {
      const shown = slides.filter(visible)
      if (shown.length === 1) index = slides.indexOf(shown[0])
    }
    return { index: index < 0 ? null : index, count: slides.length, adapter: 'slides' }
  }
  let previous = ''
  const report = () => {
    let current: SlideState
    try { current = state() } catch { current = unknown() }
    const serialized = JSON.stringify(current)
    if (serialized !== previous) {
      previous = serialized
      // Wildcard is necessary for opaque-origin srcdoc. The host verifies source + channel.
      window.parent.postMessage({ type: 'santa-point:state', channel, ...current }, '*')
    }
  }
  window.addEventListener('message', event => {
    const data = event.data
    if (event.source !== window.parent || data?.channel !== channel) return
    if (data.type === 'santa-point:request-state') { previous = ''; report(); return }
    if (data.type !== 'santa-point:navigate' || ![-1, 1].includes(data.direction)) return
    try {
      const custom = host.SantaPointPresentation, deck = reveal()
      if (custom?.next && custom.previous) {
        if (data.direction === 1) custom.next(); else custom.previous()
      } else if (deck) {
        if (data.direction === 1) deck.next(); else deck.prev()
      }
      else {
        const control = document.querySelector<HTMLElement>(data.direction === 1
          ? '#next, #nextBtn, #nextSlide, #next-slide, .next-slide, [data-slide-next], [aria-label="Next slide"]'
          : '#prev, #prevBtn, #prevSlide, #prev-slide, .prev-slide, [data-slide-prev], [aria-label="Previous slide"]')
        if (control && visible(control)) {
          if (!control.matches(':disabled, [aria-disabled="true"]')) control.click()
        } else {
          const key = data.direction === 1 ? 'ArrowRight' : 'ArrowLeft', code = data.direction === 1 ? 39 : 37
          for (const type of ['keydown', 'keyup']) document.body?.dispatchEvent(new KeyboardEvent(type, { key, code: key, keyCode: code, which: code, bubbles: true, cancelable: true }))
        }
      }
    } catch { /* Unknown formats retain their own in-document controls. */ }
    setTimeout(report, 0)
  })
  document.addEventListener('click', () => setTimeout(report, 0))
  document.addEventListener('keyup', () => setTimeout(report, 0))
  // Detect decks initialized asynchronously, internal controls, and dynamically added slides.
  setInterval(report, 400)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', report, { once: true })
  else report()
}

export function bridgeScript(channel: string) {
  return `<script>(${installPresentationBridge.toString()})(${JSON.stringify(channel).replaceAll('<', '\\u003c')});</script>`
}
