import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { buildDocument, deckReducer, emptyDeck, frameSandbox, importPages, type Page } from './model'
import { readSlideMessage, slideLabel, type SlideState } from './bridge'
import './santa-point.css'

type ScreenMode = 'window' | 'workspace' | 'presentation'
const framePermissions = "camera 'none'; microphone 'none'; geolocation 'none'; fullscreen 'none'; clipboard-read 'none'; clipboard-write 'none'"

const Thumbnail = memo(function Thumbnail({ page }: { page: Page }) {
  const source = useMemo(() => buildDocument(page.html, false), [page.html])
  return <div className="sp-thumbnail" aria-hidden="true"><iframe title={`Thumbnail: ${page.name}`} tabIndex={-1} sandbox="" allow={framePermissions} referrerPolicy="no-referrer" loading="lazy" srcDoc={source} /></div>
})

interface SlideController { navigate: (direction: -1 | 1) => void }
interface SlideReport { documentKey: string; state: SlideState }

function PageStage({ page, documentKey, controller: controllerRef, onReport }: { page: Page; documentKey: string; controller: RefObject<SlideController | null>; onReport: (report: SlideReport) => void }) {
  const frame = useRef<HTMLDivElement>(null)
  const iframe = useRef<HTMLIFrameElement>(null)
  const [channel] = useState(() => crypto.randomUUID())
  const [scale, setScale] = useState(0)
  const source = useMemo(() => buildDocument(page.html, page.trusted, channel), [page.html, page.trusted, channel])
  const requestState = useCallback(() => {
    if (page.trusted) iframe.current?.contentWindow?.postMessage({ type: 'santa-point:request-state', channel }, '*')
  }, [page.trusted, channel])
  useEffect(() => {
    if (!page.trusted) return
    const controls = { navigate: (direction: -1 | 1) => iframe.current?.contentWindow?.postMessage({ type: 'santa-point:navigate', channel, direction }, '*') }
    controllerRef.current = controls
    const receive = (event: MessageEvent) => {
      const state = readSlideMessage(event, iframe.current?.contentWindow, channel)
      if (state) onReport({ documentKey, state })
    }
    window.addEventListener('message', receive)
    requestState()
    return () => {
      window.removeEventListener('message', receive)
      if (controllerRef.current === controls) controllerRef.current = null
    }
  }, [channel, controllerRef, documentKey, onReport, page.trusted, requestState])
  useLayoutEffect(() => {
    const element = frame.current!
    const measure = () => setScale(Math.max(0, Math.min(element.clientWidth / 1280, element.clientHeight / 720)))
    const observer = new ResizeObserver(measure)
    observer.observe(element); measure()
    return () => observer.disconnect()
  }, [])
  return <div className="sp-stage" ref={frame}>
    <div className="sp-slide" style={{ width: 1280 * scale, height: 720 * scale }}>
      <iframe ref={iframe} onLoad={() => { onReport({ documentKey, state: { index: null, count: null, adapter: 'keyboard' } }); requestState() }} className="sp-page-frame" title={`Presentation: ${page.name}`} sandbox={frameSandbox(page.trusted)} allow={framePermissions} referrerPolicy="no-referrer" srcDoc={source} style={{ transform: `scale(${scale})` }} />
    </div>
  </div>
}

