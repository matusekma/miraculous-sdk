import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { isLate, lineHealth, NEXT, STAGES, useFactory, workshopHealth, type Order, type Stage } from '../store/factory'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'
import { celebrate } from '../lib/celebrate'
import { launchSleigh } from '../ai/jingle'

function OrderCard({ o, onWrap, wrapping }: { o: Order; onWrap: (o: Order) => void; wrapping: boolean }) {
  const line = useFactory((s) => s.lines.find((l) => l.id === o.lineId)!)
  const { moveOrder, brushSnow } = useFactory.getState()
  const [open, setOpen] = useState(false)
  const ready = o.progress >= 100
  const late = isLate(o)
  return (
    <motion.div layout="position" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, y: -20 }}>
    <article
      className={`card ${ready ? 'is-ready' : ''} ${late ? 'is-late' : ''} ${wrapping ? 'is-wrapping' : ''} prio-${o.priority}`}
      draggable={!wrapping}
      onDragStart={(e) => {
        e.dataTransfer.setData('order', o.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => setOpen((v) => !v)}
      style={{ ['--line' as string]: line.color, paddingTop: o.snow > 8 ? 12 + o.snow * 0.12 : undefined }}
    >
      {o.snow > 8 && (
        <button
          className="card__snow"
          style={{ height: `${4 + o.snow * 0.12}px` }}
          title="Neglected work collects snow. Click to sweep it off."
          onClick={(e) => {
            e.stopPropagation()
            sfx.pop()
            brushSnow(o.id)
          }}
        />
      )}
      <div className="card__top">
        <span className="card__emoji">{line.emoji}</span>
        <div className="card__title">
          <b>{o.toy}</b>
          <small>
            {o.flag} {o.child} · {o.qty.toLocaleString()} pcs
          </small>
        </div>
        <span className={`card__due ${late ? 'tone-bad' : o.dueDays <= 4 ? 'tone-warn' : ''}`}>{late ? (o.dueDays <= 0 ? 'LATE' : 'due 1d') : o.stage === 'sleigh' ? '🎁' : `${o.dueDays}d`}</span>
      </div>
      {o.stage !== 'sleigh' && (
        <div className="card__bar">
          <div style={{ width: `${o.progress}%` }} />
        </div>
      )}
      <AnimatePresence>
        {open && (
          <motion.p className="card__wish" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            “{o.wish}” <span className="muted">— {o.child}, {o.country}</span>
          </motion.p>
        )}
      </AnimatePresence>
      {ready && o.stage !== 'sleigh' && (
        <div className="card__actions" onClick={(e) => e.stopPropagation()}>
          {o.stage === 'wrap' ? (
            <button className="btn btn--gold" onClick={() => onWrap(o)}>
              Wrap 🎁
            </button>
          ) : (
            <button
              className="btn btn--ghost"
              onClick={() => {
                sfx.pop()
                moveOrder(o.id, NEXT[o.stage]!)
              }}
            >
              ✓ Ready → {STAGES.find((s) => s.id === NEXT[o.stage])!.label}
            </button>
          )}
        </div>
      )}
      {wrapping && (
        <div className="wrapfx">
          <span className="wrapfx__paper" />
          <span className="wrapfx__ribbon-v" />
          <span className="wrapfx__ribbon-h" />
          <span className="wrapfx__bow">🎀</span>
        </div>
      )}
    </article>
    </motion.div>
  )
}

