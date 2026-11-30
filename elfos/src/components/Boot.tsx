import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'
import { Logo } from './Logo'

const BIOS = [
  'NorthPole BIOS v24.12 — (c) Santa Claus Industries, since 343 AD',
  'CPU: Gingerbread Quantum Core @ 4.2 GHz ............ OK',
  'Memory: 640K cookies (ought to be enough for anybody) .. OK',
  'Detecting reindeer ......... 9 found (Rudolph: nose 100%)',
  'Mounting /dev/nice-list .................. 2.1B children',
  'Mounting /dev/naughty-list ................ read-only 🔒',
  'Calibrating Christmas Spirit ............ ████████ 100%',
  'Warming cocoa ........................................ ☕',
  'Loading on-device elf intelligence (Jingle) ......... OK',
  'Starting ElfOS…',
]

export function Boot() {
  const phase = useOS((s) => s.phase)
  const setPhase = useOS((s) => s.setPhase)
  const [lines, setLines] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (phase !== 'bios') return
    if (lines >= BIOS.length) {
      const t = setTimeout(() => setPhase('splash'), 450)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setLines((l) => l + 1), lines === 0 ? 300 : 140 + Math.random() * 160)
    return () => clearTimeout(t)
  }, [phase, lines, setPhase])

  useEffect(() => {
    if (phase !== 'splash') return
    sfx.boot()
    const id = setInterval(() => setProgress((p) => Math.min(100, p + 2.2 + Math.random() * 3)), 50)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (progress >= 100 && phase === 'splash') {
      const t = setTimeout(() => setPhase('desktop'), 600)
      return () => clearTimeout(t)
    }
  }, [progress, phase, setPhase])

  return (
    <AnimatePresence>
      {phase === 'off' && (
        <motion.div key="off" className="boot boot--off" exit={{ opacity: 0 }}>
          <div className="globe">
            <div className="globe__glass">
              <div className="globe__snow" />
              <Logo size={120} />
            </div>
            <div className="globe__base" />
          </div>
          <button
            className="power-btn"
            onClick={() => {
              sfx.unlock()
              setPhase('bios')
            }}
            autoFocus
          >
            ⏻ Power on ElfOS
          </button>
          <p className="boot__hint">best with sound on · Chrome recommended for on-device AI</p>
        </motion.div>
      )}
      {phase === 'bios' && (
        <motion.pre key="bios" className="boot boot--bios" exit={{ opacity: 0 }} onClick={() => setPhase('splash')}>
          {BIOS.slice(0, lines).join('\n')}
          <span className="caret">█</span>
        </motion.pre>
      )}
      {phase === 'splash' && (
        <motion.div key="splash" className="boot boot--splash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.4, filter: 'blur(20px)' }} transition={{ duration: 0.7 }}>
          <Logo size={160} animated />
          <h1 className="splash__name">
            Elf<span>OS</span>
          </h1>
          <p className="splash__tag">Ho-ho-hOS. Powered by Christmas spirit.</p>
          <div className="splash__bar">
            <div style={{ width: `${progress}%` }} />
          </div>
          <p className="splash__status">
            {progress < 35 ? 'Untangling fairy lights…' : progress < 70 ? 'Feeding the reindeer…' : progress < 100 ? 'Shaking the snow globe…' : 'Welcome home, Tinsel.'}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
