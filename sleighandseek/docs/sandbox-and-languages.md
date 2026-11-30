<!-- Source: https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits -->
<!-- Retrieved through Crest MCP. -->

# 🛷 Sleigh & Seek

[Leaderboard](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/)

·

[Tournament](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/tournament)

·

[Games](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/games)

·

[Replay viewer](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/replay)

·

[Docs](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs)

·

[Team Miraculous-SDK](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/team)

·

[Miraculous-SDK](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/account)

Log out

[Start](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs)

[Rules](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules)

[Bot protocol](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol)

[Sandbox and languages](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits)

- [Every bot](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits#every-bot)
- [Each language](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits#each-language)
- [Uploads](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits#uploads)
- [Packages](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits#packages)

## Sandbox, languages and uploads

#### Every bot

limit value     start-up, `init` to `ready` 5 s (`handshake_timeout_ms`)   each draft step 5 s   each move 100 ms (`tick_timeout_ms`)   CPU 1 core   memory 512 MB   processes 64   files read-only; write to `/tmp`, up to 64 MB   network none   a reply line 1 MiB; a longer one forfeits

- Work out what you can once, during start-up, rather than on the first tick. On a 1500-node grid the built-in heuristic, which does it on its first move, takes up to ~90 ms there.
- Every `action` must echo its `obs`'s `tick` (the starter kits do). A late reply is then skipped, not played a tick late.
- A late or malformed reply makes your units stay. A crash, a reply line over 1 MiB, or an action without its `tick` forfeits the half: see "Timeouts and faults" in the protocol.

#### Each language

language entry file built with runs as     Python your `.py` file — `python` in `python:3.14-slim`   TypeScript, JavaScript your `.ts` or `.js` file — `node` in `node:24-slim`   C++ the `.cpp` file with `main` `g++ -O2 -std=c++20 -static` in `gcc:14`, over every `.cpp` file in the folder and its subfolders the static binary, in `busybox`; ready in ~0.1 s   Java the main class's file: `Bot.java` for class `Bot`, no `package` line javac 21 in `eclipse-temurin:21-jdk`, over every `.java` file in the folder `java -jar` in `eclipse-temurin:21-jre`, heap up to ~370 MB; ready in ~0.2 s   C# the `.csproj`: one project, published as `bot.dll` `dotnet publish` in the .NET 10 SDK `dotnet bot.dll` in the .NET 10 ASP.NET Core runtime; ready in ~0.15 s

- Every bot gets its language's standard library (C#: .NET 10's built-in libraries, ASP.NET Core's included) and the approved packages: see Packages below.
- C++, Java and C# bots are compiled once per upload, offline, with 2 CPUs, 2 GB and 300 s (C++: no file over 64 MB, the binary included). A compile error rejects the upload with the compiler's messages (C++: its last 30 lines).
- Java compiles hot code during the first ticks, on the same CPU: those ticks run slower than the rest, so leave them room.

#### Uploads

- Upload your bot folder as a `.zip` or `.tar.gz` of at most 10 MB (unpacked: 50 MB, 2000 files), with the language and the entry file's path inside the archive (e.g. `bot.py`).
- Each upload becomes your team's next version, `<team>@<version>` on the leaderboard, and practises against the built-in bots. The site keeps your latest 5 versions, and any a tournament plays.
- Up to 10 uploads a team an hour. Compiled bots build one at a time: while another upload compiles, a C++, Java or C# upload is turned away with "try again in a minute", and that doesn't count.

#### Packages

Declare the packages your bot needs, then import them as usual. Players don't see the approved lists, so they steer no one's approach; your team page shows the approved packages your team uses or asked for.

language declare them in     Python `requirements.txt` at the archive's root (optional): `name` or `name==version` lines   TypeScript, JavaScript `package.json` at the root (optional): `"dependencies": {"name": "version"}`   C++ nothing: `#include` them (header-only libraries)   Java `maven.txt` at the root: `group:artifact` lines (only these are compiled in, and packed beside `bot.jar`)   C# your `.csproj`, as usual: `<PackageReference Include="Id" Version="…" />`

- An upload that declares a package that isn't approved, or another version than the approved one, is refused with a message naming them. The refusal is also your request: the organizers see it, other teams don't. For C++, a header the build can't find is the request.
- A version range or a bare name means the approved version: the image has only that one.
- List what your bot needs at run time, not your build or test tools.
