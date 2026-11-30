# Player guide: build and test a bot

A bot is anything that speaks the protocol (`protocol/SPEC.md`): one JSON message per line on
stdin, one JSON reply per line on stdout, in any language. How it decides is up to you.

| Start from | What it is |
|---|---|
| `python/bot.py` | Python bot, stdlib only |
| `typescript/bot.ts` | TypeScript bot (`node bot.ts`, Node ≥ 23.6) |
| `cpp/bot.cpp` | C++20 bot, standard library only |
| `java/Bot.java` | Java bot (JDK 21), stdlib only |
| `csharp/bot.csproj` | C# bot (.NET 10, `Program.cs`), no packages |

Each folder's README.md says how to build and run that bot.

## Test on your machine

The player kit's `play.py` plays two bots against each other with the site's rules, maps and time
limits. Run it in the player kit's folder:

```bash
# both sides, on 12 new random maps: one of each kind of map and number of Elves
python play.py starter-kits/python/bot.py random
# one side: your Elf against a random Goblin, on 50 new maps
python play.py --elf my_bot.py --goblin random --seeds random:50
# a compiled bot against itself, keeping every half's log for viewer.html
python play.py bot:./my_bot bot:./my_bot --log logs
```

| Player | What it is |
|---|---|
| `random` | the kit's built-in bot: it moves at random |
| `my_bot.py`, `my_bot.js`, `my_bot.ts` | your bot file (`.py` runs with the Python that runs `play.py`, `.js` and `.ts` with node) |
| `bot:<command line>` | any program, e.g. `bot:./my_bot` or `"bot:java -cp starter-kits/java/out Bot"` |

The player kit's README.md has the rest: choosing maps (`--map`, `--elves`, `--seeds`), the logs and
the replay viewer. Bots run there as plain processes, not in the site's sandbox, so keep to the
sandbox's limits below.

## On the site

Log in with the account the organizers gave you (one per player, on your team; change the password
under your name, top right), then upload your bot on your team page (sizes and limits: *Uploads*
below). Each upload practises against the site's built-in bots. Every game is recorded: watch your
team's games, practice and tournament, in the replay viewer, and download their full logs (the map,
every tick's positions, both bots' moves, the result) as JSON from the Games page. There will be a
tournament for the final submissions.

## Sandbox, languages and uploads

### Every bot

| limit | value |
|---|---|
| start-up, `init` to `ready` | 5 s (`handshake_timeout_ms`) |
| each draft step | 5 s |
| each move | 100 ms (`tick_timeout_ms`) |
| CPU | 1 core |
| memory | 512 MB |
| processes | 64 |
| files | read-only; write to `/tmp`, up to 64 MB |
| network | none |
| a reply line | 1 MiB; a longer one forfeits |

- Work out what you can once, during start-up, rather than on the first tick. On a 1500-node grid
  the built-in heuristic, which does it on its first move, takes up to ~90 ms there.
- Every `action` must echo its `obs`'s `tick` (the starter kits do). A late reply is then skipped,
  not played a tick late.
- A late or malformed reply makes your units stay. A crash, a reply line over 1 MiB, or an action
  without its `tick` forfeits the half: see "Timeouts and faults" in the protocol.

### Each language

| language | entry file | built with | runs as |
|---|---|---|---|
| Python | your `.py` file | — | `python` in `python:3.14-slim` |
| TypeScript, JavaScript | your `.ts` or `.js` file | — | `node` in `node:24-slim` |
| C++ | the `.cpp` file with `main` | `g++ -O2 -std=c++20 -static` in `gcc:14`, over every `.cpp` file in the folder and its subfolders | the static binary, in `busybox`; ready in ~0.1 s |
| Java | the main class's file: `Bot.java` for class `Bot`, no `package` line | javac 21 in `eclipse-temurin:21-jdk`, over every `.java` file in the folder | `java -jar` in `eclipse-temurin:21-jre`, heap up to ~370 MB; ready in ~0.2 s |
| C# | the `.csproj`: one project, published as `bot.dll` | `dotnet publish` in the .NET 10 SDK | `dotnet bot.dll` in the .NET 10 ASP.NET Core runtime; ready in ~0.15 s |

- Every bot gets its language's standard library (C#: .NET 10's built-in libraries, ASP.NET Core's
  included) and the approved packages: see *Packages* below.
- C++, Java and C# bots are compiled once per upload, offline, with 2 CPUs, 2 GB and 300 s (C++: no
  file over 64 MB, the binary included). A compile error rejects the upload with the compiler's
  messages (C++: its last 30 lines).
- Java compiles hot code during the first ticks, on the same CPU: those ticks run slower than the
  rest, so leave them room.

### Uploads

- Upload your bot folder as a `.zip` or `.tar.gz` of at most 10 MB (unpacked: 50 MB, 2000 files),
  with the language and the entry file's path inside the archive (e.g. `bot.py`).
- Each upload becomes your team's next version, `<team>@<version>` on the leaderboard, and practises
  against the built-in bots. The site keeps your latest 5 versions, and any a tournament plays.
- Up to 10 uploads a team an hour. Compiled bots build one at a time: while another upload compiles,
  a C++, Java or C# upload is turned away with "try again in a minute", and that doesn't count.

### Packages

Declare the packages your bot needs, then import them as usual. Players don't see the approved
lists, so they steer no one's approach; your team page shows the approved packages your team uses
or asked for.

| language | declare them in |
|---|---|
| Python | `requirements.txt` at the archive's root (optional): `name` or `name==version` lines |
| TypeScript, JavaScript | `package.json` at the root (optional): `"dependencies": {"name": "version"}` |
| C++ | nothing: `#include` them (header-only libraries) |
| Java | `maven.txt` at the root: `group:artifact` lines (only these are compiled in, and packed beside `bot.jar`) |
| C# | your `.csproj`, as usual: `<PackageReference Include="Id" Version="…" />` |

- An upload that declares a package that isn't approved, or another version than the approved one,
  is refused with a message naming them. The refusal is also your request: the organizers see it,
  other teams don't. For C++, a header the build can't find is the request.
- A version range or a bare name means the approved version: the image has only that one.
- List what your bot needs at run time, not your build or test tools.
