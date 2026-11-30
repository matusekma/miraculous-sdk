# ElfOS — "Ho-ho-hOS"

## Problem Statement
How might we give Santa's elves an operating system that feels like magic rather than enterprise software — so they can see their whole workshop at a glance, act on it instantly, and judges remember it after twenty look-alike dashboards?

## Recommended Direction
**Snow Globe OS.** ElfOS is a real desktop OS in the browser. The wallpaper is a live, low-poly 3D North Pole village (react-three-fiber) — the "snow globe". On top float frosted-glass 2D windows, a menubar with a Christmas countdown, and an ornament dock. The 3D world and the apps share one state store, so the world *is* the dashboard: buildings glow, smoke, or speed up based on real (mock) production data. Clicking a building opens its app; acting in an app changes the world.

**Toy Factory Control** is the functional module: production lines move orders through Design → Build → QA → Wrap → Sleigh. Elves drag orders between stages, boost lines by reassigning elves, see bottleneck alerts, and "wrap" finished orders with a present animation — all mirrored in the 3D village conveyors.

**Jingle** is the built-in AI copilot (⌘K). It uses Chrome's on-device Prompt API (Gemini Nano) with structured JSON output to turn natural language into OS actions (open app, boost line, filter late orders, answer questions), with a deterministic keyword fallback when on-device AI is unavailable.

## Identity
- **Logo:** an elf hat whose curled tip forms the stroke of a power symbol ⏻.
- **Palette "Aurora Night":** polar navy `#0B1530`, deep night `#060B1D`, aurora teal `#3FE0C5`, aurora violet `#8B6CFF`, candy red `#FF4D6D` (alerts only), gold `#FFC857`, snow `#F4F7FF`.
- **Type:** Fraunces (display), Nunito (UI), JetBrains Mono (data).
- **Tagline:** "Ho-ho-hOS. Powered by Christmas spirit."

## Key Assumptions to Validate
- [ ] Chrome built-in AI is available on the demo machine — test `LanguageModel.availability()` early; fallback must be indistinguishable in the demo flow.
- [ ] 3D wallpaper stays smooth while screen recording — low-poly, no shadows, capped particles; test on the recording laptop.
- [ ] The 3D ↔ app link is understood instantly by viewers — show it in the first 30 seconds of the pitch.

## MVP Scope
- Boot sequence with animated logo.
- OS shell: menubar (countdown, clock, Jingle), ornament dock, draggable/focusable/minimizable windows.
- Dashboard desktop: 3D village + widgets (quota, my tasks, weather, spirit meter, announcements).
- Toy Factory Control app with drag-and-drop pipeline, line boost, bottleneck alerts, wrap animation.
- Jingle command bar with on-device AI + fallback.
- Meaningful interactions: click building → open app; drag order → world updates; Jingle command → OS changes; wrap-to-complete.

## Not Doing (and Why)
- Fully 3D windows (visionOS style) — poor legibility and too costly for the timeline.
- A second module — one polished module beats two half-built ones.
- Backend, auth, persistence — not required; mock data in a client store.
- Mobile layout — the pitch is demoed on desktop.
- Rich sound design — only optional boot chime.

## Open Questions
- Who records the video and on which machine (AI + 3D performance)?
- Narrator: human or AI voice (e.g. ElevenLabs)?
