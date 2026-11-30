"""L3 subprocess bot runner: wrap an external process as a Policy by speaking line-delimited JSON
over stdin/stdout. Guarantees parity — an external bot plugs into the SAME game loop as an
in-process policy (design section 3, L3).

Timeout is enforced with reader/writer threads + queues (Windows has no select() on pipes). A late or
malformed reply becomes a forced no-op (all units stay), so a slow/hung bot can never stall the match
(design section 7, timeout test).

Nothing a bot sends may crash or stall the server: replies are read in chunks and a line over
MAX_LINE bytes forfeits; at most QUEUED replies wait to be read (a bot flooding more blocks on its own
pipe); messages to the bot go through a writer thread (a bot that stops reading fills its pipe, and
the thread waits, not the match); and any error a reply triggers in here is that bot's forfeit.
Every action echoes its obs's tick, so a late answer is never taken for a later tick.

A forfeit is remembered (`forfeited`: why). With STDERR_TAIL lines, the bot's stderr is read instead
of passed through, and only its last lines are kept (`stderr_tail()`), each cut to STDERR_LINE bytes
as it is read: what it printed before it died, without a chatty bot filling the server's memory or logs.
"""
from __future__ import annotations

import collections
import functools
import json
import os
import queue
import subprocess
import threading
import time

from .game_loop import Forfeit

_EOF, _TOO_LONG = object(), object()               # reader -> _recv markers, among the lines


def _number(text: str) -> int | float:
    """A JSON number written with a fraction or an exponent: an int if it is a whole one (5.0, 5e0),
    as JSON Schema's "integer" counts it. Some JSON libraries write every number as a double (Java's
    Gson reads 5 as 5.0 and writes it back so): their bots still send integer ticks, moves and draft
    answers. 5.5 stays a float, and is refused where an integer is due."""
    f = float(text)
    return int(f) if f.is_integer() else f


def _read(fd) -> bytes:
    try:
        return os.read(fd, 65536)
    except OSError:
        return b""


def _bot_errors_forfeit(method):
    """An unexpected error while handling a bot's reply is that bot's forfeit, never the match's
    crash (which would leak its process and replay the match forever)."""
    @functools.wraps(method)
    def call(self, *args):
        try:
            return method(self, *args)
        except Forfeit:
            raise
        except Exception as e:  # noqa: BLE001
            raise self._forfeit(f"{type(e).__name__}: {e}"[:300]) from e
    return call


