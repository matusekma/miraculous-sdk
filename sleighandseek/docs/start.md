<!-- Source: https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs -->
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

- [The story](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs#story)
- [Your first bot](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs#first-bot)
- [Starter kits](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs#kits)
- [Player kit](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs#player-kit)

[Rules](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules)

[Bot protocol](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol)

[Sandbox and languages](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits)

## The story

**Help Santa's elves deliver the Christmas gifts! 🎁**

To lighten his load this year, Santa has sent his elves to deliver the gifts to towns near and far. They have until the end of the night to deliver them. But the Grinch has other plans: his goblins are out to snatch as many gifts as they can, and the Christmas spirit with them.

Sometimes Santa sends a single elf, sometimes a little team, and the goblins always come in a gang. Every town is a tangle of houses and roads, some short and some long. Only Santa and his elves have the Naughty-or-Nice list, so only they know which houses get a gift this year. The goblins can only watch where the elves go, and guess.

Before the night begins, the goblins put up a few roadblocks: elves have to go around them, but goblins slip right through. When a goblin catches an elf, it grabs the first gift it can reach and rips it apart at the house where they met, or, if they bumped into each other on a road, at the next house along the goblin's way. That keeps it busy for three turns while the elf hurries on with the rest. Santa helps where he can: he has snowed in some houses, and every road to them is much slower to walk. And no goblin may lurk outside a house: after three turns of standing still, Santa shoos it along.

In every game your bot plays both sides in the same town, once as the elves and once as the goblins. The [rules](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules) say exactly how it all works.

## Your first bot

A bot is a program in any language that reads one JSON message per line on stdin and answers with one JSON line on stdout. The same bot plays both sides.

- **Download a [starter kit](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs#kits).** It is a complete bot that already plays by the rules, and it uploads as it is.
- **Read the [rules](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules) and the [bot protocol](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol)**, then make your bot smarter.
- **Test it on your machine** with the [player kit](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs#player-kit): it plays your bot against a random bot, itself or any other bot, under the site's rules, on new random maps, and shows you the games.
- **Upload it** on your team page, after you [log in](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/login) with the account the organizers gave you. Zip the bot folder's contents with the entry file at the zip's root, then choose the language and the entry file. It practises against the built-in bots: watch its games in the [replay viewer](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/replay) and download their full logs from [Games](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/games).
- **There will be a tournament for the final submissions.**

Print debug output to **stderr**, never to stdout: stdout carries the protocol. Each upload becomes your team's next version, and the latest one plays. [Sandbox and languages](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits) lists the time, memory and upload limits.

## Starter kits

languageentry file  python`bot.py`[download .zip](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/starter/python.zip) typescript`bot.ts`[download .zip](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/starter/typescript.zip) cpp`bot.cpp`[download .zip](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/starter/cpp.zip) java`Bot.java`[download .zip](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/starter/java.zip) csharp`bot.csproj`[download .zip](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/starter/csharp.zip)

Upload a zip as it is, with the language and entry file listed here, to try the site before writing a line. Its README.md says how to run or build it on your machine.

## Player kit

[Download the player kit (.zip)](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/player-kit.zip): the game and the bot protocol (the code this site runs), a random bot to play against, every starter kit, a command-line runner and an offline replay viewer. It needs Python 3.10 or newer and nothing else.

```
python play.py starter-kits/python/bot.py random              # 12 new random maps, one of each kind
python play.py my_bot.py my_bot.py --log logs                 # against itself; open the logs in viewer.html
python play.py --elf my_bot.py --goblin random --map walls --elves 3 --seeds random:50
```

It uses the site's rules, maps and time limits, on new random maps every run: a bot should do well on any map, not on a few. Your bot runs as a normal process (no sandbox), so its stderr shows in your terminal. The kit's README.md has the rest.
