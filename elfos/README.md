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

## Secret: Sleigh City

Click the faint **snowflake in the bottom-right corner** of the desktop. The screen
lights up and the original ElfOS logo bursts into view. Click that logo to replace
the desktop with **Sleigh City**, a full-screen, third-person 3D arcade driving game.

Drive Santa’s sleigh through a snowy city with traffic, solid buildings, holiday
trees, and a live minimap. Shoot candy at glowing gift boxes for Christmas cheer.

| Control | Action |
| --- | --- |
| WASD / arrows | Accelerate, reverse, steer |
| Shift | Reindeer boost |
| Mouse / Q, E | Aim around the sleigh |
| Click / Space | Shoot candy |
| C | 360° candy nova (3-second cooldown) |
| R | Reset sleigh position |
| Escape | Pause / resume |

Touch screens have on-screen driving, boost, fire, and nova buttons. **Exit to ElfOS**
restores the desktop’s stored windows and workshop data; component-local UI state
(such as an unsent draft) resets. Game scores reset when you leave. The desktop and
its simulation are unmounted during the takeover; the game is lazy-loaded only
after clicking the reveal. Reduced-motion settings remove the reveal explosion.

Uses the existing Three.js stack and local CC0 Holiday Kit assets; no new downloads
or dependencies. See [feature notes and validation](docs/sleigh-city.md).

## Santa Point — HTML presentations

Open **Santa Point** (📽️) from the ElfOS dock. It is a separate app with normal
close, minimize and maximize controls, plus a PowerPoint-style file sidebar.

1. **Open HTML** to choose a local `.html` / `.htm` presentation. **One file can
   contain the entire dynamic slide deck**; files are not counted as slides.
2. Click **Start presentation**, then **Trust & start presentation** for a file
   you trust. This enables the JavaScript that drives the slides and opens full screen.
3. **Previous slide / Next slide** and arrow keys navigate inside the HTML.
   Santa Point follows the internal slide index/count for supported decks.
   The presentation’s own buttons and keyboard controls also remain usable.
4. Use **Exit presentation** or **Esc** to return. **Full screen** expands the
   whole workspace instead. **Add files** and the sidebar let you switch between
   separate presentations.

Slide detection supports globally exposed Reveal.js decks, common `.slide`,
`[data-slide]` and `.slides section` markup, and conventional slide counters.
Custom formats show **HTML-controlled** rather than a misleading “1 slide.”
An optional adapter for custom decks is documented in [Santa Point notes](docs/santa-point.md).

Imported HTML stays in isolated iframes. Safe preview blocks scripts and external
resources; **Safe preview · trust…** lets you explicitly enable JavaScript and
HTTPS resources for an individual trusted file. Even trusted pages cannot access
ElfOS’s DOM or storage. Only trust files you know: they can contact external sites.

Use self-contained UTF-8 HTML with embedded local assets, or absolute HTTPS asset
URLs in trust mode. Browsers cannot automatically read adjacent CSS, JS or image
files from your disk. This is a viewer, not a PPTX importer or HTML editor. Files
are held in memory (30 files, 10 MiB each, 50 MiB total), not uploaded by Santa Point;
closing the app or reloading discards the deck. Fullscreen-denied browsers get a
full-window fallback.

Examples: `tests/fixtures/santa-point/01-welcome.html`, `02-interactive.html`,
and **`03-dynamic-deck.html`** (one HTML file with three slides, internal navigation,
and a runtime-added slide).

## Themes

Open **Themes** in the menu bar to switch the whole desktop without resetting open
windows, typed text, or the running workshop:

- **ElfOS Classic** — the original/default aurora-and-glass theme.
- **Pixel Art** — hard-edged panels, arcade colors, and a low-resolution village.
- **LEGO** — studded bricks, primary colors, and molded controls.
- **SAP UI** — official SAP Morning Horizon parameters and self-hosted 72 fonts.
- **Bathysphere 1934** — brass portholes, phosphor text, and deep-sea chart grids.

The picker supports arrow keys, Space, Escape, and click-outside dismissal. The
preference is saved as `elfos.theme` in local storage and also applies at boot.
Missing/invalid preferences fall back to Classic; blocked storage keeps the choice
for the current session. Game mechanics are unchanged. Classic retains the original
Kenney assets, map illustrations, emoji icons, and ElfOS mark. The other themes
replace the village models, obstacle-scene props, delivery-map buildings and
couriers, launcher/window icons, and boot mark:

