import { Logo } from '../components/Logo'

const PALETTE = [
  { name: 'Polar Night', hex: '#060B1D', use: 'Canvas, the sky' },
  { name: 'Deep Navy', hex: '#0B1530', use: 'Surfaces' },
  { name: 'Aurora Teal', hex: '#3FE0C5', use: 'Primary accent, “calm”' },
  { name: 'Aurora Violet', hex: '#8B6CFF', use: 'AI · Jingle' },
  { name: 'Candy Red', hex: '#FF4D6D', use: 'Alerts only' },
  { name: 'Star Gold', hex: '#FFC857', use: 'Celebration, rewards' },
  { name: 'Fresh Snow', hex: '#F4F7FF', use: 'Text, light' },
]

const PRINCIPLES = [
  ['🌌', 'The world is the dashboard', 'Data lives in the village: aurora = health, smoke = bottlenecks, conveyor speed = elves at work.'],
  ['⏳', 'The OS feels the season', 'Calm in July, electric on Christmas Eve. Urgency is a design variable.'],
  ['🎁', 'Finishing feels like giving', 'Work gets wrapped, not deleted. Neglected work collects snow.'],
  ['✦', 'AI that stays at the Pole', 'Jingle runs on-device (Gemini Nano). No wish ever leaves the North Pole.'],
]

export function AboutApp() {
  return (
    <div className="about">
      <section className="about__hero">
        <Logo size={130} animated />
        <div>
          <h1 className="display about__title">
            Elf<span>OS</span>
          </h1>
          <p className="about__tag">Ho-ho-hOS. Powered by Christmas spirit.</p>
          <p className="muted">
            Version 24.12 “Aurora” · The operating system of the North Pole. The mark is an <b>elf hat that is also a power button</b>: every workday starts by putting on the hat.
          </p>
        </div>
      </section>

      <h3 className="about__h">Palette: Aurora Night</h3>
      <div className="swatches">
        {PALETTE.map((p) => (
          <button key={p.hex} className="swatch" onClick={() => navigator.clipboard?.writeText(p.hex)} title="Copy hex">
            <span className="swatch__color" style={{ background: p.hex }} />
            <b>{p.name}</b>
            <small className="mono">{p.hex}</small>
            <small className="muted">{p.use}</small>
          </button>
        ))}
      </div>

      <h3 className="about__h">Typography</h3>
      <div className="type">
        <div>
          <span className="display type__big">Fraunces</span>
          <small className="muted">Display · storybook warmth</small>
        </div>
        <div>
          <span className="type__big" style={{ fontFamily: 'Nunito' }}>
            Nunito
          </span>
          <small className="muted">Interface · round & friendly</small>
        </div>
        <div>
          <span className="mono type__big">JetBrains Mono</span>
          <small className="muted">Data · precise</small>
        </div>
      </div>

      <h3 className="about__h">Design principles</h3>
      <div className="principles">
        {PRINCIPLES.map(([i, t, d]) => (
          <div key={t} className="principle">
            <span>{i}</span>
            <b>{t}</b>
            <p className="muted small">{d}</p>
          </div>
        ))}
      </div>
      <p className="muted tiny about__foot">Built with React, Three.js (react-three-fiber + postprocessing), Framer Motion, Zustand, Chrome built-in AI and GitHub Copilot. 3D assets: Holiday Kit by Kenney (CC0).</p>
    </div>
  )
}
