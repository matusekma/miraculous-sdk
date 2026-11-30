import { lineHealth, useFactory, workshopHealth, type LineId } from '../store/factory'
import { daysToLaunch, useOS, type AppId } from '../store/os'
import { sfx } from '../lib/sfx'
import { celebrate } from '../lib/celebrate'

/* ------------------------------------------------------------------ Chrome built-in AI (Gemini Nano) */

interface LMSession {
  prompt: (input: unknown, opts?: { responseConstraint?: object; signal?: AbortSignal }) => Promise<string>
  destroy?: () => void
}
interface LMStatic {
  availability: (opts?: object) => Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>
  create: (opts?: object) => Promise<LMSession>
}
const LM = (): LMStatic | undefined => (globalThis as unknown as { LanguageModel?: LMStatic }).LanguageModel

export type AIMode = 'nano' | 'nano-downloadable' | 'classic'

const TEXT_OPTS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}
const IMAGE_OPTS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }, { type: 'image' }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

export async function detectAI(): Promise<AIMode> {
  try {
    const lm = LM()
    if (!lm) return 'classic'
    const a = await lm.availability(TEXT_OPTS)
    if (a === 'available') return 'nano'
    if (a === 'downloadable' || a === 'downloading') return 'nano-downloadable'
  } catch {
    /* fall through */
  }
  return 'classic'
}

let session: Promise<LMSession> | null = null
function getSession() {
  if (!session) {
    session = LM()!
      .create({ ...TEXT_OPTS, initialPrompts: [{ role: 'system', content: SYSTEM }] })
      .catch((e) => {
        session = null
        throw e
      })
  }
  return session
}

/* ------------------------------------------------------------------ actions */

export type JingleAction =
  | { type: 'open_app'; app: AppId }
  | { type: 'boost_line'; line: LineId; elves: number }
  | { type: 'show_late' }
  | { type: 'advance_ready' }
  | { type: 'wrap_all' }
  | { type: 'launch_sleigh' }
  | { type: 'shake' }
  | { type: 'time_travel'; days: number }
  | { type: 'grinch_drill' }
  | { type: 'none' }

const LINE_IDS: LineId[] = ['teddy', 'train', 'doll', 'robot', 'bike']
const APP_IDS: AppId[] = ['factory', 'terminal', 'reindeer', 'about', 'wishes']

const SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string', description: 'Short, warm, witty answer as Jingle the elf (max 2 sentences).' },
    actions: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['open_app', 'boost_line', 'show_late', 'advance_ready', 'wrap_all', 'launch_sleigh', 'shake', 'time_travel', 'grinch_drill', 'none'],
          },
          app: { type: 'string', enum: APP_IDS },
          line: { type: 'string', enum: LINE_IDS },
          elves: { type: 'integer', minimum: 1, maximum: 9 },
          days: { type: 'number', minimum: 0, maximum: 365 },
        },
        required: ['type'],
      },
    },
  },
  required: ['reply', 'actions'],
}

const SYSTEM = `You are Jingle, the cheerful AI copilot built into ElfOS, the operating system of Santa's North Pole workshop.
You help elves by answering questions about the workshop and by triggering OS actions.
Available actions:
- open_app(app): factory = Toy Factory Control, wishes = Wish Post Office, reindeer = Reindeer Stables, terminal = elfsh terminal, about = About ElfOS brand book
- boost_line(line, elves): move spare elves to a production line (teddy, train, doll, robot, bike)
- show_late: open the factory filtered to late orders
- advance_ready: push every finished order to its next stage
- wrap_all: wrap every order that finished in the Wrapping stage
- launch_sleigh: launch the sleigh with all loaded presents
- shake: shake the snow globe (fun / clears the mind)
- time_travel(days): preview ElfOS N days before Christmas Eve launch (0 = launch night)
- grinch_drill: start a Grinch security drill
Use actions only when the elf asks for something to happen or it clearly helps. Answer with numbers from the live state. Keep replies short, playful, and helpful.`

export function workshopSnapshot() {
  const f = useFactory.getState()
  const health = workshopHealth(f.lines, f.orders)
  return {
    daysToLaunch: Math.round(daysToLaunch() * 10) / 10,
    spareElves: f.freeElves,
    workshopScore: health.score,
    mood: health.mood,
    lines: f.lines.map((l) => {
      const h = lineHealth(l, f.orders)
      return { id: l.id, name: l.name, elves: l.elves, openOrders: h.load, lateOrders: h.late, status: h.status, progressToTarget: `${Math.round((l.produced / l.target) * 100)}%` }
    }),
    stages: ['design', 'build', 'qa', 'wrap', 'sleigh'].map((s) => ({ stage: s, orders: f.orders.filter((o) => o.stage === s).length })),
    readyToAdvance: f.orders.filter((o) => o.progress >= 100 && o.stage !== 'sleigh' && o.stage !== 'wrap').length,
    readyToWrap: f.orders.filter((o) => o.stage === 'wrap' && o.progress >= 100).length,
    loadedOnSleigh: f.orders.filter((o) => o.stage === 'sleigh').length,
    toysDelivered: f.delivered,
  }
}

