import { motion } from 'framer-motion'
import { useState } from 'react'
import { sfx } from '../lib/sfx'
import { useOS } from '../store/os'

interface Deer {
  name: string
  role: string
  energy: number
  carrots: number
  mood: string
}

const HERD: Deer[] = [
  { name: 'Rudolph', role: 'Lead · navigation', energy: 92, carrots: 14, mood: '😎' },
  { name: 'Dasher', role: 'Speed', energy: 88, carrots: 11, mood: '😄' },
  { name: 'Dancer', role: 'Agility', energy: 76, carrots: 9, mood: '💃' },
  { name: 'Prancer', role: 'Style', energy: 81, carrots: 10, mood: '😌' },
  { name: 'Vixen', role: 'Stealth', energy: 64, carrots: 7, mood: '🦊' },
  { name: 'Comet', role: 'Altitude', energy: 95, carrots: 13, mood: '☄️' },
  { name: 'Cupid', role: 'Morale', energy: 70, carrots: 8, mood: '💘' },
  { name: 'Donner', role: 'Power', energy: 58, carrots: 6, mood: '😤' },
  { name: 'Blitzen', role: 'Lightning', energy: 41, carrots: 3, mood: '😴' },
]

export function ReindeerApp() {
  const [herd, setHerd] = useState(HERD)
  const [nose, setNose] = useState(100)
  const [fed, setFed] = useState<string | null>(null)
  const ready = herd.filter((d) => d.energy >= 60).length

  const feed = (name: string) => {
    sfx.pop()
    setFed(name)
    setTimeout(() => setFed(null), 700)
    setHerd((h) => h.map((d) => (d.name === name ? { ...d, energy: Math.min(100, d.energy + 12), carrots: d.carrots + 1, mood: d.energy + 12 >= 60 ? '😄' : d.mood } : d)))
    if (name === 'Blitzen') useOS.getState().toast({ icon: '🥕', title: 'Blitzen’s carrot diet is officially broken', tone: 'info' })
  }

  return (
    <div className="stables">
      <div className="stables__head">
        <div>
          <h3 className="display">Flight team readiness</h3>
          <p className="muted small">Reindeer need ≥60% energy to fly. Carrots are the fix.</p>
        </div>
        <div className={`readiness ${ready === 9 ? 'tone-good' : 'tone-warn'}`}>
          <b className="mono">{ready}/9</b>
          <small>{ready === 9 ? 'GO FOR LAUNCH' : 'needs carrots'}</small>
        </div>
      </div>
      <div className="nose">
        <span>🔴 Rudolph’s nose</span>
        <input type="range" min={10} max={100} value={nose} onChange={(e) => setNose(Number(e.target.value))} className="slider" />
        <span className="nose__bulb" style={{ boxShadow: `0 0 ${nose / 3}px ${nose / 6}px rgba(255,45,45,${nose / 100})`, opacity: 0.4 + nose / 170 }} />
        <span className="mono">{nose}% lumens{nose < 40 ? ' · fog risk!' : ''}</span>
      </div>
      <div className="herd">
        {herd.map((d) => (
          <motion.div key={d.name} className={`deer ${d.energy < 60 ? 'is-tired' : ''}`} animate={fed === d.name ? { scale: [1, 1.08, 1], rotate: [0, -3, 3, 0] } : {}}>
            <div className="deer__top">
              <span className="deer__face">🦌</span>
              <div>
                <b>{d.name}</b>
                <small className="muted">{d.role}</small>
              </div>
              <span className="deer__mood">{d.mood}</span>
            </div>
            <div className="deer__bar">
              <motion.div animate={{ width: `${d.energy}%` }} className={d.energy < 60 ? 'low' : ''} />
            </div>
            <div className="deer__foot">
              <small className="mono muted">⚡{d.energy}% · 🥕{d.carrots}</small>
              <button className="chip" onClick={() => feed(d.name)}>
                🥕 Feed
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