- Pixel Art: voxel trees, stepped houses, block vehicles, pixel glyphs.
- LEGO: studded brick houses, stacked-plate trees, toy vehicles, brick icons.
- SAP UI: architectural campus buildings, planters, logistics vehicles, and official SAP icons.
- Bathysphere: pressure domes, kelp, diving helmets, cargo spheres, and submersibles.

Replacement 3D assets are original procedural models in `src/three/themeAssets.ts`.
Geometry is merged by material and cached per theme/asset, then fitted to the
original model bounds to preserve placements, animation paths, and click targets.
Classic model geometry is never mutated. SAP icon/font provenance is below.

SAP styling uses official button, field, panel, list, and tile theme parameters on
the existing controls; it does not replace them with SAPUI5 components or load a
UI5 runtime. Sources, version, modifications, and license are in
[`public/themes/sap/NOTICE.md`](public/themes/sap/NOTICE.md).

## Tech

React 19 · Vite · TypeScript · Three.js / react-three-fiber / drei · @react-three/postprocessing (N8AO, bloom, tilt-shift) · Framer Motion · Zustand · Web Audio (synthesized SFX) · Chrome built-in AI (Prompt API) · Web Speech API.

## Credits

3D models: [Holiday Kit](https://kenney.nl/assets/holiday-kit) by Kenney — CC0 (see `public/models/holiday/LICENSE-Kenney-CC0.txt`).

The minigame stove and hood are Kenney **Furniture Kit 2.0**, also CC0.
Only `kitchenStove.glb`, `hoodLarge.glb`, and the original license were copied
from the verified local `kenney_furniture-kit.zip` into `public/models/kenney-furniture/`.
License proof: `public/models/kenney-furniture/LICENSE-Kenney-CC0.txt`.
The stove is art-directed as a charcoal wood burner with an open hinged door;
the source meshes are retained and recolored at runtime.

## Night delivery games

The live **Frostpine minimap** sits under Weather in the right desktop widget column.
It keeps both elves, destinations, and alerts visible without covering the desktop.
Delivery incidents are also saved as clickable Notification Center entries naming
the elf and house. Two elves follow authored roads through 24 homes with twelve
seeded gifts. The first normal-night incident arrives after about six seconds;
subsequent incident types use a seeded bag that cycles fireplace, key-turn, and
door-cleaning help without starving a game type. Not every home is an incident.

Each obstacle is a responsive React Three Fiber scene with demand rendering, capped
pixel density, direct pointer input, native drag-free controls, and Canvas teardown
on pause/close. The key-turn game uses a large key and glowing turn window. The
separate door-cleaning game uses the CC0 Kenney `cabin-door-rotate` GLB with
spatial sponge hits over visible snow, soot, and mud. The Aurora Night art pass adds
a log-cabin interior, a prominent Furniture Kit stove and hood, heat-dependent
flame clusters, coal glow, smoke, and water mist.
Ember visuals stay centered on the unchanged model hit zones. Both door games
share a dimensional Holiday Kit cabin entry, and fetch uses a layered snowy
garden with fence, trees, bench, footprints, and a clearly bounded play area.
Environment pieces use the existing Holiday Kit GLBs; both CC0 licenses are above.
No external downloads, dependencies, storage, or telemetry are added. Reduced
motion preserves outcomes while removing staged scene motion.

Stars and the current night live only in this page's memory. A failed or abandoned
attempt keeps its incident and seed, and a successful attempt settles only once.
Grinch is unchanged, with an overlay launch guard.

```bash
npm run test        # Node 22.18+ built-in TypeScript support
npm run build
npm run lint
```

Model tests cover 102 seeds (including zero and maximum uint32), authored routing,
fast seeded incident timing and type coverage, incident reservations,
duplicate/conflicting results, aimed fire, key-turn stages, door-scrub hit geometry,
swept ball landing checks, and explicit dog movement, pickup, return, and counting
phases. Browser, screen-reader and hardware performance validation are separate
checks; model tests do not establish those guarantees.
