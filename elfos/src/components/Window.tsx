import { motion, useDragControls } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'
import { useOS, type AppId } from '../store/os'
import { sfx } from '../lib/sfx'
import { ThemeIcon } from './ThemeIcon'

export interface AppMeta {
  title: string
  icon: string
  size: [number, number]
  pos: [number, number]
  persistent?: boolean
}

export function Window({ id, meta, children }: { id: AppId; meta: AppMeta; children: ReactNode }) {
  const win = useOS((s) => s.windows[id])
  const isTop = useOS((s) => s.windows[id]?.z === s.zTop)
  const { raise, close, minimize, toggleMax } = useOS.getState()
  const controls = useDragControls()
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  useEffect(() => {
    const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  if (!win) return null
  const vw = viewport.width
  const vh = viewport.height
  const [w, h] = [Math.min(meta.size[0], vw - 40), Math.min(meta.size[1], vh - 150)]
  const left = Math.max(16, Math.min(meta.pos[0] < 0 ? vw + meta.pos[0] - w : meta.pos[0], vw - w - 16))
  const top = Math.max(46, Math.min(meta.pos[1], vh - h - 100))

  return (
    <motion.section
      className={`window glass ${isTop ? 'is-top' : ''} ${win.maximized ? 'is-max' : ''}`}
      style={{ zIndex: win.z, left, top, width: w, height: h }}
      drag={!win.maximized}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      dragElastic={0}
      onPointerDown={() => raise(id)}
      initial={{ opacity: 0, scale: 0.86, y: 30, filter: 'blur(8px)' }}
      animate={
        win.minimized
          ? { opacity: 0, scale: 0.2, y: vh, filter: 'blur(8px)', pointerEvents: 'none' }
          : win.maximized
            ? { opacity: 1, scale: 1, x: 0, y: 0, left: 12, top: 44, width: vw - 24, height: vh - 140, filter: 'blur(0px)', pointerEvents: 'auto' }
            : { opacity: 1, scale: 1, y: 0, left, top, width: w, height: h, filter: 'blur(0px)', pointerEvents: 'auto' }
      }
      exit={{ opacity: 0, scale: 0.9, filter: 'blur(6px)', transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
    >
      <header className="window__bar" onPointerDown={(e) => controls.start(e)} onDoubleClick={() => toggleMax(id)}>
        <div className="window__lights">
          {!meta.persistent && <button
            className="light light--close"
            aria-label="Close"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              sfx.close()
              close(id)
            }}
          />}
          {!meta.persistent && <button className="light light--min" aria-label="Minimize" onPointerDown={(e) => e.stopPropagation()} onClick={() => minimize(id)} />}
          <button className="light light--max" aria-label="Maximize" onPointerDown={(e) => e.stopPropagation()} onClick={() => toggleMax(id)} />
        </div>
        <div className="window__title">
          <span><ThemeIcon name={id} fallback={meta.icon} /></span> {meta.title}
        </div>
        <div className="window__spacer" />
      </header>
      <div className="window__body">{children}</div>
    </motion.section>
  )
}
