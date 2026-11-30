import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'

const NEEDED = 5

function GrinchFace() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <ellipse cx="50" cy="55" rx="38" ry="36" fill="#7DBA2F" />
      <path d="M14 40 Q 4 20 22 26 Z M86 40 Q 96 20 78 26 Z" fill="#6AA12A" />
      <ellipse cx="36" cy="46" rx="11" ry="7" fill="#E8FF3A" />
      <ellipse cx="64" cy="46" rx="11" ry="7" fill="#E8FF3A" />
      <circle cx="39" cy="47" r="3.5" fill="#B00000" />
      <circle cx="61" cy="47" r="3.5" fill="#B00000" />
      <path d="M24 36 L 46 42 M76 36 L 54 42" stroke="#2D4A10" strokeWidth="4" strokeLinecap="round" />
      <path d="M26 66 Q 50 88 74 66 Q 50 76 26 66 Z" fill="#2D4A10" />
      <path d="M26 66 Q 22 60 18 64 M74 66 Q 78 60 82 64" stroke="#2D4A10" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Grinch() {
  const grinch = useOS((s) => s.grinch)
  const hits = useOS((s) => s.grinchHits)
  const [pos, setPos] = useState({ x: 50, y: 50 })
  const [started, setStarted] = useState(false)

  useEffect(() => {
    if (!grinch) return setStarted(false)
    sfx.alarm()
    const id = setInterval(() => setPos({ x: 12 + Math.random() * 76, y: 18 + Math.random() * 60 }), 900)
    return () => clearInterval(id)
  }, [grinch])

  return (
    <AnimatePresence>
      {grinch && (
        <motion.div className="grinch" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {!started ? (
            <motion.div className="grinch__alert glass" initial={{ scale: 0.8, rotate: -2 }} animate={{ scale: 1, rotate: 0 }}>
              <div className="grinch__siren">🚨</div>
              <h2 className="display glitch" data-text="GRINCH INTRUSION">
                GRINCH INTRUSION
              </h2>
              <p>
                Christmas Spirit is draining and the world is losing its color. Our sleigh is <b>grounded</b>. Bop the Grinch {NEEDED} times to restore the
                candy-cane firewall.
              </p>
              <button className="btn btn--gold" onClick={() => setStarted(true)}>
                🍬 Deploy candy-cane defense
              </button>
            </motion.div>
          ) : (
            <>
              <div className="grinch__hud glass">
                🍬 Firewall{' '}
                <span className="grinch__pips">
                  {Array.from({ length: NEEDED }, (_, i) => (
                    <i key={i} className={i < hits ? 'on' : ''} />
                  ))}
                </span>
              </div>
              <motion.button
                className="grinch__face"
                animate={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 14 }}
                whileTap={{ scale: 0.6, rotate: 20 }}
                onClick={() => {
                  sfx.zap()
                  useOS.getState().hitGrinch()
                  setPos({ x: 12 + Math.random() * 76, y: 18 + Math.random() * 60 })
                }}
              >
                <GrinchFace />
              </motion.button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
