import { useState } from 'react'
import { homes, roads, route } from '../model'
import { useMinigames } from '../store'
import { useClock } from '../input'
import { registry } from '../registry'

export default function DeliveryMap() {
  const campaign = useMinigames(s => s.campaign)
  const obstacleActive = useMinigames(s => s.session?.phase === 'running')
  const [selected, setSelected] = useState(0)
  const [skip, setSkip] = useState<number | null>(null)
  const [clockError, setClockError] = useState<string | null>(null)
  useClock(!obstacleActive && !clockError, () => useMinigames.getState().tick(), setClockError)
  const waiting = campaign.stops.filter(s => s.status === 'waiting')
  const finished = campaign.stops.every(s => ['delivered', 'skipped'].includes(s.status))
  const elf = campaign.elves[selected]
  const target = campaign.stops.find(s => s.elf === selected && ['pending', 'waiting'].includes(s.status))
  const path = target ? [elf.node, ...route(elf.node, target.house)] : []
  return <section className="mg-map-panel" aria-label="Frostpine delivery map">
    {clockError && <p className="mg-clock-error" role="alert">The delivery map paused: {clockError}</p>}
    {!!waiting.length && <section className="mg-urgent-list" aria-label="Urgent elf help needed">
      {waiting.map(stop => {
        const elfName = stop.elf ? 'Juniper' : 'Pip'
        const house = homes[stop.house].name
        return <button className="mg-urgent" key={stop.house} aria-live="assertive" aria-atomic="true" onClick={() => useMinigames.getState().open(stop.incident!, stop.house)}>
          <span>Urgent elf assistance</span><strong>{elfName} needs help at {house}</strong><span>Open {registry[stop.incident!].title}</span>
        </button>
      })}
    </section>}
    <div className="mg-map-layout">
      <div><div className="mg-map-summary"><strong>{campaign.stars} / 12 gifts delivered</strong><span>Seed {campaign.seed} · {campaign.stars} local stars</span></div>
        <svg className="mg-map" viewBox="0 0 650 430" role="img" aria-label="Frostpine delivery map. Elf positions and urgent incidents are listed alongside.">
          <title>Frostpine: twenty-four homes connected by snowy roads</title>
          <path d="M300 42L638 230L330 405L15 230Z" fill="#243c51" stroke="#6d8baf" strokeWidth="3" />
          {roads.map(([a, b]) => <path key={`${a}-${b}`} d={`M${homes[a].x} ${homes[a].y}L${homes[b].x} ${homes[b].y}`} stroke="#9faecb" strokeWidth="8" strokeLinecap="round" />)}
          <polyline points={path.map(id => `${homes[id].x},${homes[id].y}`).join(' ')} fill="none" stroke="#3fe0c5" strokeWidth="3" strokeDasharray="7 5" />
          {homes.map(h => {
            const stop = campaign.stops.find(s => s.house === h.id)
            return <g key={h.id} transform={`translate(${h.x} ${h.y})`}>
              {stop && <ellipse rx="27" ry="14" fill="none" stroke={stop.status === 'delivered' ? '#ffc857' : stop.status === 'waiting' ? '#ff4d6d' : '#3fe0c5'} strokeWidth="2" />}
              <path d="M-18 -24L0 -15V4L-18 -5Z" fill="#767ca1" /><path d="M0 -15L19 -25V-6L0 4Z" fill="#50567b" />
              <path d="M-23 -25L-5 -43L24 -26L0 -13Z" fill="#dce4f5" /><path d="M-12 -19L-5 -15V-8L-12 -12M6 -17L13 -21V-14L6 -10" fill="#ffc857" />
              <text y="22" textAnchor="middle" fill="#f4f7ff" fontSize="10">{h.name}</text>
              {stop?.status === 'waiting' && <text y="-47" textAnchor="middle" fill="#ff4d6d" fontSize="20">!</text>}
              {stop?.status === 'delivered' && <text y="-47" textAnchor="middle" fill="#ffc857" fontSize="18">✓</text>}
            </g>
          })}
          {campaign.elves.map((elf, index) => {
            const from = homes[elf.node], to = homes[elf.to ?? elf.node], progress = elf.progress / 24
            return <g key={index} transform={`translate(${from.x + (to.x - from.x) * progress} ${from.y + (to.y - from.y) * progress - 12})`}>
              <ellipse cy="15" rx="13" ry="6" fill="#060b1d" opacity=".6" /><path d="M-10 0L0 -24L12 0Z" fill={index ? '#ffc857' : '#3fe0c5'} stroke="#0b1530" strokeWidth="2" />
              <circle cy="3" r="7" fill="#ffe1ca" /><path d="M-8 12H8" stroke={index ? '#ffc857' : '#3fe0c5'} strokeWidth="8" />
              <text y="35" textAnchor="middle" fill="#f4f7ff" fontSize="13">{index ? 'Juniper' : 'Pip'}</text>
            </g>
          })}
        </svg>
        <p className="mg-legend">Teal outline: destination · Gold check: delivered · Red !: urgent help</p>
      </div>
      <aside><h3>Delivery crew</h3>{campaign.elves.map((crewElf, index) => <button key={index} aria-pressed={selected === index} onClick={() => setSelected(index)}>{index ? 'Juniper' : 'Pip'} · {crewElf.to === null ? `at ${homes[crewElf.node].name}` : `traveling to ${homes[crewElf.to].name}`}</button>)}
        <h3>Route choices</h3>{!waiting.length && <p>{finished ? 'All gifts are delivered for this night.' : 'All clear. Watch the elves follow their routes.'}</p>}
        {waiting.map(stop => <div className="mg-incident" key={stop.house}><strong>{homes[stop.house].name}</strong><p>{stop.elf ? 'Juniper' : 'Pip'} is waiting for help.</p><button onClick={() => setSkip(stop.house)}>Skip house…</button>{skip === stop.house && <div><p>Skip this gift without a star?</p><button onClick={() => { useMinigames.getState().skip(stop.house); setSkip(null) }}>Confirm skip</button><button onClick={() => setSkip(null)}>Keep gift</button></div>}</div>)}
        <h3>From the village</h3><ol className="mg-log" aria-live="polite">{campaign.log.slice(-3).map((text, index) => <li key={`${text}-${index}`}>{text}</li>)}</ol>
      </aside>
    </div>
  </section>
}
