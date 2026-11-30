import { motion } from 'framer-motion'
import { useState } from 'react'
import { sfx } from '../lib/sfx'
import { useOS } from '../store/os'
import { DoomGame } from './doom/DoomGame'

type GameStatus = 'playable' | 'soon'

interface Game {
  id: string
  title: string
  tagline: string
  blurb: string
  poster: string
  hue: string
  tags: string[]
  status: GameStatus
}

/** The arcade shelf. Add a game here; flip `status` to 'playable' and wire its canvas in `launch()`. */
const GAMES: Game[] = [
  {
    id: 'sleigh-doom',
    title: 'Sleigh Doom',
    tagline: 'First-person present defense',
    blurb: 'Boot the workshop corridors in glorious retro 3D and blast the Grinch’s gremlins before they unwrap the gifts. A raycast throwback, North-Pole style.',
    poster: '🎄',
    hue: '#FF4D6D',
    tags: ['Doom-like', 'Single-player', 'Retro 3D'],
    status: 'playable',
  },
]

export function GamesApp() {
  const [picked, setPicked] = useState<string>(GAMES[0]?.id ?? '')
  const [playing, setPlaying] = useState<string | null>(null)
  const toast = useOS((s) => s.toast)
  const game = GAMES.find((g) => g.id === picked) ?? GAMES[0]

  const launch = (g: Game) => {
    if (g.status !== 'playable') {
      sfx.pop()
      toast({ icon: '🕹️', title: `${g.title} isn’t loaded yet`, body: 'The cartridge is still in the workshop. Check back soon!', tone: 'info' })
      return
    }
    sfx.open()
    setPlaying(g.id)
  }

  if (playing === 'sleigh-doom') {
    return <DoomGame onExit={() => { sfx.close(); setPlaying(null) }} />
  }

  return (
    <div className="games">
      <aside className="games__shelf">
        <div className="games__shelfhead">
          <h3 className="display">🎮 Arcade</h3>
          <span className="muted small">{GAMES.length} game{GAMES.length === 1 ? '' : 's'}</span>
        </div>
        <ul className="games__list">
          {GAMES.map((g) => (
            <li key={g.id}>
              <button className={`games__cart ${g.id === picked ? 'is-active' : ''}`} style={{ ['--hue' as string]: g.hue }} onClick={() => { sfx.open(); setPicked(g.id) }}>
                <span className="games__cartposter">{g.poster}</span>
                <span className="games__cartmeta">
                  <b>{g.title}</b>
                  <small className="muted">{g.tagline}</small>
                </span>
                {g.status === 'soon' && <span className="pill games__soonpill">SOON</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="muted small games__footnote">More games land here as the elves finish them. 🛠️</p>
      </aside>

      {game && (
        <motion.section key={game.id} className="games__stage" style={{ ['--hue' as string]: game.hue }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="games__hero">
            <span className="games__heroposter">{game.poster}</span>
            {game.status === 'soon' && <span className="games__ribbon">COMING SOON</span>}
          </div>
          <div className="games__info">
            <h2 className="display">{game.title}</h2>
            <p className="muted">{game.tagline}</p>
            <div className="games__tags">
              {game.tags.map((t) => (
                <span key={t} className="pill">{t}</span>
              ))}
            </div>
            <p className="games__blurb">{game.blurb}</p>
            <div className="games__actions">
              <button className="btn btn--accent" disabled={game.status !== 'playable'} onClick={() => launch(game)}>
                {game.status === 'playable' ? '▶ Play' : '🔒 Not installed'}
              </button>
              <span className="muted small">{game.status === 'playable' ? 'Ready to boot' : 'In the workshop — coming soon'}</span>
            </div>
          </div>
        </motion.section>
      )}
    </div>
  )
}
