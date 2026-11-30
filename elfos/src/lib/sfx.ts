import { useOS } from '../store/os'

let ctx: AudioContext | null = null
const ac = () => {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function bell(freq: number, when = 0, dur = 1.6, gain = 0.18) {
  const c = ac()
  const t = c.currentTime + when
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  out.connect(c.destination)
  for (const [ratio, g] of [[1, 1], [2.76, 0.35], [5.4, 0.12], [0.5, 0.25]] as const) {
    const o = c.createOscillator()
    const og = c.createGain()
    o.type = 'sine'
    o.frequency.value = freq * ratio
    og.gain.value = g
    o.connect(og).connect(out)
    o.start(t)
    o.stop(t + dur)
  }
}

function noise(dur: number, from: number, to: number, gain = 0.08) {
  const c = ac()
  const t = c.currentTime
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 1.2
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t)
}

const N = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G4: 392 }

const guard = (fn: () => void) => () => {
  if (useOS.getState().muted) return
  try {
    fn()
  } catch {
    /* audio is decorative */
  }
}

export const sfx = {
  unlock: () => ac(),
  boot: guard(() => {
    ;[N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => bell(f, i * 0.12, 2.4, 0.12))
  }),
  jingle: guard(() => {
    // "Jingle bells, jingle bells"
    const seq = [N.E5, N.E5, N.E5, 0, N.E5, N.E5, N.E5, 0, N.E5, N.G5, N.C5, N.D5, N.E5]
    seq.forEach((f, i) => f && bell(f, i * 0.16, 0.9, 0.1))
  }),
  pop: guard(() => bell(N.A5, 0, 0.35, 0.08)),
  open: guard(() => {
    bell(N.G5, 0, 0.5, 0.06)
    bell(N.C6, 0.06, 0.6, 0.05)
  }),
  close: guard(() => bell(N.G4 * 2, 0, 0.35, 0.05)),
  wrap: guard(() => {
    noise(0.35, 3000, 600, 0.12)
    ;[N.C6, N.E6].forEach((f, i) => bell(f, 0.25 + i * 0.09, 1, 0.09))
  }),
  whoosh: guard(() => noise(1.4, 300, 4000, 0.16)),
  shake: guard(() => {
    noise(0.8, 6000, 1500, 0.07)
    ;[N.E6, N.C6, N.A5, N.G5, N.E5].forEach((f, i) => bell(f, i * 0.07, 0.8, 0.05))
  }),
  alarm: guard(() => {
    const c = ac()
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'square'
    o.frequency.setValueAtTime(220, c.currentTime)
    for (let i = 0; i < 6; i++) o.frequency.setValueAtTime(i % 2 ? 180 : 240, c.currentTime + i * 0.18)
    g.gain.setValueAtTime(0.04, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.1)
    o.connect(g).connect(c.destination)
    o.start()
    o.stop(c.currentTime + 1.1)
  }),
  zap: guard(() => {
    noise(0.15, 5000, 800, 0.1)
    bell(N.C6, 0.05, 0.4, 0.07)
  }),
  // A soft "fwip" — the candy-cane blaster lobbing a snowball.
  snowball: guard(() => {
    noise(0.22, 2600, 400, 0.09)
    bell(N.G5, 0.02, 0.22, 0.05)
  }),
  // A dull low thud — the player taking a hit.
  thud: guard(() => {
    const c = ac()
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(160, c.currentTime)
    o.frequency.exponentialRampToValueAtTime(60, c.currentTime + 0.18)
    g.gain.setValueAtTime(0.14, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.22)
    o.connect(g).connect(c.destination)
    o.start()
    o.stop(c.currentTime + 0.24)
  }),
}
