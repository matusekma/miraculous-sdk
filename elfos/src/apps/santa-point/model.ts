import { bridgeScript } from './bridge.ts'

export const MAX_PAGES = 30
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_TOTAL_BYTES = 50 * 1024 * 1024
export interface Page { id: string; name: string; html: string; size: number; trusted: boolean }
export interface Deck { pages: Page[]; selected: string | null }
export const emptyDeck = (): Deck => ({ pages: [], selected: null })
type LocalFile = Pick<File, 'name' | 'size' | 'text'>

/** Preflight the whole selection before reading any bytes. No upload or persistence. */
export async function importPages(files: LocalFile[], existing = { count: 0, bytes: 0 }): Promise<Page[]> {
  if (files.length + existing.count > MAX_PAGES) throw new Error('A presentation can contain up to 30 HTML files.')
  for (const file of files) {
    if (!/\.html?$/i.test(file.name)) throw new Error(`“${file.name}” is not an HTML file. Choose .html or .htm files.`)
    if (!Number.isFinite(file.size) || file.size <= 0) throw new Error(`“${file.name}” is empty.`)
    if (file.size > MAX_FILE_BYTES) throw new Error(`“${file.name}” exceeds the 10 MiB file limit.`)
  }
  if (files.reduce((sum, file) => sum + file.size, existing.bytes) > MAX_TOTAL_BYTES) throw new Error('The presentation exceeds the 50 MiB total limit.')
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  const pages: Page[] = []
  for (const file of sorted) {
    let html: string
    try { html = await file.text() } catch { throw new Error(`Could not read “${file.name}”. Choose the file again and check its permissions.`) }
    if (!html.trim()) throw new Error(`“${file.name}” is empty.`)
    pages.push({ id: crypto.randomUUID(), name: file.name, size: file.size, html, trusted: false })
  }
  return pages
}

export type DeckAction =
  | { type: 'import'; pages: Page[]; append: boolean }
  | { type: 'select'; id: string }
  | { type: 'navigate' | 'move'; direction: -1 | 1 }
  | { type: 'remove' }
  | { type: 'trust'; enabled: boolean }

export function deckReducer(deck: Deck, action: DeckAction): Deck {
  if (action.type === 'import') {
    if (!action.pages.length) return deck
    return { pages: action.append ? [...deck.pages, ...action.pages] : action.pages, selected: action.pages[0].id }
  }
  if (action.type === 'select') return deck.pages.some(p => p.id === action.id) ? { ...deck, selected: action.id } : deck
  const index = deck.pages.findIndex(p => p.id === deck.selected)
  if (index < 0) return deck
  if (action.type === 'trust') return { ...deck, pages: deck.pages.map(p => p.id === deck.selected ? { ...p, trusted: action.enabled } : p) }
  if (action.type === 'remove') {
    const pages = deck.pages.filter(p => p.id !== deck.selected)
    return { pages, selected: pages[Math.min(index, pages.length - 1)]?.id ?? null }
  }
  const next = index + action.direction
  if (next < 0 || next >= deck.pages.length) return deck
  if (action.type === 'navigate') return { ...deck, selected: deck.pages[next].id }
  const pages = [...deck.pages]
  ;[pages[index], pages[next]] = [pages[next], pages[index]]
  return { ...deck, pages }
}

// Never add allow-same-origin, even when a user explicitly trusts their file.
export const frameSandbox = (trusted: boolean) => trusted ? 'allow-scripts' : ''
export function buildDocument(html: string, trusted: boolean, channel?: string) {
  const sources = trusted ? 'https: data: blob:' : 'data: blob:'
  const policy = [
    "default-src 'none'",
    `script-src ${trusted ? "'unsafe-inline' 'unsafe-eval' https: blob:" : "'none'"}`,
    `style-src 'unsafe-inline' ${trusted ? 'https:' : ''}`,
    `img-src ${sources}`, `font-src ${sources}`, `media-src ${sources}`,
    `connect-src ${trusted ? 'https:' : "'none'"}`,
    "object-src 'none'", "frame-src 'none'", "worker-src 'none'", "form-action 'none'",
    `base-uri ${trusted ? 'https:' : "'none'"}`,
  ].join('; ')
  // A later CSP in imported markup can only further restrict this policy, not relax it.
  // Parse exclusively inside the sandbox; never insert/parse imported markup in the host DOM.
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">${trusted && channel ? bridgeScript(channel) : ''}${html}`
}
