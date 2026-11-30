import { create } from 'zustand'

export type Stage = 'design' | 'build' | 'qa' | 'wrap' | 'sleigh'
export type LineId = 'teddy' | 'train' | 'doll' | 'robot' | 'bike'

export const STAGES: { id: Stage; label: string; emoji: string; capacity: number }[] = [
  { id: 'design', label: 'Design', emoji: '📐', capacity: 7 },
  { id: 'build', label: 'Build', emoji: '🔨', capacity: 6 },
  { id: 'qa', label: 'Quality Check', emoji: '🔍', capacity: 4 },
  { id: 'wrap', label: 'Wrapping', emoji: '🎀', capacity: 5 },
  { id: 'sleigh', label: 'Sleigh Bay', emoji: '🛷', capacity: 99 },
]

export interface Line {
  id: LineId
  name: string
  emoji: string
  color: string
  elves: number
  produced: number
  target: number
  history: number[]
}

export interface Order {
  id: string
  lineId: LineId
  toy: string
  child: string
  flag: string
  country: string
  qty: number
  stage: Stage
  progress: number
  dueDays: number
  priority: 'normal' | 'high' | 'urgent'
  wrapped: boolean
  snow: number
  wish: string
}

const LINES: Line[] = [
  { id: 'teddy', name: 'Teddy Bears', emoji: '🧸', color: '#C8875A', elves: 6, produced: 18420, target: 24000, history: [] },
  { id: 'train', name: 'Wooden Trains', emoji: '🚂', color: '#FF4D6D', elves: 8, produced: 15210, target: 18000, history: [] },
  { id: 'doll', name: 'Dolls & Plush', emoji: '🪆', color: '#8B6CFF', elves: 7, produced: 20110, target: 22000, history: [] },
  { id: 'robot', name: 'Robots', emoji: '🤖', color: '#3FE0C5', elves: 3, produced: 9870, target: 16000, history: [] },
  { id: 'bike', name: 'Bicycles', emoji: '🚲', color: '#FFC857', elves: 6, produced: 7340, target: 9000, history: [] },
]

const CHILDREN: [string, string, string][] = [
  ['Mia', '🇩🇪', 'Germany'], ['Kenji', '🇯🇵', 'Japan'], ['Amara', '🇳🇬', 'Nigeria'], ['Lucas', '🇧🇷', 'Brazil'],
  ['Zsófi', '🇭🇺', 'Hungary'], ['Noah', '🇺🇸', 'USA'], ['Aanya', '🇮🇳', 'India'], ['Oskar', '🇸🇪', 'Sweden'],
  ['Léa', '🇫🇷', 'France'], ['Mateo', '🇲🇽', 'Mexico'], ['Freya', '🇳🇴', 'Norway'], ['Ali', '🇹🇷', 'Turkey'],
  ['Chloé', '🇨🇦', 'Canada'], ['Hana', '🇰🇷', 'South Korea'], ['Liam', '🇮🇪', 'Ireland'], ['Sofia', '🇮🇹', 'Italy'],
  ['Kofi', '🇬🇭', 'Ghana'], ['Ava', '🇦🇺', 'Australia'], ['Jakub', '🇵🇱', 'Poland'], ['Nina', '🇨🇿', 'Czechia'],
]

const TOYS: Record<LineId, string[]> = {
  teddy: ['Cuddly Bear', 'Polar Bear XL', 'Sleepy Bear', 'Bear in a Scarf'],
  train: ['Steam Express', 'Arctic Freight', 'Candy-Cane Line', 'Night Train'],
  doll: ['Snow Princess', 'Elf Plushie', 'Matryoshka Set', 'Ballerina'],
  robot: ['Robo-Pup', 'Dancing Bot', 'Space Rover', 'Coding Robot'],
  bike: ['Red Racer', 'Balance Bike', 'BMX Comet', 'Tandem Sleigh-Bike'],
}

const WISHES = [
  'Dear Santa, I was mostly good. Mostly.',
  'Please make it red. The fastest red.',
  'I left extra cookies this year!',
  'My little brother wants one too (but I asked first).',
  'Can it glow in the dark?',
  'I promise to share it with my cat.',
]

let seq = 4200
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
const lineIds = LINES.map((l) => l.id)

