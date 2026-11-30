# ElfOS — Ho-ho-hOS

The operating system of the North Pole: a browser-based desktop OS whose wallpaper is a living 3D snow-globe village. The world *is* the dashboard: the aurora shows workshop health, chimney smoke turns grey on bottlenecks, the toy train speeds up with more elves, and tree lights mirror Christmas Spirit.

Concept one-pager: [docs/ideas/elfos.md](docs/ideas/elfos.md)

## Run

```bash
npm install
npm run dev          # http://localhost:5199
```

`?skipboot` skips the boot sequence. Chrome is recommended: Jingle uses the on-device Prompt API (Gemini Nano) when available and falls back to an offline rule-based brain otherwise.

## Demo script (≈3 min)

1. **Power on** → BIOS → splash (boot chime).
2. **Dashboard**: briefing, tasks (complete one → it gets wrapped), production pulse, live village.
3. **Click the Toy Factory** in 3D → camera flies in, Toy Factory Control opens.
4. **Drag a spare elf** onto *Robots* → conveyor/train speeds up, bottleneck clears.
5. **Wrap** an order 🎁 → **Launch sleigh** → windows step aside, sleigh flies over the aurora.
6. **⌘K Jingle**: "what's behind schedule?", "boost robots", "time travel to Christmas Eve".
7. **Wish Post Office**: Jingle reads a child's letter on-device → ✈️ paper plane flies to the workshop.
8. **Time Machine** (menubar): drag from July to Launch Night — the OS changes mood.
9. Easter egg: Konami code (↑↑↓↓←→←→BA) or `grinch` in elfsh → Grinch intrusion mini-game.

## Tech

React 19 · Vite · TypeScript · Three.js / react-three-fiber / drei · @react-three/postprocessing (N8AO, bloom, tilt-shift) · Framer Motion · Zustand · Web Audio (synthesized SFX) · Chrome built-in AI (Prompt API) · Web Speech API.

## Credits

3D models: [Holiday Kit](https://kenney.nl/assets/holiday-kit) by Kenney — CC0 (see `public/models/holiday/LICENSE-Kenney-CC0.txt`).

## Night delivery games (V1)

The **Frostpine Delivery Map** is a persistent desktop window. Its urgent alerts
name the waiting elf and house and open the obstacle directly. Two elves follow
authored roads through 24 homes, carrying twelve seeded gifts. Help them with aimed
water, lockpick geometry, or pull-and-release fetch. Inline cues and native keyboard
sliders provide drag-free alternatives. Escape, window blur and a hidden tab pause
obstacle play; Continue explicitly resumes. The map runs except during active input.

Each obstacle is a responsive React Three Fiber scene with demand rendering, capped
pixel density, no postprocessing, and Canvas teardown on pause/close. The desktop
Village is unmounted while an obstacle is open. Fire, lock parts, and the original
low-poly dog use Three.js primitives. Environment pieces use the existing Kenney
Holiday Kit GLBs: `cabin-wall`, `cabin-fence`, `tree-snow-a`, `lantern`,
`wreath-decorated`, and `sock-red-cane`. Their CC0 source/license is above; no new
external assets or dependencies were added. Reduced motion removes the dog's gait
and uses phase-based positions while the deterministic simulation is unchanged.
The dog starts outside the highlighted circle, runs to the landed ball, picks it
up, and returns to the player's hand before a fetch counts.

Stars and the current night live only in this page's memory. A failed or abandoned
attempt keeps its incident and seed, and a successful attempt settles only once.
There is no storage, multi-tab persistence, or telemetry. Grinch is unchanged,
with an overlay launch guard.

```bash
npm run test        # Node 22.18+ built-in TypeScript support
npm run build
npm run lint
```

Model tests cover 102 seeds (including zero and maximum uint32), authored routing,
incident reservations, duplicate/conflicting results, aimed fire, seeded pins,
swept ball landing checks, and explicit dog movement, pickup, return, and counting phases. Browser, screen-reader and hardware performance
validation are separate checks; model tests do not establish those guarantees.
