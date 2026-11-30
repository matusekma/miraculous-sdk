#!/usr/bin/env python3
"""Zip the bot for upload: bot.ts at the archive root plus src/*.ts, nothing else.

  python3 tools/pack.py                 # -> upload.zip in this bot's folder
  python3 tools/pack.py --out my.zip

On the site: language TypeScript, entry file bot.ts.
"""
import argparse
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # this bot's folder
BOT = ROOT


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--out", default=os.path.join(ROOT, "upload.zip"))
    args = ap.parse_args()
    files = ["bot.ts"] + sorted(os.path.join("src", f) for f in os.listdir(os.path.join(BOT, "src")) if f.endswith(".ts"))
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with zipfile.ZipFile(args.out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(os.path.join(BOT, f), f)
    size = os.path.getsize(args.out)
    print(f"{args.out}: {len(files)} files, {size / 1024:.1f} KiB")
    for f in files:
        print(f"  {f}")


if __name__ == "__main__":
    main()