export interface JingleResult {
  reply: string
  actions: JingleAction[]
  engine: 'nano' | 'classic'
}

export async function askJingle(text: string): Promise<JingleResult> {
  if ((await detectAI()) !== 'classic') {
    try {
      const s = await getSession()
      const raw = await s.prompt(`Live workshop state (JSON): ${JSON.stringify(workshopSnapshot())}\n\nElf says: "${text}"`, {
        responseConstraint: SCHEMA,
      })
      const parsed = JSON.parse(raw) as { reply: string; actions: JingleAction[] }
      return { reply: parsed.reply, actions: (parsed.actions ?? []).filter((a) => a.type !== 'none'), engine: 'nano' }
    } catch (e) {
      console.warn('[Jingle] on-device AI failed, falling back', e)
    }
  }
  return { ...classicBrain(text), engine: 'classic' }
}

/* ------------------------------------------------------------------ classic (offline) brain */

const LINE_WORDS: [RegExp, LineId][] = [
  [/teddy|bear|plush bear/, 'teddy'],
  [/train|rail|express/, 'train'],
  [/doll|plush|princess/, 'doll'],
  [/robot|bot|rover/, 'robot'],
  [/bike|bicycle|cycle/, 'bike'],
]

function worstLine(): LineId {
  const f = useFactory.getState()
  return [...f.lines].sort((a, b) => lineHealth(a, f.orders).ratio - lineHealth(b, f.orders).ratio)[0].id
}

export function classicBrain(input: string): { reply: string; actions: JingleAction[] } {
  const t = input.toLowerCase()
  const snap = workshopSnapshot()
  const lineFor = () => LINE_WORDS.find(([re]) => re.test(t))?.[1]
  const lineName = (id: LineId) => snap.lines.find((l) => l.id === id)!.name

  if (/grinch|hack|intrud|security/.test(t)) return { reply: 'Sounding the Grinch alarm! Grab your candy canes, this is a drill. 🟢', actions: [{ type: 'grinch_drill' }] }
  if (/shake|snow ?globe|calm|relax|breathe/.test(t)) return { reply: 'Whee! Snow globe shaken. Deep breath, it smells like gingerbread. ❄️', actions: [{ type: 'shake' }] }
  if (/time ?travel|christmas eve|launch night|july|summer|preview|future/.test(t)) {
    const n = t.match(/(\d+)\s*day/)
    const days = n ? Number(n[1]) : /july|summer/.test(t) ? 170 : /now|today|reset|back/.test(t) ? -1 : 0.2
    if (days < 0) return { reply: 'Back to the present! The cocoa is still warm. ☕', actions: [{ type: 'time_travel', days: -1 }] }
    return { reply: days < 1 ? 'Fast-forwarding to Launch Night. Hold on to your hat! 🎅' : `Jumping to ${days} days before launch. ⏳`, actions: [{ type: 'time_travel', days }] }
  }
  if (/boost|speed|more elves|help|assign|reinforce/.test(t)) {
    const line = lineFor() ?? worstLine()
    if (snap.spareElves === 0) return { reply: `No spare elves left. Everyone is already elbow-deep in glitter. Try moving elves from a calmer line to ${lineName(line)}.`, actions: [{ type: 'open_app', app: 'factory' }] }
    const elves = Math.min(3, snap.spareElves)
    return { reply: `Sending ${elves} spare elves to ${lineName(line)}. Watch the conveyor belt speed up! 🏃`, actions: [{ type: 'boost_line', line, elves }] }
  }
  if (/launch|fly|deliver|take ?off/.test(t)) {
    if (!snap.loadedOnSleigh) return { reply: 'The sleigh is empty. Wrap a few presents first! 🎁', actions: [{ type: 'open_app', app: 'factory' }] }
    return { reply: `Launching the sleigh with ${snap.loadedOnSleigh} wishes on board. Rudolph, nose on! 🛷`, actions: [{ type: 'launch_sleigh' }] }
  }
  if (/wrap/.test(t)) {
    return snap.readyToWrap
      ? { reply: `Wrapping ${snap.readyToWrap} finished orders with extra bows. 🎀`, actions: [{ type: 'wrap_all' }] }
      : { reply: 'Nothing is ready to wrap yet. The ribbons are on standby. 🎀', actions: [{ type: 'open_app', app: 'factory' }] }
  }
  if (/advance|push|move|next stage|ready/.test(t)) return { reply: `Pushing ${snap.readyToAdvance} finished orders to their next stage. ➡️`, actions: [{ type: 'advance_ready' }] }
  if (/late|behind|bottleneck|slow|problem|risk|worr/.test(t)) {
    const bad = snap.lines.filter((l) => l.status === 'bottleneck')
    const late = snap.lines.reduce((a, l) => a + l.lateOrders, 0)
    const msg = bad.length
      ? `${bad.map((l) => l.name).join(' and ')} ${bad.length > 1 ? 'are' : 'is'} the bottleneck: ${late} late orders, only ${bad[0].elves} elves. Want me to boost ${bad[0].name}?`
      : `All lines are flowing. ${late} orders are a bit late, nothing scary. ✨`
    return { reply: msg, actions: [{ type: 'show_late' }] }
  }
  if (/naughty|nice/.test(t)) {
    const name = input.match(/(?:is|about|check)\s+([A-Z][a-z]+)/)?.[1] ?? 'that child'
    return { reply: `Checking the ledger for ${name}… ${verdict(name)}`, actions: [] }
  }
  if (/factory|workshop|production|kanban|orders/.test(t)) return { reply: 'Opening Toy Factory Control. 🏭', actions: [{ type: 'open_app', app: 'factory' }] }
  if (/letter|wish|mail|post/.test(t)) return { reply: 'Opening the Wish Post Office. Fresh letters inside! 💌', actions: [{ type: 'open_app', app: 'wishes' }] }
  if (/reindeer|rudolph|stable|dasher|blitzen/.test(t)) return { reply: 'Opening the Reindeer Stables. Mind the carrots. 🦌', actions: [{ type: 'open_app', app: 'reindeer' }] }
  if (/terminal|shell|console|hacker/.test(t)) return { reply: 'Opening elfsh. Type `help` for the magic words. 💻', actions: [{ type: 'open_app', app: 'terminal' }] }
  if (/brand|logo|about|identity|colou?r/.test(t)) return { reply: 'Here is the ElfOS brand book: the hat that is also a power button. 🎩⏻', actions: [{ type: 'open_app', app: 'about' }] }
  if (/cocoa|break|tired|coffee/.test(t)) return { reply: 'Cocoa break booked for 15:00. Marshmallows are confirmed. ☕', actions: [] }
  if (/status|how|overview|summary|doing|today|report/.test(t)) {
    const bad = snap.lines.find((l) => l.status === 'bottleneck')
    return {
      reply: `Workshop health is ${snap.workshopScore}/100 (${snap.mood}). ${Math.ceil(snap.daysToLaunch)} days to launch, ${snap.loadedOnSleigh} wishes on the sleigh.${bad ? ` Keep an eye on ${bad.name}.` : ''}`,
      actions: [],
    }
  }
  return { reply: "I'm Jingle! Try: “what's behind?”, “boost robots”, “wrap everything”, “launch the sleigh” or “time travel to Christmas Eve”.", actions: [] }
}

