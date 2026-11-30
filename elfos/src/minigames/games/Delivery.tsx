import { useEffect, useState } from 'react'
import { deliveryEdgeTicks, homes, roads } from '../model'
import { useMinigames } from '../store'
import { useClock } from '../input'
import { registry } from '../registry'
import { useOS } from '../../store/os'

export default function DeliveryMiniMap() {
  const campaign = useMinigames(s => s.campaign)
  const obstacleActive = useMinigames(s => s.session?.phase === 'running')
  const [clockError, setClockError] = useState<string | null>(null)
  const notifyDelivery = useOS(s => s.notifyDelivery)
  const openNotificationCenter = useOS(s => s.setNotificationCenterOpen)
  const waiting = campaign.stops.filter(stop => stop.status === 'waiting')
  const moving = campaign.elves.filter(elf => elf.to !== null).length
  useClock(!obstacleActive && !clockError, () => useMinigames.getState().tick(), setClockError)
  useEffect(() => {
    waiting.forEach(stop => notifyDelivery({
      house: stop.house,
      game: stop.incident!,
      elf: stop.elf ? 'Juniper' : 'Pip',
      houseName: homes[stop.house].name,
      gameTitle: registry[stop.incident!].title,
      seed: campaign.seed,
    }))
  }, [campaign.seed, notifyDelivery, waiting])
  return <section className="widget delivery-mini" aria-label="Frostpine delivery minimap">
    <div className="widget__head"><h3>🎁 Frostpine run</h3><span className="pill">{campaign.stars}/12</span></div>
    <svg className="delivery-mini__map" viewBox="0 0 650 430" role="img" aria-label={`${moving} elves are moving. ${waiting.length} delivery incidents need help.`}>
      <title>Frostpine delivery minimap</title>
      <path d="M300 42L638 230L330 405L15 230Z" fill="#243c51" stroke="#6d8baf" strokeWidth="3" />
      {roads.map(([from, to]) => <path key={`${from}-${to}`} d={`M${homes[from].x} ${homes[from].y}L${homes[to].x} ${homes[to].y}`} stroke="#9faecb" strokeWidth="8" strokeLinecap="round" />)}
      {homes.map(home => {
        const stop = campaign.stops.find(item => item.house === home.id)
        const waitingHere = stop?.status === 'waiting'
        return <g key={home.id} transform={`translate(${home.x} ${home.y})`}><title>{home.name}{waitingHere ? ': help needed' : stop?.status === 'delivered' ? ': delivered' : ''}</title>{stop && <circle r="20" fill="none" stroke={waitingHere ? '#ff4d6d' : stop.status === 'delivered' ? '#ffc857' : '#3fe0c5'} strokeWidth="3" />}{waitingHere && <circle r="10" fill="#ff4d6d" />}{!waitingHere && <circle r="5" fill="#dce4f5" />}</g>
      })}
      {campaign.elves.map((elf, index) => {
        const from = homes[elf.node]
        const to = homes[elf.to ?? elf.node]
        const progress = elf.progress / deliveryEdgeTicks
        return <g key={index} transform={`translate(${from.x + (to.x - from.x) * progress} ${from.y + (to.y - from.y) * progress})`}><circle r="13" fill={index ? '#ffc857' : '#3fe0c5'} stroke="#060b1d" strokeWidth="4" /><path d="M-7 2L0 -14L8 2Z" fill="#f4f7ff" /></g>
      })}
    </svg>
    {clockError && <p className="delivery-mini__error" role="alert">Delivery tracking paused: {clockError}</p>}
    {waiting[0] ? <button className="delivery-mini__alert" onClick={() => openNotificationCenter(true)}><span>Notification Center alert</span><strong>{waiting[0].elf ? 'Juniper' : 'Pip'} needs help at {homes[waiting[0].house].name}</strong><small>Open the saved {registry[waiting[0].incident!].title} task</small></button> : <p className="delivery-mini__status" aria-live="polite">{moving ? `${moving} elf${moving === 1 ? '' : 's'} moving between snowy homes.` : 'Elves are loading their next gifts.'}</p>}
    <p className="delivery-mini__legend"><span className="delivery-mini__pip delivery-mini__pip--teal" /> Destination <span className="delivery-mini__pip delivery-mini__pip--red" /> Help needed</p>
  </section>
}