export function makeOrder(input: Partial<Order> = {}): Order {
  const partial = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<Order>
  const lineId = partial.lineId ?? pick(lineIds)
  const [child, flag, country] = pick(CHILDREN)
  const dueDays = partial.dueDays ?? 2 + Math.floor(Math.random() * 10)
  return {
    id: `W-${seq++}`,
    lineId,
    toy: pick(TOYS[lineId]),
    child,
    flag,
    country,
    qty: 250 + Math.floor(Math.random() * 4) * 250,
    stage: 'design',
    progress: Math.random() * 60,
    dueDays,
    priority: dueDays <= 1 ? 'urgent' : dueDays <= 4 ? 'high' : 'normal',
    wrapped: false,
    snow: 0,
    wish: pick(WISHES),
    ...partial,
  }
}

function seedOrders(): Order[] {
  const plan: [Stage, number][] = [['design', 5], ['build', 6], ['qa', 4], ['wrap', 3], ['sleigh', 1]]
  const out: Order[] = []
  for (const [stage, n] of plan) {
    for (let i = 0; i < n; i++) {
      const robotsBehind = stage === 'build' && i < 3
      const dueDays = robotsBehind ? i : undefined
      out.push(
        makeOrder({
          stage,
          lineId: robotsBehind ? 'robot' : undefined,
          dueDays,
          priority: robotsBehind ? (i <= 1 ? 'urgent' : 'high') : undefined,
          progress: stage === 'sleigh' ? 100 : stage === 'wrap' && i === 0 ? 100 : Math.random() * 85,
          wrapped: stage === 'sleigh',
          snow: robotsBehind ? 55 + i * 10 : 0,
        }),
      )
    }
  }
  return out.map((o) => ({ ...o, priority: o.dueDays <= 1 ? 'urgent' : o.dueDays <= 4 ? 'high' : 'normal' }))
}

export interface FactoryEvent {
  id: number
  kind: 'wish' | 'ready' | 'launch'
  text: string
}

interface FactoryState {
  lines: Line[]
  orders: Order[]
  freeElves: number
  delivered: number
  wrappedToday: number
  tickCount: number
  lastEvent: FactoryEvent | null
  tick: () => void
  moveOrder: (id: string, stage: Stage) => void
  boostLine: (id: LineId, delta: number) => number
  wrapOrder: (id: string) => void
  wrapAllReady: () => number
  advanceReady: () => number
  launchSleigh: () => { wishes: number; toys: number }
  brushSnow: (id: string) => void
  spawnWish: () => Order
  addWish: (partial: Partial<Order>) => Order
}

export const NEXT: Record<Stage, Stage | null> = { design: 'build', build: 'qa', qa: 'wrap', wrap: 'sleigh', sleigh: null }
const STAGE_EFFORT: Record<Stage, number> = { design: 1.3, build: 0.9, qa: 1.6, wrap: 2.2, sleigh: 0 }
let eventSeq = 0
const ev = (kind: FactoryEvent['kind'], text: string): FactoryEvent => ({ id: ++eventSeq, kind, text })

