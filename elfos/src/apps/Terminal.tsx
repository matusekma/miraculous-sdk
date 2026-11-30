import { useEffect, useRef, useState } from 'react'
import { askJingle, runActions, verdict, workshopSnapshot, launchSleigh } from '../ai/jingle'
import { useFactory, type LineId } from '../store/factory'
import { useOS } from '../store/os'
import { sfx } from '../lib/sfx'

type Line = { kind: 'in' | 'out' | 'err' | 'art'; text: string }

const NEOFETCH = `        .            tinsel@northpole
       /*\\           ----------------
      /o  \\          OS: ElfOS 24.12 "Aurora"
     /  * o\\         Host: Santa's Workshop, 90°N
    /o  *   \\        Kernel: gingerbread-6.12
   /____o____\\       Uptime: 1,681 years
       |_|           Shell: elfsh 3.0
                     CPU: Christmas Spirit (∞ cores)
                     Memory: 640K cookies`

const HELP = `Commands:
  help                 this list
  neofetch             system info
  status               workshop health
  lines                production lines
  boost <line> [n]     assign spare elves (teddy|train|doll|robot|bike)
  wrap                 wrap all ready presents
  launch               launch the sleigh
  naughty <name>       consult the ledger
  jingle <question>    ask the AI copilot
  shake                shake the snow globe
  grinch               start a security drill
  cocoa                ☕
  clear                clear screen`

export function TerminalApp() {
  const [lines, setLines] = useState<Line[]>([
    { kind: 'art', text: NEOFETCH },
    { kind: 'out', text: 'Welcome to elfsh. Type `help` to see the magic words.' },
  ])
  const [input, setInput] = useState('')
  const [hist, setHist] = useState<string[]>([])
  const [hi, setHi] = useState(-1)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView()
  }, [lines])

  const out = (text: string, kind: Line['kind'] = 'out') => setLines((l) => [...l, { kind, text }])

  const run = async (raw: string) => {
    const cmd = raw.trim()
    if (!cmd) return
    setLines((l) => [...l, { kind: 'in', text: cmd }])
    setHist((h) => [cmd, ...h])
    setHi(-1)
    const [c, ...args] = cmd.split(/\s+/)
    const f = useFactory.getState()
    const os = useOS.getState()
    switch (c.toLowerCase()) {
      case 'help':
        return out(HELP)
      case 'clear':
        return setLines([])
      case 'neofetch':
        return out(NEOFETCH, 'art')
      case 'whoami':
        return out('tinsel — Senior Toy Engineer, Robotics Guild (nice list: ✅)')
      case 'status': {
        const s = workshopSnapshot()
        return out(`health ${s.workshopScore}/100 (${s.mood}) · ${Math.ceil(s.daysToLaunch)} days to launch · spare elves ${s.spareElves} · sleigh ${s.loadedOnSleigh} wishes`)
      }
      case 'lines':
        return out(
          workshopSnapshot()
            .lines.map((l) => `${l.id.padEnd(6)} ${String(l.elves).padStart(2)} elves  ${String(l.openOrders).padStart(2)} open  ${l.status.toUpperCase().padEnd(10)} ${l.progressToTarget}`)
            .join('\n'),
        )
      case 'boost': {
        const id = args[0] as LineId
        if (!f.lines.some((l) => l.id === id)) return out('usage: boost <teddy|train|doll|robot|bike> [n]', 'err')
        const n = f.boostLine(id, Number(args[1] ?? 2))
        return out(n ? `+${n} elves → ${id}. conveyor speed increased.` : 'no spare elves available', n ? 'out' : 'err')
      }
      case 'wrap':
        runActions([{ type: 'wrap_all' }])
        return out('🎀 wrapping…')
      case 'launch':
        launchSleigh()
        return out('🛷 3… 2… 1… liftoff!')
      case 'naughty':
      case 'nice':
        return out(args[0] ? `${args[0]}: ${verdict(args[0])}` : 'usage: naughty <name>', args[0] ? 'out' : 'err')
      case 'shake':
        os.shake()
        sfx.shake()
        return out('❄️ *shake shake shake*')
      case 'grinch':
        os.setGrinch(true)
        return out('⚠️ GRINCH DRILL INITIATED. Defend the workshop!', 'err')
      case 'cocoa':
        return out('☕ brewing… marshmallows: 3 · whipped cream: yes · morale +10')
      case 'sudo':
        return out('sudo: elves do not need sudo. Santa already trusts you. 🎅')
      case 'rm':
        return out('rm: cannot remove "christmas": Operation not permitted (it is eternal)', 'err')
      case 'jingle': {
        const q = args.join(' ')
        if (!q) return out('usage: jingle <question>', 'err')
        out('✦ thinking…')
        const r = await askJingle(q)
        out(`✦ ${r.reply}  [${r.engine === 'nano' ? 'gemini-nano' : 'classic'}]`)
        runActions(r.actions)
        return
      }
      default:
        return out(`elfsh: command not found: ${c}. Try "help".`, 'err')
    }
  }

  return (
    <div className="terminal" onClick={() => document.getElementById('elfsh-input')?.focus()}>
      {lines.map((l, i) => (
        <pre key={i} className={`term term--${l.kind}`}>
          {l.kind === 'in' ? <span className="term__prompt">tinsel@northpole ~ ❄ </span> : null}
          {l.text}
        </pre>
      ))}
      <div className="term__row">
        <span className="term__prompt">tinsel@northpole ~ ❄ </span>
        <input
          id="elfsh-input"
          autoFocus
          spellCheck={false}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              void run(input)
              setInput('')
            } else if (e.key === 'ArrowUp') {
              const n = Math.min(hist.length - 1, hi + 1)
              setHi(n)
              setInput(hist[n] ?? '')
            } else if (e.key === 'ArrowDown') {
              const n = Math.max(-1, hi - 1)
              setHi(n)
              setInput(n < 0 ? '' : hist[n])
            }
          }}
        />
      </div>
      <div ref={end} />
    </div>
  )
}
