import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { readWishLetter, detectAI, type ParsedWish, type AIMode } from '../ai/jingle'
import { useFactory } from '../store/factory'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'

interface Letter {
  id: string
  from: string
  flag: string
  stamp: string
  text: string
}

const LETTERS: Letter[] = [
  {
    id: 'l1',
    from: 'Zsófi',
    flag: '🇭🇺',
    stamp: '#FF4D6D',
    text: `Dear Santa,

My name is Zsófi and I live in Hungary. This year I helped my grandma bake bejgli and I shared my crayons with my little brother (even the gold one).

I would like a coding robot, please, one that can dance!

Say hi to Rudolph.
Love, Zsófi`,
  },
  {
    id: 'l2',
    from: 'Kenji',
    flag: '🇯🇵',
    stamp: '#3FE0C5',
    text: `Hello Santa-san!

I am Kenji from Japan. I am 7 years old. I want a night train with real lights for my room. I cleaned my room every day (almost).

Thank you very much!
Kenji`,
  },
  {
    id: 'l3',
    from: 'Amara',
    flag: '🇳🇬',
    stamp: '#FFC857',
    text: `Dear Father Christmas,

I am Amara. I wish for a red bicycle so I can ride to school with my best friend. I promise to wear my helmet. I left cookies AND milk.

From Amara`,
  },
  {
    id: 'l4',
    from: 'Oskar',
    flag: '🇸🇪',
    stamp: '#8B6CFF',
    text: `Hej Santa,

My name is Oskar and I live in Sweden. I would like a polar bear XL, the softest one. I will stop hiding my sister's socks. Probably.

Oskar`,
  },
]

const FLAGS: Record<string, string> = { hungary: '🇭🇺', japan: '🇯🇵', nigeria: '🇳🇬', sweden: '🇸🇪', germany: '🇩🇪', france: '🇫🇷', brazil: '🇧🇷', india: '🇮🇳', canada: '🇨🇦', usa: '🇺🇸', mexico: '🇲🇽', norway: '🇳🇴', italy: '🇮🇹', spain: '🇪🇸', poland: '🇵🇱' }
const LINE_EMOJI = { teddy: '🧸', train: '🚂', doll: '🪆', robot: '🤖', bike: '🚲' } as const

