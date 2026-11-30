# ElfOS architecture

ElfOS is a static React and TypeScript prototype. It has no account, backend, persistence, or network dependency.

## World runtime

`src/world/` owns the domain data and pure simulation. Cities contain authored map positions and response capabilities. The world runtime advances in fixed 50 ms steps only for the displayed city; the other city remains frozen. Seeded xorshift randomness selects new destinations and evaluates house arrivals. An incident is created only while processing an arrival and is reserved to one elf and house.

`src/state/worldStore.ts` is the UI boundary. It exposes selections, pause state, accessibility preference, active response session, city switching, and portal commands. `src/runtime/useWorldRuntime.ts` owns the single 20 Hz browser interval and skips background tabs.

## Response modules

Each response module has a pure model under `src/minigames/` and a lazy React view. `src/minigames/registry.ts` supplies metadata and the lazy component; `MinigameHost` owns the accessible Radix dialog, cancellation, completion guard, result state, and return to the map. The game views do not mutate the world.

## Portals

Portals are authored directed links between house nodes. They progress from dialing to open to transit and then idle. A portal arrival updates the elf’s city and the store atomically switches the displayed map after the transfer. A gate incident marks its portal obstructed until its response closes.
