import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { askJingle, detectAI, runActions, type AIMode } from '../ai/jingle'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'

interface Msg {
  from: 'elf' | 'jingle'
  text: string
  engine?: string
  actions?: string[]
}

const SUGGESTIONS = ["What's behind schedule?", 'Boost the robot line', 'Wrap everything ready', 'Launch the sleigh', 'Time travel to Christmas Eve', 'Shake the snow globe', 'Is Zsófi naughty or nice?']

type SR = {
  lang: string
  interimResults: boolean
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onend: () => void
  start: () => void
}
const getSR = (): (new () => SR) | undefined => {
  const w = window as unknown as Record<string, unknown>
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SR) | undefined
}

const ACTION_LABEL: Record<string, string> = {
  open_app: '🪟 opened app',
  boost_line: '🏃 boosted line',
  show_late: '⏰ filtered late',
  advance_ready: '⏩ advanced orders',
  wrap_all: '🎁 wrapped',
  launch_sleigh: '🛷 launched',
  shake: '❄️ shook globe',
  time_travel: '⏳ time travel',
  grinch_drill: '🟢 grinch drill',
}

export function Jingle() {
  const open = useOS((s) => s.jingleOpen)
  const setOpen = useOS((s) => s.setJingle)
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'jingle', text: "Hi Tinsel! I'm Jingle ✦ Ask me anything about the workshop, or tell me what to do." }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<AIMode>('classic')
  const [listening, setListening] = useState(false)
  const [speak, setSpeak] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      detectAI().then(setMode)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    setInput('')
    setMsgs((m) => [...m, { from: 'elf', text }])
    setBusy(true)
    const r = await askJingle(text)
    setBusy(false)
    sfx.pop()
    setMsgs((m) => [...m, { from: 'jingle', text: r.reply, engine: r.engine, actions: r.actions.map((a) => ACTION_LABEL[a.type]).filter(Boolean) }])
    if (speak && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(r.reply.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF✦]/gu, ''))
      u.pitch = 1.6
      u.rate = 1.08
      speechSynthesis.speak(u)
    }
    setTimeout(() => runActions(r.actions), 250)
  }

  const listen = () => {
    const SRc = getSR()
    if (!SRc) return useOS.getState().toast({ icon: '🎙️', title: 'Voice needs Chrome', tone: 'warn' })
    const rec = new SRc()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.onresult = (e) => void send(e.results[0][0].transcript)
    rec.onend = () => setListening(false)
    setListening(true)
    setSpeak(true)
    rec.start()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="jingle-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div
            className="jingle glass"
            initial={{ y: -30, scale: 0.95, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -20, scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="jingle__head">
              <div className={`jingle__orb ${busy ? 'is-busy' : ''} ${listening ? 'is-listening' : ''}`}>✦</div>
              <div>
                <b>Jingle</b>
                <small className={`engine engine--${mode}`}>
                  {mode === 'nano' ? '● Gemini Nano · on-device · private' : mode === 'nano-downloadable' ? '◐ Gemini Nano · will download on first use' : '○ Classic elf-magic · offline'}
                </small>
              </div>
              <button className={`chip ${speak ? 'chip--on' : ''}`} onClick={() => setSpeak((v) => !v)} title="Jingle speaks replies">
                {speak ? '🔊 voice on' : '🔈 voice off'}
              </button>
              <button className="icon-btn" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
            <div className="jingle__msgs" ref={listRef}>
              {msgs.map((m, i) => (
                <motion.div key={i} className={`msg msg--${m.from}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  <p>{m.text}</p>
                  {m.actions?.length ? (
                    <div className="msg__actions">
                      {m.actions.map((a, j) => (
                        <span key={j} className="pill">
                          {a}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </motion.div>
              ))}
              {busy && (
                <div className="msg msg--jingle msg--typing">
                  <i />
                  <i />
                  <i />
                </div>
              )}
            </div>
            <div className="chips jingle__suggest">
              {SUGGESTIONS.map((s) => (
                <button key={s} className="chip" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
            <form
              className="jingle__input"
              onSubmit={(e) => {
                e.preventDefault()
                void send(input)
              }}
            >
              <span className="jingle__spark">✦</span>
              <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask Jingle or tell it what to do…" />
              <button type="button" className={`mic ${listening ? 'is-on' : ''}`} onClick={listen} title="Hey Jingle (voice)">
                🎙️
              </button>
              <button type="submit" className="btn btn--accent" disabled={busy}>
                Send
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
