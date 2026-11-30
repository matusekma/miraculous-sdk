import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advanceKeyTurn, createCampaign, createDoorCleaning, createKeyTurn, deliveryEdgeTicks, doorGrimeZones, doorIsClean, firstIncidentTick, homes, incidentGames, keyHoldTicks, keySuccessWindow, launchDog, playerPosition, random, reserve, roads, route, scrubDoor, setKeyAngle, settle, stepBall, stepCampaign, stepDog, stepFire, throwBall, unlockKey, fireCenters, dogStart, dogTarget, createDog } from '../src/minigames/model.ts'

test('100 seeds including zero deterministically arrive and settle without duplicate stars', () => {
  for (const seed of [0, 0xffffffff, ...Array.from({ length: 100 }, (_, i) => i + 1)]) {
    let a = createCampaign(seed), b = createCampaign(seed)
    for (let tick = 0; tick < 2000; tick++) {
      a = stepCampaign(a); b = stepCampaign(b)
      assert.deepEqual(a, b)
      for (const stop of a.stops.filter(s => s.status === 'waiting')) {
        const result = { sessionId: `${seed}-${stop.house}`, game: stop.incident!, outcome: 'succeeded' as const, reason: 'Solved' }
        a = reserve(a, stop.house, stop.incident!, result.sessionId); b = reserve(b, stop.house, stop.incident!, result.sessionId)
        a = settle(a, result, stop.house); b = settle(b, result, stop.house)
        assert.equal(settle(a, result, stop.house), a)
        assert.throws(() => settle(a, { ...result, reason: 'Changed' }, stop.house))
      }
      if (a.stops.every(s => s.status === 'delivered')) break
    }
    assert.equal(a.stars, 12)
  }
})
test('routing follows authored graph edges and bounded deterministic randomness', () => {
  for (const a of homes) for (const b of homes) {
    let previous = a.id
    for (const next of route(a.id, b.id)) { assert.ok(roads.some(([x, y]) => x === previous && y === next || y === previous && x === next)); previous = next }
    assert.equal(previous, b.id)
    assert.ok(random(a.id, b.id) >= 0 && random(a.id, b.id) < 1)
  }
})
test('wrong incidents and invalid results are rejected; failure preserves waiting gift', () => {
  let c = createCampaign(2026)
  while (!c.stops.some(s => s.status === 'waiting')) c = stepCampaign(c)
  const stop = c.stops.find(s => s.status === 'waiting')!
  assert.throws(() => settle(c, { sessionId: 'bad', game: 'fireplace', outcome: 'succeeded', reason: '' }))
  assert.throws(() => settle(c, { sessionId: 'wrong', game: stop.incident === 'dog' ? 'lockpick' : 'dog', outcome: 'succeeded', reason: 'Done' }, stop.house))
  c = reserve(c, stop.house, stop.incident!, 'failed')
  const failed = settle(c, { sessionId: 'failed', game: stop.incident!, outcome: 'failed', reason: 'Miss' }, stop.house)
  assert.equal(failed.stars, c.stars); assert.equal(failed.stops.find(s => s.house === stop.house)!.status, 'waiting')
})
test('fire requires geometric aim, conserves water when stopped, can win and fail', () => {
  let fire = { heat: [100, 100, 100], water: 100 }
  assert.equal(stepFire(fire, 0, 0, false), fire)
  assert.deepEqual(stepFire(fire, 0, 0, true).heat, fire.heat)
  for (const p of fireCenters) for (let i = 0; i < 50; i++) fire = stepFire(fire, p.x, p.y, true)
  assert.deepEqual(fire.heat, [0, 0, 0]); assert.ok(fire.water > 0)
  let miss = { heat: [100, 100, 100], water: 100 }
  for (let i = 0; i < 260; i++) miss = stepFire(miss, 0, 0, true)
  assert.equal(miss.water, 0); assert.deepEqual(miss.heat, [100, 100, 100])
})
test('key turn needs a held broad success window before cylinder, bolt, and door stages', () => {
  let key = createKeyTurn()
  assert.equal(key.phase, 'turning')
  assert.equal(advanceKeyTurn(key, true), key)
  key = setKeyAngle(key, (keySuccessWindow.start + keySuccessWindow.end) / 2)
  for (let tick = 0; tick < keyHoldTicks; tick++) key = advanceKeyTurn(key, true)
  assert.equal(key.phase, 'cylinder')
  while (key.phase !== 'open') key = advanceKeyTurn(key, false)
  assert.equal(key.phase, 'open')
  const oneAction = unlockKey(setKeyAngle(createKeyTurn(), keySuccessWindow.start))
  assert.equal(oneAction.phase, 'cylinder')
})
test('door cleaning uses spatial hits and succeeds only after all visible grime zones', () => {
  let cleaning = createDoorCleaning()
  assert.equal(scrubDoor(cleaning, { x: 300, y: 300 }), cleaning)
  for (const zone of doorGrimeZones) cleaning = scrubDoor(cleaning, zone)
  assert.equal(doorIsClean(cleaning), true)
  assert.deepEqual(cleaning.cleaned, doorGrimeZones.map(zone => zone.id))
})
test('normal delivery reaches an early fireplace, then cycles every obstacle type without starving one', () => {
  let campaign = createCampaign(2026)
  const seen: string[] = []
  let firstTick = 0
  for (let tick = 0; tick < 2000 && seen.length < incidentGames.length; tick++) {
    campaign = stepCampaign(campaign)
    for (const stop of campaign.stops.filter(item => item.status === 'waiting')) {
      if (!seen.length) firstTick = campaign.tick
      seen.push(stop.incident!)
      const sessionId = `incident-${seen.length}`
      campaign = reserve(campaign, stop.house, stop.incident!, sessionId)
      campaign = settle(campaign, { sessionId, game: stop.incident!, outcome: 'succeeded', reason: 'Solved' }, stop.house)
    }
  }
  assert.ok(firstTick >= firstIncidentTick)
  assert.ok(firstTick <= 12 * 20)
  assert.equal(seen[0], 'fireplace')
  assert.deepEqual(new Set(seen.slice(0, incidentGames.length)), new Set(incidentGames))
  assert.equal(deliveryEdgeTicks, 16)
})
test('ball lands in the generous deterministic play area without counting a catch', () => {
  const simulate = (angle: number, power: number) => { let b = throwBall(angle, power); for (let i = 0; i < 500 && !b.done; i++) b = stepBall(b); return b }
  assert.equal(dogTarget.radius, 100)
  assert.equal(simulate(-7, 87).caught, false)
  assert.equal(simulate(-7, 87).inPlayArea, true)
  assert.equal(simulate(-20, 90).inPlayArea, true)
  assert.equal(simulate(0, 10).inPlayArea, false)
  assert.equal(simulate(45, 100).inPlayArea, false)
  assert.deepEqual(simulate(-7, 87), simulate(-7, 87))
})

