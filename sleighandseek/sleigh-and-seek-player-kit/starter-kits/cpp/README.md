# C++ starter bot

Speaks the `protocol/SPEC.md` contract over stdin/stdout. It plays a simple legal move, each unit
stepping to the first node it may move to, and the draft's defaults: the rest is yours. C++20,
standard library only: `bot.cpp` carries its own small JSON reader/writer.

## Build and run
With a C++20 compiler whose library parses floating-point numbers with `std::from_chars` (GCC ≥ 11,
or LLVM libc++ ≥ 20; Apple clang may lack it: use Homebrew's GCC), build once in the player kit's
folder and play the binary with its `play.py` as a `bot:` player:
```bash
g++ -O2 -std=c++20 -o my_bot starter-kits/cpp/bot.cpp
python play.py --elf bot:./my_bot --goblin random
```
No compiler? Upload it as it is: the site compiles it (`g++ -O2 -std=c++20 -static`), and a compile
error rejects the upload with the compiler's messages.

## Write your bot
Edit `choose_moves(stat, obs)` (and the draft's `loadout`, `slow_tiles`, `goblin_setup` and
`elf_starts` replies, for your own carry lists, slow tiles, Goblin starts and roadblocks, and Elf
starts). One move per unit, in `static.my_units` order: a destination node id (must be in that
unit's `legal_targets`) or `null` to stay. The main loop echoes each `obs`'s `tick` in its `action`:
keep that if you rewrite the loop (an action without it forfeits). `Json` reads like Python's dict:
`obs["my"].items`, `u["node"].is_null()`, `u["idx"].as_int()`; a missing key reads as null. Debug
with `std::cerr` — never `std::cout` (stdout is the protocol channel) — and flush every reply
(`std::endl` does).

## Submit
Upload the folder as a `.zip` / `.tar.gz` with language `cpp` and entry `bot.cpp` (the file with
`main`). The platform compiles it once, in the `gcc:14` image (GCC 14):
```
g++ -O2 -std=c++20 -static -o bot <every .cpp file in the folder, subfolders too>
```
- so you can split the bot into several `.cpp` / `.h` files; exactly one of them defines `main`;
- only `.cpp` files are compiled (rename `.cc` / `.cxx`): an upload with none is refused;
- the build has no network: the standard library, your own files, and the header-only libraries
  the organizers approved (`#include` them, nothing to declare);
- the build may write no file over 64 MB, the binary included (else `File size limit exceeded`);
- the static binary then runs in `busybox` (no libc needed): 1 CPU, 512 MB, 64 processes and
  threads, read-only files apart from `/tmp` (64 MB), no network;
- a compile error rejects the upload with the compiler's last 30 lines.

Testing against other bots (any player can be the opponent): see `../README.md`.
