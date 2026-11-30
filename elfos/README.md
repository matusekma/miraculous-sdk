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