test('dog starts outside the circle, runs to the landed ball, picks up, and counts only at the player', () => {
  const initial = createDog()
  assert.deepEqual(initial.dog, dogStart)
  assert.ok(Math.hypot(initial.dog.x - dogTarget.x, initial.dog.y - dogTarget.y) > dogTarget.radius)
  let a = initial, b = createDog()
  for (let fetch = 0; fetch < 2; fetch++) {
    a = launchDog(a, -7, 87); b = launchDog(b, -7, 87)
    assert.equal(launchDog(a, 45, 10), a)
    const start = { ...a.dog }
    const seen = new Set<string>()
    for (let tick = 0; tick < 500 && a.ball; tick++) {
      const previous = a
      a = stepDog(a); b = stepDog(b)
      assert.deepEqual(a, b)
      seen.add(a.phase)
      assert.ok(Math.hypot(a.dog.x - previous.dog.x, a.dog.y - previous.dog.y) <= 8.000001)
      if (a.phase === 'flying') assert.deepEqual(a.dog, start)
      if (a.phase === 'chasing') {
        assert.ok(a.ball!.done && a.ball!.inPlayArea)
        assert.equal(a.ball!.caught, false)
      }
      if (a.phase === 'pickup') {
        assert.equal(a.ball!.caught, true)
        assert.equal(a.dog.x, a.ball!.x); assert.equal(a.dog.y, a.ball!.y)
      }
      if (a.phase === 'returning') {
        assert.ok(a.ball!.caught)
        if (previous.phase === 'returning') {
          assert.equal(a.ball!.x, a.dog.x); assert.equal(a.ball!.y, a.dog.y)
        }
      }
      if (a.ball) assert.equal(a.fetches, fetch)
    }
    assert.deepEqual([...seen].sort(), ['flying', 'chasing', 'pickup', 'returning', 'ready'].sort())
    assert.deepEqual(a.dog, playerPosition)
    assert.equal(a.ball, null); assert.equal(a.fetches, fetch + 1); assert.equal(a.misses, 0)
    assert.equal(stepDog(a), a)
  }
  assert.equal(launchDog(a, -7, 87), a)
})

