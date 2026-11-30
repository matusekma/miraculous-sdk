# Java starter bot

Speaks the `protocol/SPEC.md` contract over stdin/stdout. It plays a simple legal move, each unit
stepping to the first node it may move to, and the draft's defaults: the rest is yours. Standard
library only: the JDK has no JSON library, so `Bot.java` carries a small reader/writer.

## Build and run
With JDK 21, in this folder: `javac -d out *.java`. Then play it with the player kit's `play.py`, in
the player kit's folder:
```
python play.py --elf "bot:java -cp starter-kits/java/out Bot" --goblin random
```
No JDK installed? Upload it as it is: the site compiles it (javac 21), and a compile error rejects
the upload with the compiler's messages.

## Write your bot
Edit `chooseMoves(stat, obs)` (and the draft's `loadout`, `slow_tiles`, `goblin_setup` and
`elf_starts` replies, for your own carry lists, slow tiles, Goblin starts and roadblocks, and Elf
starts). One move per unit, in `stat.my_units` order: a destination node id (must be in that unit's
`legal_targets`) or `null` to stay. The main loop echoes each `obs`'s `tick` in its `action`: keep
that if you rewrite the loop (an action without it forfeits). JSON arrives as `Map` / `List` /
`String` / `Long` / `Double` / `Boolean` / `null` — the `obj`, `arr` and `num` helpers cast them.
Debug with `System.err` — never `System.out` (stdout is the protocol channel).

## Submit
Upload the folder as a `.zip` / `.tar.gz` with language `java` and entry `Bot.java`. The platform
compiles it with `javac` in `eclipse-temurin:21-jdk` into `bot.jar` and runs `java -jar bot.jar`
in `eclipse-temurin:21-jre`, so:
- the build compiles **every `.java` file** in the folder, subfolders too, with no network: Java 21,
  its standard library, and the JARs the organizers approved that you name in
  `maven.txt` beside `Bot.java`, one `group:artifact` per line; they are packed beside
  `bot.jar`. No Maven / Gradle builds;
- the main class is the entry file's name (`Bot.java` → class `Bot`) in the default package — no
  `package` line in it; other classes may live in packages in subfolders;
- a compile error rejects the upload with javac's message;
- the heap may grow to ~370 MB of the 512 MB (the JVM's own memory needs the rest);
- the JIT compiles your hot code during the first ticks on the same single CPU: expect those ticks
  to run slower than the rest, and leave them room in the 100 ms.

Testing against other bots (any player can be the opponent): see `../README.md`.