function Lines() {
  const lines = useFactory((s) => s.lines)
  const orders = useFactory((s) => s.orders)
  const free = useFactory((s) => s.freeElves)
  const boost = useFactory((s) => s.boostLine)
  const filter = useOS((s) => s.factoryFilter)
  const setFilter = useOS((s) => s.setFactoryFilter)
  const [over, setOver] = useState<string | null>(null)
  return (
    <aside className="lines">
      <div className="elfpool">
        <div className="elfpool__head">
          <b>Spare elves</b>
          <span className="pill">{free}</span>
        </div>
        <div className="elfpool__tokens">
          {Array.from({ length: free }, (_, i) => (
            <span
              key={i}
              className="elf-token"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('elf', '1')
                e.dataTransfer.effectAllowed = 'copy'
              }}
              title="Drag me onto a production line"
            >
              🧝
            </span>
          ))}
          {!free && <span className="muted small">Everyone is busy. Move elves with − / +.</span>}
        </div>
        {free > 0 && <p className="muted tiny">Drag an elf onto a line to assign them</p>}
      </div>
      {lines.map((l) => {
        const h = lineHealth(l, orders)
        const pct = Math.min(100, (l.produced / l.target) * 100)
        return (
          <div
            key={l.id}
            className={`line status-${h.status} ${filter.line === l.id ? 'is-active' : ''} ${over === l.id ? 'is-over' : ''}`}
            onClick={() => setFilter({ line: filter.line === l.id ? null : l.id })}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('elf')) {
                e.preventDefault()
                setOver(l.id)
              }
            }}
            onDragLeave={() => setOver(null)}
            onDrop={() => {
              setOver(null)
              if (boost(l.id, 1)) {
                sfx.pop()
                useOS.getState().toast({ icon: '🧝', title: `Elf joined ${l.name}`, tone: 'good' })
              }
            }}
          >
            <div className="line__top">
              <span className="line__emoji">{l.emoji}</span>
              <div className="line__name">
                <b>{l.name}</b>
                <small className={`tone-${h.status === 'bottleneck' ? 'bad' : h.status === 'busy' ? 'warn' : 'good'}`}>
                  {h.status === 'bottleneck' ? `Bottleneck · ${h.late} late` : h.status === 'busy' ? 'Busy' : 'Flowing'}
                </small>
              </div>
              <div className="stepper" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => boost(l.id, -1)}>−</button>
                <span className="mono">{l.elves}🧝</span>
                <button onClick={() => boost(l.id, 1) && sfx.pop()}>+</button>
              </div>
            </div>
            <div className="line__bar">
              <div style={{ width: `${pct}%`, background: l.color }} />
            </div>
            <small className="muted mono tiny">
              {l.produced.toLocaleString()} / {l.target.toLocaleString()}
            </small>
          </div>
        )
      })}
    </aside>
  )
}