test('missed throws never move the dog or count a fetch; three misses stop throws', () => {
  let state = createDog()
  for (let miss = 1; miss <= 3; miss++) {
    state = launchDog(state, 45, 100)
    for (let tick = 0; tick < 500 && state.ball; tick++) state = stepDog(state)
    assert.deepEqual(state.dog, dogStart)
    assert.equal(state.fetches, 0); assert.equal(state.misses, miss); assert.equal(state.ball, null)
  }
  assert.equal(launchDog(state, -7, 87), state)
})

test('map progresses except during active obstacle input, while reservations and settlements remain exact', async () => {
  const { useMinigames } = await import('../src/minigames/store.ts')
  const platform = () => useMinigames.getState()
  platform().close(); platform().newNight(2026)
  platform().tick()
  assert.equal(platform().campaign.tick, 1)
  for (let i = 0; i < 1000 && !platform().campaign.stops.some(s => s.status === 'waiting'); i++) platform().tick()
  const stop = platform().campaign.stops.find(s => s.status === 'waiting')!
  platform().open(stop.incident!, stop.house)
  const attempt = platform().session!
  const beforeInput = platform().campaign
  assert.equal(beforeInput.stops.find(s => s.house === stop.house)!.attemptId, attempt.id)
  platform().tick()
  assert.equal(platform().campaign.tick, beforeInput.tick + 1)
  platform().phase('running')
  const duringInput = platform().campaign
  platform().tick(); assert.equal(platform().campaign, duringInput)
  platform().phase('paused'); platform().tick()
  assert.equal(platform().campaign.tick, duringInput.tick + 1)
  platform().finish(attempt.id, 'succeeded', 'Solved')
  const settled = platform().campaign
  assert.equal(settled.stars, beforeInput.stars + 1)
  platform().finish(attempt.id, 'succeeded', 'Solved'); assert.equal(platform().campaign, settled)
  platform().close()
  platform().finish(attempt.id, 'succeeded', 'Late duplicate')
  assert.equal(platform().session, null); assert.equal(platform().campaign.stars, settled.stars)
})
test('delivery notifications persist the elf and house and open their exact waiting task', async () => {
  const { useMinigames } = await import('../src/minigames/store.ts')
  const { useOS } = await import('../src/store/os.ts')
  useMinigames.getState().close()
  useMinigames.getState().newNight(2026)
  useOS.setState({ notifications: [], notificationCenterOpen: false })
  let campaign = useMinigames.getState().campaign
  while (!campaign.stops.some(stop => stop.status === 'waiting')) {
    useMinigames.getState().tick()
    campaign = useMinigames.getState().campaign
  }
  const stop = campaign.stops.find(item => item.status === 'waiting')!
  useOS.getState().notifyDelivery({ house: stop.house, game: stop.incident!, elf: stop.elf ? 'Juniper' : 'Pip', houseName: homes[stop.house].name, gameTitle: stop.incident!, seed: campaign.seed })
  const notification = useOS.getState().notifications[0]!
  assert.match(notification.title, new RegExp(homes[stop.house].name))
  assert.equal(notification.delivery?.game, stop.incident)
  useOS.getState().setNotificationCenterOpen(true)
  useOS.getState().openNotification(notification.id)
  assert.equal(useOS.getState().notificationCenterOpen, false)
  assert.equal(useOS.getState().notifications[0]!.read, true)
  assert.equal(useMinigames.getState().session?.game, stop.incident)
  useMinigames.getState().close()
  useOS.getState().clearNotifications()
})