export function verdict(name: string) {
  const h = [...name.toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7)
  const score = 40 + (h % 61)
  return score > 55 ? `NICE ✅ (${score}% nice, cookie-sharing detected)` : `Mostly nice 🤏 (${score}%, one suspicious sock incident)`
}

/* ------------------------------------------------------------------ executor */

export function runActions(actions: JingleAction[]) {
  const os = useOS.getState()
  const f = useFactory.getState()
  for (const a of actions) {
    switch (a.type) {
      case 'open_app':
        if (APP_IDS.includes(a.app)) os.open(a.app)
        break
      case 'boost_line': {
        const n = f.boostLine(a.line, a.elves ?? 3)
        os.open('factory')
        os.setFocus('factory')
        os.toast({ icon: '🏃', title: n ? `+${n} elves → ${f.lines.find((l) => l.id === a.line)?.name}` : 'No spare elves', tone: n ? 'good' : 'warn' })
        break
      }
      case 'show_late':
        os.setFactoryFilter({ lateOnly: true, stage: null })
        os.open('factory')
        os.setFocus('factory')
        break
      case 'advance_ready': {
        const n = f.advanceReady()
        os.open('factory')
        os.toast({ icon: '➡️', title: `${n} orders advanced`, tone: 'good' })
        break
      }
      case 'wrap_all': {
        const n = f.wrapAllReady()
        if (n) {
          sfx.wrap()
          celebrate(0.5)
        }
        os.toast({ icon: '🎁', title: `${n} presents wrapped`, tone: 'good' })
        break
      }
      case 'launch_sleigh':
        launchSleigh()
        break
      case 'shake':
        os.shake()
        sfx.shake()
        break
      case 'time_travel':
        os.setDaysToLaunch(a.days < 0 ? null : a.days)
        break
      case 'grinch_drill':
        os.setGrinch(true)
        break
    }
  }
}

