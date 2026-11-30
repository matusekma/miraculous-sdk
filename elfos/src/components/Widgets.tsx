import { AnimatePresence, motion, useSpring, useTransform } from 'framer-motion'
import { useEffect, useState } from 'react'
import { lineHealth, useFactory, workshopHealth } from '../store/factory'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'
import { celebrate } from '../lib/celebrate'
import DeliveryMiniMap from '../minigames/games/Delivery'

function Counter({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 60, damping: 20 })
  const text = useTransform(spring, (v) => Math.round(v).toLocaleString())
  useEffect(() => {
    spring.set(value)
  }, [spring, value])
  return <motion.span>{text}</motion.span>
}

function Ring({ value, size = 92, color = 'var(--accent)' }: { value: number; size?: number; color?: string }) {
  const r = size / 2 - 8
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="ring">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth={9} fill="none" />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={c}
        animate={{ strokeDashoffset: c * (1 - Math.min(1, value)) }}
        transition={{ type: 'spring', stiffness: 40, damping: 15 }}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  )
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const RADIO = [
  '📻 North Pole FM: Rudolph’s nose firmware updated to v2.4 (now 12% brighter)',
  '🍪 Cafeteria: gingerbread is back, limit 3 per elf (Pip, we know)',
  '🛡️ Security: Grinch sighted near Mount Crumpit, stay alert',
  '🎄 Reminder: ugly sweater Friday. Mandatory. Sparkles encouraged.',
  '🦌 Stables: Blitzen is on a carrot diet until further notice',
]

function Briefing() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % RADIO.length), 5000)
    return () => clearInterval(id)
  }, [])
  const score = useFactory((s) => workshopHealth(s.lines, s.orders).score)
  const worst = useFactory((s) => s.lines.find((l) => lineHealth(l, s.orders).status === 'bottleneck')?.name)
  const setJingle = useOS((s) => s.setJingle)
  return (
    <div className="widget glass widget--hello">
      <div className="hello__row">
        <div className="hello__avatar">🧝</div>
        <div>
          <h2 className="display">{greeting()}, Tinsel</h2>
          <p className="muted small">Senior Toy Engineer · Robotics Guild · Shift B</p>
        </div>
      </div>
      <div className="briefing">
        <span className="briefing__spark">✦</span>
        <p>
          <b>Jingle’s briefing:</b> workshop health is <b>{score}/100</b>.{' '}
          {worst ? (
            <>
              <b className="tone-bad">{worst}</b> needs help. That’s your line, Tinsel!
            </>
          ) : (
            'Everything flows like hot cocoa.'
          )}
        </p>
        <button className="chip chip--accent" onClick={() => setJingle(true)}>
          Ask Jingle
        </button>
      </div>
      <div className="ticker">
        <AnimatePresence mode="wait">
          <motion.span key={i} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
            {RADIO[i]}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  )
}

interface Task {
  id: number
  text: string
  tag: string
  done: boolean
}
const TASKS: Task[] = [
  { id: 1, text: 'QA batch of 40 Robo-Pups', tag: '🤖 Robots', done: false },
  { id: 2, text: 'Repaint Candy-Cane Line wagons', tag: '🚂 Trains', done: false },
  { id: 3, text: 'Sleigh safety briefing · 14:00', tag: '🛷 Ops', done: false },
  { id: 4, text: 'Reply to Zsófi’s letter (she drew a robot!)', tag: '💌 Wishes', done: false },
  { id: 5, text: 'Cocoa break · 15:00', tag: '☕ Vital', done: false },
]

function Tasks() {
  const [tasks, setTasks] = useState(TASKS)
  const [wrapping, setWrapping] = useState<number | null>(null)
  const left = tasks.filter((t) => !t.done).length
  const complete = (t: Task, e: React.MouseEvent) => {
    if (wrapping) return
    setWrapping(t.id)
    sfx.wrap()
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setTimeout(() => {
      celebrate(0.35, { x: (r.left + r.width / 2) / innerWidth, y: r.top / innerHeight })
      setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: true } : x)))
      setWrapping(null)
      const os = useOS.getState()
      os.setSpirit(Math.min(100, os.spirit + 4))
    }, 900)
  }
  return (
    <div className="widget glass">
      <div className="widget__head">
        <h3>🎯 My tasks</h3>
        <span className="pill">{left} left</span>
      </div>
      <p className="muted small">Finish a task and it gets wrapped like a present.</p>
      <ul className="tasks">
        <AnimatePresence initial={false}>
          {tasks
            .filter((t) => !t.done)
            .map((t) => (
              <motion.li key={t.id} layout exit={{ opacity: 0, x: 60, scale: 0.6, transition: { duration: 0.3 } }} className={wrapping === t.id ? 'is-wrapping' : ''}>
                <button className="task__check" onClick={(e) => complete(t, e)} aria-label="Complete" />
                <div className="task__text">
                  <span>{t.text}</span>
                  <small>{t.tag}</small>
                </div>
                <span className="task__paper" />
                <span className="task__bow">🎀</span>
              </motion.li>
            ))}
        </AnimatePresence>
        {left === 0 && <li className="tasks__done">All wrapped! Time for cocoa. ☕</li>}
      </ul>
    </div>
  )
}