export const useFactory = create<FactoryState>((set, get) => ({
  lines: LINES.map((l) => ({ ...l, history: Array.from({ length: 16 }, () => Math.round((l.elves / 5) * 40 + Math.random() * 14)) })),
  orders: seedOrders(),
  freeElves: 9,
  delivered: 1284000,
  wrappedToday: 312,
  tickCount: 0,
  lastEvent: null,

  tick: () => {
    const { lines, orders, tickCount } = get()
    const activeByLine: Record<string, number> = {}
    for (const o of orders) if (o.stage !== 'sleigh') activeByLine[o.lineId] = (activeByLine[o.lineId] ?? 0) + 1
    const nextOrders = orders.map((o) => {
      if (o.stage === 'sleigh') return o
      const line = lines.find((l) => l.id === o.lineId)!
      const load = activeByLine[o.lineId] ?? 1
      const rate = (STAGE_EFFORT[o.stage] * line.elves) / Math.max(1, load) / 1.6
      const progress = Math.min(100, o.progress + rate * (0.6 + Math.random() * 0.8))
      const neglected = progress >= 100 || isLate(o)
      const snow = neglected ? Math.min(100, o.snow + 1.2) : Math.max(0, o.snow - 0.5)
      return { ...o, progress, snow }
    })
    const nextLines =
      tickCount % 4 === 0
        ? lines.map((l) => {
            const load = activeByLine[l.id] ?? 1
            const throughput = Math.round((l.elves / Math.max(1, load)) * 40 + Math.random() * 12)
            return { ...l, history: [...l.history.slice(-23), throughput], produced: l.produced + Math.round(l.elves * Math.random() * 3) }
          })
        : lines
    set({ orders: nextOrders, lines: nextLines, tickCount: tickCount + 1 })
    if (tickCount > 0 && tickCount % 25 === 0) get().spawnWish()
  },

  spawnWish: () => get().addWish({}),

  addWish: (partial) => {
    const o = makeOrder({ progress: 0, ...partial })
    set((s) => ({ orders: [...s.orders, o], lastEvent: ev('wish', `New wish from ${o.child} ${o.flag} — ${o.toy}`) }))
    return o
  },

  moveOrder: (id, stage) =>
    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === id && o.stage !== stage
          ? { ...o, stage, progress: stage === 'sleigh' ? 100 : 0, wrapped: stage === 'sleigh', snow: 0 }
          : o,
      ),
    })),

  boostLine: (id, delta) => {
    const { freeElves, lines } = get()
    const line = lines.find((l) => l.id === id)
    if (!line) return 0
    const applied = delta > 0 ? Math.min(delta, freeElves) : Math.max(delta, -(line.elves - 1))
    if (applied === 0) return 0
    set({ freeElves: freeElves - applied, lines: lines.map((l) => (l.id === id ? { ...l, elves: l.elves + applied } : l)) })
    return applied
  },

  wrapOrder: (id) =>
    set((s) => ({
      wrappedToday: s.wrappedToday + 1,
      orders: s.orders.map((o) => (o.id === id ? { ...o, stage: 'sleigh', wrapped: true, progress: 100, snow: 0 } : o)),
    })),

  wrapAllReady: () => {
    const ready = get().orders.filter((o) => o.stage === 'wrap' && o.progress >= 100)
    ready.forEach((o) => get().wrapOrder(o.id))
    return ready.length
  },

  advanceReady: () => {
    const n = get().orders.filter((o) => o.progress >= 100 && o.stage !== 'sleigh' && o.stage !== 'wrap').length
    set((s) => ({
      orders: s.orders.map((o) =>
        o.progress < 100 || o.stage === 'sleigh' || o.stage === 'wrap' ? o : { ...o, stage: NEXT[o.stage]!, progress: 0, snow: 0 },
      ),
    }))
    return n
  },

  launchSleigh: () => {
    const loaded = get().orders.filter((o) => o.stage === 'sleigh')
    if (!loaded.length) return { wishes: 0, toys: 0 }
    const toys = loaded.reduce((a, o) => a + o.qty, 0)
    set((s) => ({
      delivered: s.delivered + toys,
      orders: s.orders.filter((o) => o.stage !== 'sleigh'),
      lines: s.lines.map((l) => ({ ...l, produced: l.produced + loaded.filter((o) => o.lineId === l.id).reduce((a, o) => a + o.qty, 0) })),
      lastEvent: ev('launch', `Sleigh launched with ${loaded.length} wishes · ${toys.toLocaleString()} toys`),
    }))
    return { wishes: loaded.length, toys }
  },

  brushSnow: (id) => set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, snow: 0 } : o)) })),
}))

export const isLate = (o: Order) => o.dueDays <= 1 && (o.stage === 'design' || o.stage === 'build')

export function lineHealth(line: Line, orders: Order[]) {
  const load = orders.filter((o) => o.lineId === line.id && o.stage !== 'sleigh').length
  const ratio = line.elves / Math.max(1, load)
  const late = orders.filter((o) => o.lineId === line.id && isLate(o)).length
  const status: 'ok' | 'busy' | 'bottleneck' = late >= 2 || ratio < 0.9 ? 'bottleneck' : ratio < 1.5 ? 'busy' : 'ok'
  return { load, ratio, late, status }
}

export function workshopHealth(lines: Line[], orders: Order[]) {
  const statuses = lines.map((l) => lineHealth(l, orders).status)
  const bottlenecks = statuses.filter((s) => s === 'bottleneck').length
  const busy = statuses.filter((s) => s === 'busy').length
  const snow = orders.reduce((a, o) => a + o.snow, 0) / Math.max(1, orders.length)
  const score = Math.round(Math.max(0, Math.min(100, 100 - bottlenecks * 12 - busy * 3 - snow * 0.35)))
  const mood: 'calm' | 'busy' | 'strained' = bottlenecks >= 2 || score < 60 ? 'strained' : bottlenecks === 1 || score < 82 ? 'busy' : 'calm'
  return { score, bottlenecks, mood }
}