class SubprocessBotPolicy:
    STDERR_TAIL = 0                                # 0: the bot's stderr goes where ours goes
    STDERR_LINE = 300                              # bytes kept of each stderr line
    MAX_LINE = 2**20                               # bytes in one reply; a longer one forfeits
    QUEUED = 16                                    # replies read ahead of the game

    def __init__(self, cmd: list[str], side: str, config, name: str | None = None, cwd=None):
        self.cmd, self.side, self.config = cmd, side, config
        self.name = name or f"{side}:{cmd[-1]}"
        self.cwd = cwd
        self.proc = None
        self._q: queue.Queue = queue.Queue(maxsize=self.QUEUED)
        self._out: queue.Queue = queue.Queue()     # holds at most one game's messages
        self._closed = False
        self._write_failed = False
        self._n_units = None
        self.forfeited: str | None = None
        self._stderr: collections.deque = collections.deque(maxlen=self.STDERR_TAIL or 1)
        self._stderr_done: threading.Thread | None = None
        self._writer_done: threading.Thread | None = None
        self._reader_done: threading.Thread | None = None

    def _forfeit(self, reason: str) -> Forfeit:
        self.forfeited = self.forfeited or reason
        return Forfeit(self.side, reason)

    def stderr_tail(self) -> list[str]:
        """The bot's last stderr lines (with STDERR_TAIL), once it has exited."""
        if self._stderr_done:
            self._stderr_done.join(timeout=1)
        return list(self._stderr) if self.STDERR_TAIL else []

    # --- process plumbing ---
    def _put(self, item) -> bool:
        """Queue a reply for _recv; False once the game is over (else a reader waiting on a full queue
        would wait forever)."""
        while not self._closed:
            try:
                self._q.put(item, timeout=0.2)
                return True
            except queue.Full:
                pass
        return False

    def _reader(self):
        fd, buf = self.proc.stdout.fileno(), b""
        while chunk := _read(fd):
            *lines, buf = (buf + chunk).split(b"\n")
            for line in lines:
                if len(line) > self.MAX_LINE:
                    self._put(_TOO_LONG)
                    return                         # stop reading: the bot blocks on its full pipe
                if not self._put(line):
                    return
            if len(buf) > self.MAX_LINE:
                self._put(_TOO_LONG)
                return
        if not buf or self._put(buf):              # a last line without a newline still counts
            self._put(_EOF)

    def _err_reader(self):
        """Keep the last STDERR_TAIL lines, each cut to STDERR_LINE bytes as it comes: never more."""
        fd, keep, line = self.proc.stderr.fileno(), self.STDERR_LINE, b""
        text = lambda b: b.decode("utf-8", "replace")
        while chunk := _read(fd):
            *ends, rest = chunk.split(b"\n")
            if ends:
                self._stderr.append(text((line + ends[0])[:keep]))
                self._stderr.extend(text(p[:keep]) for p in ends[1:][-self.STDERR_TAIL:])
                line = b""
            line = (line + rest)[:keep]
        if line:
            self._stderr.append(text(line))

    def _writer(self):
        while (data := self._out.get()) is not None:
            try:
                self.proc.stdin.write(data)
                self.proc.stdin.flush()
            except (OSError, ValueError):          # the bot exited or closed its stdin
                self._write_failed = True
                return

    def _send(self, obj):
        """Never blocks: a bot that stops reading only delays its own messages."""
        if self._write_failed:
            raise self._forfeit("bot process closed the pipe")
        self._out.put((json.dumps(obj) + "\n").encode())

    def _check(self, line):
        if line is _EOF:
            raise self._forfeit("bot process closed the pipe")
        if line is _TOO_LONG:
            raise self._forfeit(f"reply too long (over {self.MAX_LINE} bytes)")

    def _recv(self, timeout_ms, expect=None, tick=None):
        """Return a parsed reply, "malformed", None on timeout, or raise Forfeit if the process
        closed/crashed. With `expect`, a reply whose "type" is a different one is a late answer to an
        EARLIER request (e.g. the 'ready' of a bot still importing torch at the handshake deadline):
        it is skipped instead of being taken as this answer, which would desync every later reply.
        With `tick`, the reply must echo it: one naming another tick is skipped the same way (a bot
        late once would otherwise play every later move a tick late), one without forfeits."""
        deadline = time.monotonic() + timeout_ms / 1000.0
        while True:
            try:
                line = self._q.get(timeout=max(0.0, deadline - time.monotonic()))
            except queue.Empty:
                return None
            self._check(line)
            try:
                reply = json.loads(line, parse_float=_number)
            except (ValueError, RecursionError):   # bad JSON or UTF-8, or nested too deep
                return "malformed"
            if not isinstance(reply, dict):
                return reply
            if expect is not None and reply.get("type", expect) != expect:
                continue
            if tick is not None:
                if type(reply.get("tick")) is not int:
                    raise self._forfeit("action without its tick (echo obs.tick)")
                if reply["tick"] != tick:
                    continue
            return reply

    def _noop(self, reason):
        """A late or broken action: the bot's units stay (reason: for logs)."""
        return [None] * self._n_units

    # --- Policy surface ---
    @_bot_errors_forfeit
    def reset(self, static):
        self.static, self._n_units = static, len(static["my_units"])
        self.proc = subprocess.Popen(self.cmd, cwd=self.cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.PIPE if self.STDERR_TAIL else None)
        self._reader_done = threading.Thread(target=self._reader, daemon=True)
        self._reader_done.start()
        self._writer_done = threading.Thread(target=self._writer, daemon=True)
        self._writer_done.start()
        if self.STDERR_TAIL:
            self._stderr_done = threading.Thread(target=self._err_reader, daemon=True)
            self._stderr_done.start()
        self._send({"type": "init", "static": static})
        reply = self._recv(self.config.handshake_timeout_ms, expect="ready")
        if isinstance(reply, dict) and isinstance(reply.get("name"), str) and reply["name"]:
            self.name = reply["name"][:60]

    # --- draft pre-game (design 2.11): None/junk -> the game loop falls back to the default ---
    def _ask(self, msg_type: str, view) -> dict:
        self._send({"type": msg_type, "view": view})
        reply = self._recv(self.config.handshake_timeout_ms, expect=msg_type)
        return reply if isinstance(reply, dict) else {}

    @_bot_errors_forfeit
    def choose_loadout(self, view):
        try:                                       # JSON object keys arrive as strings
            return {int(e): gids for e, gids in self._ask("loadout", view)["loadout"].items()}
        except (KeyError, TypeError, ValueError, AttributeError):
            return None

    @_bot_errors_forfeit
    def goblin_setup(self, view) -> dict:
        return self._ask("goblin_setup", view)

    @_bot_errors_forfeit
    def choose_elf_starts(self, view):
        return self._ask("elf_starts", view).get("starts")

    @_bot_errors_forfeit
    def place_slow_tiles(self, view):
        """Elf, only when the rules have elf-placed slow tiles (n_slow_tiles > 0)."""
        return self._ask("slow_tiles", view).get("tiles") or []

    @_bot_errors_forfeit
    def act(self, obs) -> list:
        self._send({"type": "obs", "obs": obs})
        reply = self._recv(self.config.tick_timeout_ms, expect="action", tick=obs.get("tick"))
        if reply is None:
            return self._noop("tick timeout")
        moves = reply.get("moves") if isinstance(reply, dict) else None
        if not isinstance(moves, list) or not all(m is None or type(m) is int for m in moves):
            return self._noop("malformed action")
        if len(moves) != self._n_units:
            return self._noop("wrong move count")
        return moves

    def game_over(self, result):
        if self.proc is None:                      # never started: the other bot died at the handshake
            return
        try:
            self._send({"type": "game_over", "result": result})
        except Forfeit:
            pass

    def close(self):
        self._closed = True
        if self.proc is None:
            return
        self._out.put(None)                        # the writer sends what's queued (game_over), then ends
        self._writer_done.join(timeout=0.2)        # ...unless the bot stopped reading
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=2)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        self._writer_done.join(timeout=1)          # a write blocked on the pipe fails once the bot is gone
        if not self._writer_done.is_alive():       # else closing would wait on its lock
            try:
                self.proc.stdin.close()            # else a dead bot's pipe errors again at GC
            except OSError:
                pass
        for thread, pipe in ((self._reader_done, self.proc.stdout), (self._stderr_done, self.proc.stderr)):
            if thread and pipe:
                thread.join(timeout=1)             # at the bot's EOF; a reader still reading keeps its fd
                if not thread.is_alive():
                    pipe.close()
