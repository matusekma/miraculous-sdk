# C# starter bot

Speaks the `protocol/SPEC.md` contract over stdin/stdout. It plays a simple legal move, each unit
stepping to the first node it may move to, and the draft's defaults: the rest is yours. Files:
`bot.csproj` (the project, and the entry file) and `Program.cs`. No packages — JSON comes from the
built-in `System.Text.Json`.

## Build and run
With the .NET 10 SDK: `dotnet run` (it then waits for protocol messages on stdin). To play it,
publish once in this folder, then hand the result to the player kit's `play.py` as a `bot:` player,
in the player kit's folder:
```
dotnet publish -c Release -o out
python play.py --elf "bot:dotnet starter-kits/csharp/out/bot.dll" --goblin random
```
No .NET installed? Upload it as it is: the site builds it (`dotnet publish`), and a build error
rejects the upload with the compiler's messages.

## Write your bot
Edit `ChooseMoves` in `Program.cs` (and the draft's `loadout`, `slow_tiles`, `goblin_setup` and
`elf_starts` replies, for your own carry lists, slow tiles, Goblin starts and roadblocks, and Elf
starts). One move per unit, in `static.my_units` order: a destination node id (must be in that
unit's `legal_targets`) or `null` to stay. The main loop echoes each `obs`'s `tick` in its `action`:
keep that if you rewrite the loop (an action without it forfeits). Debug with
`Console.Error.WriteLine` — never `Console.WriteLine` (stdout is the protocol channel). More `.cs`
files in the folder are compiled too.

## Submit
Upload the folder as a `.zip` / `.tar.gz` with language `csharp` and entry `bot.csproj`. The
platform runs `dotnet publish -c Release` on it in `mcr.microsoft.com/dotnet/sdk:10.0` and then
`dotnet bot.dll` in `mcr.microsoft.com/dotnet/aspnet:10.0` (the .NET runtime plus ASP.NET Core), so:
- the build has no network: what ships with .NET, plus the NuGet packages the organizers approved,
  referenced as usual with `<PackageReference Include="Id" Version="…" />`;
  any other is refused (`NU1101` if it gets as far as the build). What ships with .NET includes
  ASP.NET Core's shared framework, e.g. `Microsoft.Extensions.*`: add
  `<FrameworkReference Include="Microsoft.AspNetCore.App" />`;
- keep `<TargetFramework>net10.0</TargetFramework>` — the runtime image has .NET 10 only;
- one project: whatever its file name, it is published as `bot.dll`, an executable (the build sets
  `AssemblyName=bot`, which would also rename a referenced project, and `OutputType=Exe`);
- a compile error rejects the upload with the compiler's errors (warnings are left out).

Testing against other bots (any player can be the opponent): see `../README.md`.