const TEAM = [
  { name: 'Sprocket', role: 'Robots', emoji: '🧑‍🔧', status: 'online' },
  { name: 'Holly', role: 'Wrapping', emoji: '🧝‍♀️', status: 'online' },
  { name: 'Pip', role: 'Cookies QA', emoji: '🧑‍🍳', status: 'break' },
  { name: 'Juniper', role: 'Stables', emoji: '🧝‍♂️', status: 'online' },
  { name: 'Bram', role: 'Trains', emoji: '👷', status: 'focus' },
]

function Team() {
  const [sent, setSent] = useState<Record<string, number>>({})
  return (
    <div className="widget glass">
      <div className="widget__head">
        <h3>🤝 Guild & kudos</h3>
        <span className="muted small">tap to send a candy cane</span>
      </div>
      <div className="team">
        {TEAM.map((m) => (
          <button
            key={m.name}
            className="team__elf"
            onClick={() => {
              sfx.pop()
              setSent((s) => ({ ...s, [m.name]: (s[m.name] ?? 0) + 1 }))
            }}
          >
            <span className={`team__face status-${m.status}`}>{m.emoji}</span>
            <span className="team__name">{m.name}</span>
            <AnimatePresence>
              {sent[m.name] ? (
                <motion.span key={sent[m.name]} className="team__kudos" initial={{ y: 0, opacity: 1, scale: 0.6 }} animate={{ y: -40, opacity: 0, scale: 1.4 }} transition={{ duration: 1 }}>
                  🍬
                </motion.span>
              ) : null}
            </AnimatePresence>
            {sent[m.name] ? <span className="team__count">{sent[m.name]}</span> : null}
          </button>
        ))}
      </div>
    </div>
  )
}

function Quota() {
  const lines = useFactory((s) => s.lines)
  const delivered = useFactory((s) => s.delivered)
  const wrapped = useFactory((s) => s.wrappedToday)
  const produced = lines.reduce((a, l) => a + l.produced, 0)
  const target = lines.reduce((a, l) => a + l.target, 0)
  return (
    <div className="widget glass">
      <div className="widget__head">
        <h3>📦 Season quota</h3>
        <span className="pill">{Math.round((produced / target) * 100)}%</span>
      </div>
      <div className="quota">
        <div className="quota__ring">
          <Ring value={produced / target} />
          <span className="quota__pct mono">{Math.round((produced / target) * 100)}%</span>
        </div>
        <div className="quota__stats">
          <div>
            <small className="muted">Toys built</small>
            <b className="mono">
              <Counter value={produced} />
            </b>
          </div>
          <div>
            <small className="muted">Wrapped today</small>
            <b className="mono">
              <Counter value={wrapped} />
            </b>
          </div>
          <div>
            <small className="muted">Delivered (test runs)</small>
            <b className="mono">
              <Counter value={delivered} />
            </b>
          </div>
        </div>
      </div>
    </div>
  )
}

function Pulse() {
  const lines = useFactory((s) => s.lines)
  const orders = useFactory((s) => s.orders)
  const { open, setFactoryFilter, setFocus } = useOS.getState()
  return (
    <div className="widget glass">
      <div className="widget__head">
        <h3>🏭 Production pulse</h3>
        <span className="muted small">live</span>
      </div>
      <div className="pulse">
        {lines.map((l) => {
          const h = lineHealth(l, orders)
          const hist = l.history.length ? l.history : [10]
          const max = Math.max(...hist, 60)
          return (
            <button
              key={l.id}
              className={`pulse__row status-${h.status}`}
              onClick={() => {
                setFactoryFilter({ line: l.id, lateOnly: false, stage: null })
                open('factory')
                setFocus('factory')
              }}
            >
              <span className="pulse__emoji">{l.emoji}</span>
              <span className="pulse__name">{l.name}</span>
              <span className="pulse__spark">
                {hist.slice(-16).map((v, i) => (
                  <i key={i} style={{ height: `${(v / max) * 100}%`, background: l.color }} />
                ))}
              </span>
              <span className={`dot dot--${h.status}`} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Weather() {
  const urgency = useOS((s) => s.urgency)
  const grinch = useOS((s) => s.grinch)
  return (
    <div className="widget glass widget--weather">
      <div className="weather__main">
        <span className="weather__icon">🌨️</span>
        <div>
          <b className="display weather__temp">−18°</b>
          <p className="muted small">North Pole · light snow</p>
        </div>
      </div>
      <div className="weather__grid">
        <div>
          <small className="muted">Wind</small>
          <b>12 km/h N</b>
        </div>
        <div>
          <small className="muted">Aurora</small>
          <b>{Math.round(60 + urgency * 38)}%</b>
        </div>
        <div>
          <small className="muted">Flight</small>
          <b className={grinch ? 'tone-bad' : 'tone-good'}>{grinch ? 'GROUNDED' : 'GO ✓'}</b>
        </div>
      </div>
    </div>
  )
}

export function Widgets() {
  return (
    <>
      <motion.aside className="widgets widgets--left" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.3, type: 'spring', stiffness: 120, damping: 20 }}>
        <Briefing />
        <Tasks />
        <Team />
      </motion.aside>
      <motion.aside className="widgets widgets--right" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 120, damping: 20 }}>
        <Quota />
        <Pulse />
        <Weather />
        <DeliveryMiniMap />
      </motion.aside>
    </>
  )
}