export function FactoryApp() {
  const orders = useFactory((s) => s.orders)
  const lines = useFactory((s) => s.lines)
  const free = useFactory((s) => s.freeElves)
  const { moveOrder, wrapOrder, advanceReady } = useFactory.getState()
  const filter = useOS((s) => s.factoryFilter)
  const setFilter = useOS((s) => s.setFactoryFilter)
  const [overCol, setOverCol] = useState<Stage | null>(null)
  const [wrapping, setWrapping] = useState<string | null>(null)
  const colRefs = useRef<Partial<Record<Stage, HTMLDivElement | null>>>({})
  const health = workshopHealth(lines, orders)

  useEffect(() => {
    if (filter.stage) colRefs.current[filter.stage]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [filter.stage])

  const visible = orders.filter((o) => (!filter.lateOnly || isLate(o)) && (!filter.line || o.lineId === filter.line))
  const lateCount = orders.filter(isLate).length
  const readyCount = orders.filter((o) => o.progress >= 100 && o.stage !== 'sleigh' && o.stage !== 'wrap').length

  const wrap = (o: Order) => {
    if (wrapping) return
    setWrapping(o.id)
    sfx.wrap()
    setTimeout(() => {
      wrapOrder(o.id)
      setWrapping(null)
      celebrate(0.4, { x: 0.6, y: 0.5 })
    }, 1100)
  }

  return (
    <div className="factory">
      <div className="kpis">
        <div className="kpi">
          <small>Workshop health</small>
          <b className={`mono tone-${health.mood === 'calm' ? 'good' : health.mood === 'busy' ? 'warn' : 'bad'}`}>{health.score}</b>
        </div>
        <div className="kpi">
          <small>Wishes in flight</small>
          <b className="mono">{orders.filter((o) => o.stage !== 'sleigh').length}</b>
        </div>
        <div className="kpi">
          <small>Late</small>
          <b className={`mono ${lateCount ? 'tone-bad' : ''}`}>{lateCount}</b>
        </div>
        <div className="kpi">
          <small>Elves on shift</small>
          <b className="mono">{lines.reduce((a, l) => a + l.elves, 0) + free}</b>
        </div>
        <div className="kpi__actions">
          <button className={`chip ${filter.lateOnly ? 'chip--on' : ''}`} onClick={() => setFilter({ lateOnly: !filter.lateOnly })}>
            ⏰ Late only
          </button>
          {(filter.line || filter.lateOnly) && (
            <button className="chip" onClick={() => setFilter({ line: null, lateOnly: false, stage: null })}>
              ✕ Clear filters
            </button>
          )}
          <button
            className="chip chip--accent"
            disabled={!readyCount}
            onClick={() => {
              const n = advanceReady()
              sfx.pop()
              useOS.getState().toast({ icon: '➡️', title: `${n} orders advanced`, tone: 'good' })
            }}
          >
            ⏩ Advance ready ({readyCount})
          </button>
          <button className="chip" onClick={() => useOS.getState().setJingle(true)}>
            ✦ Ask Jingle
          </button>
        </div>
      </div>
      <div className="factory__main">
        <Lines />
        <div className="board">
          {STAGES.map((st) => {
            const items = visible.filter((o) => o.stage === st.id)
            const total = orders.filter((o) => o.stage === st.id).length
            const overCap = total > st.capacity
            return (
              <div
                key={st.id}
                ref={(el) => void (colRefs.current[st.id] = el)}
                className={`col ${overCol === st.id ? 'is-over' : ''} ${overCap ? 'is-overcap' : ''} ${filter.stage === st.id ? 'is-highlight' : ''} col--${st.id}`}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('order')) {
                    e.preventDefault()
                    setOverCol(st.id)
                  }
                }}
                onDragLeave={() => setOverCol(null)}
                onDrop={(e) => {
                  setOverCol(null)
                  const id = e.dataTransfer.getData('order')
                  const o = orders.find((x) => x.id === id)
                  if (!o || o.stage === st.id) return
                  if (st.id === 'sleigh' && o.stage !== 'wrap') {
                    sfx.close()
                    useOS.getState().toast({ icon: '🎀', title: 'Unwrapped presents can’t fly', body: 'Send it through Wrapping first.', tone: 'warn' })
                    return
                  }
                  if (st.id === 'sleigh') return wrap(o)
                  sfx.pop()
                  moveOrder(id, st.id)
                }}
              >
                <header className="col__head">
                  <span>
                    {st.emoji} {st.label}
                  </span>
                  <span className={`pill ${overCap ? 'pill--bad' : ''}`}>
                    {total}
                    {st.capacity < 99 ? `/${st.capacity}` : ''}
                  </span>
                </header>
                {st.capacity < 99 && (
                  <div className="col__cap">
                    <div style={{ width: `${Math.min(100, (total / st.capacity) * 100)}%` }} />
                  </div>
                )}
                {st.id === 'sleigh' && (
                  <button className="btn btn--launch" disabled={!total} onClick={() => launchSleigh()}>
                    🛷 Launch sleigh ({total})
                  </button>
                )}
                <div className="col__cards">
                  <AnimatePresence>
                    {items.map((o) => (
                      <OrderCard key={o.id} o={o} onWrap={wrap} wrapping={wrapping === o.id} />
                    ))}
                  </AnimatePresence>
                  {!items.length && <div className="col__empty">Drop orders here</div>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
