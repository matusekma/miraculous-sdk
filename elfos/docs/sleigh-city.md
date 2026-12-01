# Sleigh City — ElfOS Easter egg

## Scope
A hidden snowflake at the desktop's bottom-right launches an illuminated, exploding ElfOS logo reveal. Clicking the logo replaces the entire desktop with a third-person 3D Santa sleigh game. This is a compact arcade free-roam city, not a recreation of a commercial GTA game. No multiplayer, combat against people, or external services.

## Acceptance criteria
- Secret trigger is inconspicuous but keyboard accessible; not present during another minigame.
- Reveal has a single light bloom, outward particles, a large clickable original ElfOS mark, and a reduced-motion alternative.
- The game fills the viewport: no desktop, dock, windows, or wallpaper running behind it. Exit restores OS store state and stops game input/rendering.
- Snowy city has intersecting streets, solid buildings, moving traffic, holiday decorations, and a recognizable Santa in a red sleigh.
- WASD/arrows drive, Shift boosts, Space/click shoots, mouse or Q/E aims, C fires a radial candy burst, R resets position, Escape pauses. Touch controls cover driving and shooting.
- Candies move through the world, collide with buildings/targets, and produce visible bursts. Gift targets award cheer once per cooldown.
- Chase camera, speed, cheer, boost meter, and north-up minimap show live game state.
- Input clears on blur/pause; hidden tabs pause. WebGL/asset failures offer an exit instead of trapping the user.
- Physics and projectiles have bounded timesteps and object counts. Static repeated geometry is instanced. No per-frame React state updates.

## Implementation slices
1. Deterministic city layout, driving/collision/projectile simulation; unit tests first.
2. Instanced city, sleigh, chase camera, traffic and particles; typecheck.
3. Full-screen HUD, input/pause/touch, lazy reveal/desktop integration; browser verification.

## Validation
- `npm test`
- `npm run lint`
- `npm run build`
- `npm run dev -- --host 127.0.0.1 --port 5187`
- Browser: desktop → hidden trigger → reveal → logo → drive/shoot/pause/reset → exit → reopen. Also narrow viewport and reduced motion.

## Verification results
- `npm test`: 23 passing tests. `npm run build` succeeds. No lint warnings in the new game files. A temporary gift-cooldown mutation was caught by the scoring regression test and reverted.
- Automated coverage: road/building collision geometry, acceleration/reverse/steering/boost, world bounds, directional and radial firing, gift cooldown/scoring, bounded effects, invalid/long frame deltas, reset without score loss, GLB/license presence, key-only input, and short taps between frames.
- Chromium: hidden entry → reveal → game; WASD/boost, mouse candy hit (+100 cheer), nova, pause with held-input release, reset, exit and re-entry verified. An open About window was restored and focus returned to the secret trigger.
- During takeover: exactly one game canvas; no desktop or wallpaper mounted. Pause held simulation time unchanged over 30 animation frames.
- 1440×900 desktop and 390×844 touch layout inspected; on-screen accelerator verified. Reduced-motion mode disables both the flash and logo animation.
- A 90-frame browser sample averaged 16.63 ms/frame (~60 Hz) on the local test machine; not a cross-device performance guarantee.
- Existing Three.js/Fiber `Clock` deprecation warnings remain in the app stack; no game runtime exceptions observed. Existing desktop lint warnings and large shared-bundle warnings are outside this change.

## Assets and sources
Existing Kenney Holiday Kit (CC0) in `public/models/holiday/`, license alongside it. City, Santa, sleigh and candy geometry are authored in code. No new dependencies or remote runtime resources.
React Three Fiber v9.8.2 API: https://github.com/pmndrs/react-three-fiber/blob/v9.8.2/docs/API/hooks.mdx and `docs/API/canvas.mdx` (delta-based `useFrame`, Canvas fallback/error boundary). Performance guidance: `docs/advanced/pitfalls.mdx` (mutate frame state; instance repeated geometry).