export function launchSleigh() {
  const os = useOS.getState()
  const r = useFactory.getState().launchSleigh()
  if (!r.wishes) {
    os.toast({ icon: '🛷', title: 'Sleigh is empty', body: 'Wrap some presents first.', tone: 'warn' })
    return
  }
  const visible = (Object.keys(os.windows) as AppId[]).filter((id) => !os.windows[id]!.minimized)
  os.showDesktop()
  os.launch()
  os.setFocus('launch')
  setTimeout(() => visible.forEach((id) => useOS.getState().windows[id]?.minimized && useOS.getState().open(id)), 6800)
  sfx.whoosh()
  setTimeout(() => sfx.jingle(), 400)
  celebrate(1)
  os.toast({ icon: '🛷', title: `Sleigh away! ${r.wishes} wishes`, body: `${r.toys.toLocaleString()} toys on their way`, tone: 'good' })
  setTimeout(() => useOS.getState().focus === 'launch' && useOS.getState().setFocus(null), 6500)
}

/* ------------------------------------------------------------------ wish letter reader */

export interface ParsedWish {
  child: string
  country: string
  toy: string
  line: LineId
  niceScore: number
  summary: string
}

const WISH_SCHEMA = {
  type: 'object',
  properties: {
    child: { type: 'string' },
    country: { type: 'string' },
    toy: { type: 'string', description: 'The main toy wished for' },
    line: { type: 'string', enum: LINE_IDS, description: 'Closest production line' },
    niceScore: { type: 'integer', minimum: 0, maximum: 100 },
    summary: { type: 'string', description: 'One warm sentence summarizing the wish for the elves' },
  },
  required: ['child', 'country', 'toy', 'line', 'niceScore', 'summary'],
}

export async function readWishLetter(letter: string, image?: Blob): Promise<ParsedWish & { engine: 'nano' | 'classic' }> {
  const lm = LM()
  if (lm) {
    try {
      const opts = image ? IMAGE_OPTS : TEXT_OPTS
      if ((await lm.availability(opts)) !== 'unavailable') {
        const s = await lm.create(opts)
        const instruction = `You are the Wish Post Office of the North Pole. Extract the wish from this child's letter${image ? ' or drawing' : ''}. Unknown fields: guess kindly ("Unknown" for country). Lines: teddy (bears), train, doll (dolls & plush), robot (robots & tech), bike (bicycles & ride-ons).`
        const content = image
          ? [{ role: 'user', content: [{ type: 'text', value: `${instruction}\n\n${letter}` }, { type: 'image', value: image }] }]
          : `${instruction}\n\nLetter:\n${letter}`
        const raw = await s.prompt(content, { responseConstraint: WISH_SCHEMA })
        s.destroy?.()
        return { ...(JSON.parse(raw) as ParsedWish), engine: 'nano' }
      }
    } catch (e) {
      console.warn('[Jingle] wish reader fallback', e)
    }
  }
  return { ...classicWish(letter, !!image), engine: 'classic' }
}

function classicWish(letter: string, hasImage: boolean): ParsedWish {
  const t = letter.toLowerCase()
  const line = LINE_WORDS.find(([re]) => re.test(t))?.[1] ?? (hasImage ? 'train' : 'teddy')
  const child = letter.match(/(?:my name is|i am|i'm|love,|from)\s+([A-ZÀ-Ž][a-zà-ž]+)/i)?.[1] ?? letter.match(/\n\s*([A-Z][a-z]+)\s*$/)?.[1] ?? 'A mystery child'
  const country = letter.match(/(?:from|in|live in)\s+(Germany|Japan|Hungary|Nigeria|France|Brazil|India|Canada|Mexico|Norway|Sweden|Italy|Spain|USA|Poland|Ghana|Kenya|Australia)/i)?.[1] ?? 'Unknown'
  const toyMatch = letter.match(/(?:wish for|want|would like|like)\s+(?:a|an|the)?\s*([a-z\- ]{3,30}?)(?:[.,!]|\s+(?:and|please|for))/i)?.[1]
  const nice = 60 + (/please|thank|share|kind|help/.test(t) ? 25 : 0) + (/cookie/.test(t) ? 10 : 0) - (/brother|sister/.test(t) && /hit|fight/.test(t) ? 20 : 0)
  return {
    child,
    country,
    toy: toyMatch ? toyMatch.trim().replace(/^\w/, (c) => c.toUpperCase()) : { teddy: 'Teddy Bear', train: 'Toy Train', doll: 'Doll', robot: 'Robot', bike: 'Bicycle' }[line],
    line,
    niceScore: Math.min(100, nice),
    summary: hasImage ? 'A hand-drawn wish full of crayon enthusiasm.' : 'A heartfelt wish written with care (and maybe a cookie crumb).',
  }
}