export function WishesApp() {
  const [letters, setLetters] = useState(LETTERS)
  const [sel, setSel] = useState<Letter>(LETTERS[0])
  const [custom, setCustom] = useState('')
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null)
  const [reading, setReading] = useState(false)
  const [result, setResult] = useState<(ParsedWish & { engine: string }) | null>(null)
  const [mode, setMode] = useState<AIMode>('classic')
  const addWish = useFactory((s) => s.addWish)

  useEffect(() => {
    detectAI().then(setMode)
  }, [])

  const text = sel.id === 'custom' ? custom : sel.text

  const read = async () => {
    setReading(true)
    setResult(null)
    sfx.pop()
    const started = performance.now()
    const r = await readWishLetter(text, image?.blob)
    const wait = Math.max(0, 1400 - (performance.now() - started))
    setTimeout(() => {
      setResult(r)
      setReading(false)
      sfx.open()
    }, wait)
  }

  const send = () => {
    if (!result) return
    const o = addWish({
      child: result.child,
      country: result.country,
      flag: FLAGS[result.country.toLowerCase()] ?? sel.flag ?? '🌍',
      toy: result.toy.replace(/^\w/, (c) => c.toUpperCase()),
      lineId: result.line,
      wish: result.summary,
      dueDays: 6,
      priority: 'normal',
    })
    sfx.whoosh()
    const os = useOS.getState()
    os.setFocus('post')
    os.toast({ icon: '✈️', title: `Wish ${o.id} sent to the workshop`, body: `${LINE_EMOJI[result.line]} ${o.toy} for ${o.child}`, tone: 'good' })
    setTimeout(() => useOS.getState().focus === 'post' && useOS.getState().setFocus(null), 5000)
    if (sel.id !== 'custom') {
      const rest = letters.filter((l) => l.id !== sel.id)
      setLetters(rest)
      if (rest[0]) setSel(rest[0])
    }
    setResult(null)
    setImage(null)
  }

  return (
    <div className="wishes">
      <aside className="inbox">
        <div className="inbox__head">
          <b>📬 Inbox</b>
          <span className="pill">{letters.length}</span>
        </div>
        {letters.map((l) => (
          <button
            key={l.id}
            className={`envelope ${sel.id === l.id ? 'is-sel' : ''}`}
            onClick={() => {
              setSel(l)
              setResult(null)
            }}
          >
            <span className="envelope__stamp" style={{ background: l.stamp }}>
              {l.flag}
            </span>
            <span>
              <b>{l.from}</b>
              <small className="muted">{l.text.split('\n').find((x) => x.length > 30)?.slice(0, 38)}…</small>
            </span>
          </button>
        ))}
        <button
          className={`envelope envelope--new ${sel.id === 'custom' ? 'is-sel' : ''}`}
          onClick={() => {
            setSel({ id: 'custom', from: 'You', flag: '✍️', stamp: '#F4F7FF', text: '' })
            setResult(null)
          }}
        >
          <span className="envelope__stamp">✍️</span>
          <span>
            <b>Write / drop a letter</b>
            <small className="muted">paste text or a child’s drawing</small>
          </span>
        </button>
      </aside>

      <section className="letter-pane">
        <div
          className={`paper ${reading ? 'is-reading' : ''}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const f = e.dataTransfer.files[0]
            if (f?.type.startsWith('image/')) setImage({ blob: f, url: URL.createObjectURL(f) })
          }}
        >
          {sel.id === 'custom' ? (
            <textarea className="paper__input" placeholder="Dear Santa, my name is… I would like…" value={custom} onChange={(e) => setCustom(e.target.value)} />
          ) : (
            <pre className="paper__text">{sel.text}</pre>
          )}
          {image && (
            <div className="paper__image">
              <img src={image.url} alt="Child's drawing" />
              <button className="icon-btn" onClick={() => setImage(null)}>
                ✕
              </button>
            </div>
          )}
          {reading && <div className="scanbeam" />}
        </div>
        <div className="letter-actions">
          <label className="chip">
            🖍️ Attach drawing
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setImage({ blob: f, url: URL.createObjectURL(f) })
              }}
            />
          </label>
          <span className={`engine engine--${mode}`}>
            {mode === 'nano' ? '● Gemini Nano · on-device' : mode === 'nano-downloadable' ? '◐ Gemini Nano · downloads on first use' : '○ Classic elf-magic (offline)'}
          </span>
          <button className="btn btn--accent" onClick={read} disabled={reading || !text.trim()}>
            {reading ? 'Jingle is reading…' : '✦ Read with Jingle'}
          </button>
        </div>
      </section>

      <section className="extract">
        <AnimatePresence mode="wait">
          {result ? (
            <motion.div key="r" className="extract__card" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
              <div className="extract__toy">{LINE_EMOJI[result.line]}</div>
              <h3 className="display">{result.toy}</h3>
              <dl>
                <dt>Child</dt>
                <dd>{result.child}</dd>
                <dt>Country</dt>
                <dd>
                  {FLAGS[result.country.toLowerCase()] ?? '🌍'} {result.country}
                </dd>
                <dt>Line</dt>
                <dd>{result.line}</dd>
              </dl>
              <div className="nice">
                <span>Nice-o-meter</span>
                <div className="nice__bar">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${result.niceScore}%` }} transition={{ duration: 1.2, ease: 'easeOut' }} />
                </div>
                <b className="mono">{result.niceScore}%</b>
              </div>
              <p className="extract__summary">“{result.summary}”</p>
              <small className="muted">read by {result.engine === 'nano' ? 'Gemini Nano (on-device, private)' : 'classic elf-magic'}</small>
              <button className="btn btn--gold" onClick={send}>
                ✈️ Send to Toy Factory
              </button>
            </motion.div>
          ) : (
            <motion.div key="e" className="extract__empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span>💌</span>
              <p>
                Jingle reads letters and drawings <b>on-device</b>, so no child’s wish ever leaves the North Pole. Then it turns them into factory orders.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  )
}