export function SantaPointApp() {
  const [deck, dispatch] = useReducer(deckReducer, undefined, emptyDeck)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [screenMode, setScreenMode] = useState<ScreenMode>('window')
  const [fallback, setFallback] = useState(false)
  const [revision, setRevision] = useState(0)
  const [reported, setReported] = useState<SlideReport | null>(null)
  const [startAfterTrust, setStartAfterTrust] = useState(false)
  const slideController = useRef<SlideController | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const trustDialog = useRef<HTMLDialogElement>(null)
  const screenDialog = useRef<HTMLDialogElement>(null)
  const importMode = useRef<'open' | 'add'>('open')
  const readGeneration = useRef(0)
  const screenGeneration = useRef(0)
  const screenTrigger = useRef<HTMLElement | null>(null)
  const index = deck.pages.findIndex(page => page.id === deck.selected)
  const active = deck.pages[index]
  const documentKey = active ? `${active.id}:${active.trusted}:${revision}:${fallback}` : ''
  const internalSlides = reported?.documentKey === documentKey ? reported.state : null
  const slideStatus = active ? slideLabel(internalSlides, active.trusted) : 'No presentation open'
  const presenting = screenMode === 'presentation'
  const expanded = screenMode !== 'window'

  const cancelPending = useCallback(() => { readGeneration.current++; screenGeneration.current++ }, [])
  useEffect(() => {
    const change = () => {
      if (!document.fullscreenElement) { screenGeneration.current++; setScreenMode('window'); setFallback(false) }
    }
    document.addEventListener('fullscreenchange', change)
    return () => {
      cancelPending()
      document.removeEventListener('fullscreenchange', change)
    }
  }, [cancelPending])
  useEffect(() => {
    if (!fallback) return
    const dialog = screenDialog.current!
    dialog.showModal()
    return () => dialog.close()
  }, [fallback])
  useEffect(() => {
    if (screenMode === 'window') screenTrigger.current?.focus()
    else root.current?.focus()
  }, [screenMode, fallback])

  const chooseFiles = (mode: 'open' | 'add') => { importMode.current = mode; fileInput.current?.click() }
  const load = async (files: File[]) => {
    if (!files.length) return
    const generation = ++readGeneration.current, append = importMode.current === 'add'
    setBusy(true); setError(''); setNotice('')
    try {
      const pages = await importPages(files, append ? { count: deck.pages.length, bytes: deck.pages.reduce((sum, page) => sum + page.size, 0) } : undefined)
      if (generation !== readGeneration.current) return
      dispatch({ type: 'import', pages, append })
      root.current?.focus()
      setNotice(`${pages.length} HTML ${pages.length === 1 ? 'file' : 'files'} ${append ? 'added' : 'opened'}. Ready when you are.`)
    } catch (cause) {
      if (generation === readGeneration.current) setError(cause instanceof Error ? cause.message : 'The files could not be opened. Please try again.')
    } finally { if (generation === readGeneration.current) setBusy(false) }
  }
  const enterScreen = async (mode: Exclude<ScreenMode, 'window'>, trigger: HTMLElement) => {
    screenTrigger.current = trigger
    const element = root.current, generation = ++screenGeneration.current
    if (!element) return
    setScreenMode(mode)
    if (document.fullscreenElement === element || fallback) return
    try {
      if (!element.requestFullscreen) throw new Error('Fullscreen unavailable')
      await element.requestFullscreen()
    } catch {
      if (generation === screenGeneration.current) {
        setFallback(true)
        setNotice('Browser full screen is unavailable. Using a full-window view instead.')
      }
    }
  }
  const startPresentation = (trigger: HTMLElement) => {
    if (!active?.trusted) {
      screenTrigger.current = trigger
      setStartAfterTrust(true)
      trustDialog.current?.showModal()
    } else void enterScreen('presentation', trigger)
  }
  const navigate = useCallback((direction: -1 | 1) => {
    if (!active?.trusted) {
      setStartAfterTrust(false)
      trustDialog.current?.showModal()
    } else slideController.current?.navigate(direction)
  }, [active?.trusted])
  const exitScreen = useCallback(() => {
    screenGeneration.current++
    if (document.fullscreenElement === root.current) {
      void document.exitFullscreen().catch(() => setError('Could not exit full screen. Press Escape to return.'))
    } else { setFallback(false); setScreenMode('window') }
  }, [])
  useEffect(() => {
    if (!expanded) return
    // A navigation button becoming disabled can move focus to body. Fullscreen
    // controls must still work there, without leaking shortcuts to the desktop.
    const keydown = (event: KeyboardEvent) => {
      if (trustDialog.current?.open) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); exitScreen(); return }
      if (event.metaKey || event.ctrlKey || event.altKey || /INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement).tagName)) return
      if (['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(event.key)) {
        event.preventDefault(); event.stopPropagation()
        navigate(['ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1)
      }
    }
    window.addEventListener('keydown', keydown, true)
    return () => window.removeEventListener('keydown', keydown, true)
  }, [expanded, exitScreen, navigate])
  const trust = (enabled: boolean) => {
    trustDialog.current?.close()
    dispatch({ type: 'trust', enabled })
    if (enabled && startAfterTrust && screenTrigger.current) void enterScreen('presentation', screenTrigger.current)
    setStartAfterTrust(false)
  }

  const workspace = <div ref={root} className={`santa-point ${presenting ? 'sp-presenting' : ''}`} tabIndex={-1} aria-label="Santa Point" onKeyDown={event => {
    if (expanded || trustDialog.current?.open) return
    if (event.metaKey || event.ctrlKey || event.altKey || /INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement).tagName)) return
    if (['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation(); navigate(['ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1)
    }
  }}>
    <input ref={fileInput} className="sp-file-input" type="file" accept=".html,.htm,text/html" multiple aria-label="Choose HTML presentation files" onChange={event => {
      const files = Array.from(event.currentTarget.files ?? [])
      event.currentTarget.value = '' // Selecting the same file again must still fire change.
      void load(files)
    }} />
    <header className="sp-heading">
      <div className="sp-brand-mark" aria-hidden="true">S<span>▰</span></div>
      <div className="sp-heading-copy"><h1>Santa Point</h1><span>A little stage for big ideas.</span></div>
      <span className="sp-local-badge">◉ Local HTML</span>
      <button className="sp-fullscreen-button" onClick={event => expanded ? exitScreen() : void enterScreen('workspace', event.currentTarget)}>{expanded ? '↙ Exit full screen' : '⛶ Full screen'}</button>
    </header>
    <div className="sp-ribbon" aria-label="Presentation controls">
      <div className="sp-ribbon-group"><button className="sp-open" disabled={busy} onClick={() => chooseFiles('open')}><span aria-hidden="true">▱</span> Open HTML</button><button disabled={busy} onClick={() => chooseFiles('add')}>＋ Add files</button><small>FILES</small></div>
      <div className="sp-ribbon-group sp-page-tools"><button aria-label="Move file earlier" title="Move file earlier" disabled={!active || index === 0 || busy} onClick={() => dispatch({ type: 'move', direction: -1 })}>↑</button><button aria-label="Move file later" title="Move file later" disabled={!active || index === deck.pages.length - 1 || busy} onClick={() => dispatch({ type: 'move', direction: 1 })}>↓</button><button disabled={!active || busy} onClick={() => dispatch({ type: 'remove' })}>Remove</button><small>ORGANIZE</small></div>
      <div className="sp-ribbon-group"><button disabled={!active || busy} onClick={() => navigate(-1)}>← Previous slide</button><button disabled={!active || busy} onClick={() => navigate(1)}>Next slide →</button><small>WITHIN THIS HTML</small></div>
      <button className="sp-start" disabled={!active || busy} onClick={event => startPresentation(event.currentTarget)}><span aria-hidden="true">▶</span> Start presentation <small>FULL SCREEN</small></button>
    </div>
    {(busy || error || notice) && <div className={`sp-notice ${error ? 'sp-notice-error' : ''}`} role={error ? 'alert' : 'status'}>{busy ? 'Opening your HTML files…' : error || notice}{!busy && <button aria-label="Dismiss message" onClick={() => { setError(''); setNotice('') }}>×</button>}</div>}
    <div className="sp-workspace">
      <aside className="sp-sidebar" aria-label="Presentation files">
        <div className="sp-sidebar-heading"><b>HTML files</b><span>{String(deck.pages.length).padStart(2, '0')}</span></div>
        {active && <div className="sp-internal-slides" aria-live="polite"><b>{slideStatus}</b><span>Slides live inside the selected file.</span></div>}
        {!deck.pages.length ? <div className="sp-empty-rail"><div>HTML</div><p>Your presentations<br />will appear here.</p></div> : <ol className="sp-pages">
          {deck.pages.map((page, i) => <li key={page.id}><button className={page.id === deck.selected ? 'is-selected' : ''} aria-label={`File ${i + 1}: ${page.name}`} aria-current={page.id === deck.selected ? 'page' : undefined} onClick={() => dispatch({ type: 'select', id: page.id })}>
            <span className="sp-page-number">{String(i + 1).padStart(2, '0')}</span><Thumbnail page={page} /><span className="sp-page-name" title={page.name}>{page.name}</span>
          </button></li>)}
        </ol>}
        <button className="sp-add-page" disabled={busy} onClick={() => chooseFiles('add')}>＋ Add HTML files</button>
      </aside>
      <main className="sp-main">
        {active ? <>
          <div className="sp-canvas-heading"><span title={active.name}>{active.name}</span><div><button onClick={() => setRevision(value => value + 1)} title="Reload this HTML page">↻ Reload</button><button className={active.trusted ? 'sp-is-trusted' : ''} onClick={() => { setStartAfterTrust(false); if (active.trusted) trust(false); else trustDialog.current?.showModal() }}>{active.trusted ? '◈ Trusted · disable' : '◇ Safe preview · trust…'}</button></div></div>
          <PageStage key={documentKey} page={active} documentKey={documentKey} controller={slideController} onReport={setReported} />
          <p className="sp-preview-note">{active.trusted ? 'Controls navigate inside this HTML. You can also use the presentation’s own buttons and keyboard shortcuts.' : 'This HTML may contain an entire slide deck. Click Start presentation to enable its JavaScript after confirming trust.'}</p>
        </> : <div className="sp-empty">
          <span className="sp-eyebrow">PRESENTED BY THE NORTH POLE</span>
          <div className="sp-empty-art" aria-hidden="true"><span className="sp-art-sheet sp-art-back" /><span className="sp-art-sheet"><i>✦</i><b>Big ideas.<br />Festive delivery.</b><em>YOUR NEXT PRESENTATION</em></span><span className="sp-art-play">▶</span></div>
          <h2>Every great idea<br />deserves a little spotlight.</h2>
          <p>Open an HTML presentation—its slides stay together.<br />Santa Point gives the whole deck a stage.</p>
          <button className="sp-open-primary" disabled={busy} onClick={() => chooseFiles('open')}>▱ Choose HTML files</button>
          <small>.html & .htm · multiple files welcome · no upload</small>
          <p className="sp-file-help">Use self-contained HTML with embedded images and styles.<br />Neighboring files on your disk are not automatically accessible.</p>
        </div>}
      </main>
    </div>
    <footer className="sp-status"><span aria-live="polite">{slideStatus}</span><span>{active ? `File ${index + 1} of ${deck.pages.length} · ` : ''}16:9 · Fit to window</span><span className="sp-shortcut-hint">← → navigate HTML slides</span></footer>
    <nav className="sp-presentation-controls" aria-label="Slideshow controls"><button disabled={!active} onClick={() => navigate(-1)}>← Previous slide</button><span aria-live="polite">{slideStatus}</span><button disabled={!active} onClick={() => navigate(1)}>Next slide →</button><span className="sp-presentation-name" title={active?.name}>{active?.name}</span><button className="sp-exit-presentation" onClick={exitScreen}>✕ Exit presentation <kbd>Esc</kbd></button></nav>
    <dialog ref={trustDialog} className="sp-trust-dialog" aria-labelledby="sp-trust-title" onCancel={() => setStartAfterTrust(false)} onKeyDown={event => event.stopPropagation()}><span className="sp-eyebrow">ONLY FOR FILES YOU TRUST</span><h2 id="sp-trust-title">{startAfterTrust ? 'Enable this HTML presentation?' : 'Enable interactive content?'}</h2><p><strong>{active?.name}</strong> will be allowed to run JavaScript and load HTTPS images, fonts, styles, and scripts.</p><p>It stays isolated from ElfOS, but can contact external sites and consume browser resources. Don’t enable this for an unknown file.</p><div><button autoFocus onClick={() => { setStartAfterTrust(false); trustDialog.current?.close() }}>Keep safe preview</button><button className="sp-open-primary" onClick={() => trust(true)}>{startAfterTrust ? 'Trust & start presentation' : 'Trust this file'}</button></div></dialog>
  </div>

  return fallback ? createPortal(<dialog ref={screenDialog} className="sp-full-dialog" aria-label="Santa Point full-window view" onCancel={event => { event.preventDefault(); exitScreen() }}>{workspace}</dialog>, document.body) : workspace
}
