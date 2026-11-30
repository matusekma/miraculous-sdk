import { AnimatePresence, motion } from 'framer-motion'
import { useOS } from '../store/os'

export function Toasts() {
  const toasts = useOS((s) => s.toasts)
  const dismiss = useOS((s) => s.dismiss)
  return (
    <div className="toasts">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            className={`toast glass tone-${t.tone ?? 'info'}`}
            initial={{ opacity: 0, x: 60, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 60, scale: 0.9 }}
            onClick={() => dismiss(t.id)}
          >
            <span className="toast__icon">{t.icon}</span>
            <span>
              <b>{t.title}</b>
              {t.body && <small>{t.body}</small>}
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
