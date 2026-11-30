"use strict";
const svg = document.getElementById("board");
const NS = "http://www.w3.org/2000/svg";
const CY = 300, R = 232, NODE_R = 13, SC = 1.5;   // SC: board units per sprite pixel
let W = 600, CX = 300, RX = R;     // the board's width: wider than tall on a wide screen (fit())

let bundle = null, coords = [], frame = 0, timer = null;
let snowy = new Set();          // grid tiles all of whose roads are slow: snow (or ringed by it, the same to walk)
const isGrid = () => bundle.config?.graph_kind === "grid";

// On a wide screen the board is wider than tall: stretch the map sideways to fill it (up to 1.8:1)
// rather than leave a square in the middle. Phones and narrow windows keep it square.
const NARROW = window.matchMedia("(max-width: 1000px)");
function fit() {
  const box = svg.getBoundingClientRect();
  const aspect = NARROW.matches || !box.height ? 1 : Math.min(1.8, Math.max(1, box.width / box.height));
  W = Math.round(600 * aspect); CX = W / 2; RX = R + (W - 600) / 2;
  svg.setAttribute("viewBox", `0 0 ${W} 600`);
}

const coord = (i) => coords[i];
// shrink nodes on big maps so neighbours don't overlap
const nodeR = () => Math.min(NODE_R, Math.max(3, 0.35 * (2 * R) / Math.sqrt(bundle.n_nodes)));
function layout() {
  const n = bundle.n_nodes;
  coords = [];
  snowy = new Set();
  if (isGrid())                           // a road touching snow is slow (weight > 1), every other one 1
    for (const u in bundle.graph) {
      const ws = Object.values(bundle.graph[u]);
      if (ws.length && ws.every((w) => w > 1)) snowy.add(+u);
    }
  for (let i = 0; i < n; i++) {
    if (bundle.pos) {                     // spatial map: real positions, unit square -> board
      const [x, y] = bundle.pos[i];
      coords.push({ x: CX - RX + 2 * RX * x, y: CY - R + 2 * R * y });
    } else {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      coords.push({ x: CX + RX * Math.cos(a), y: CY + R * Math.sin(a) });
    }
  }
  // Spatial points are uniform random, so some nearly coincide: push pairs apart (display only;
  // the game's positions and road weights are unchanged).
  const minD = 2 * nodeR() + 2, clampX = (v) => Math.min(CX + RX, Math.max(CX - RX, v)),
        clampY = (v) => Math.min(CY + R, Math.max(CY - R, v));
  for (let it = 0, moved = true; moved && it < 300; it++) {
    moved = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const p = coords[i], q = coords[j];
      let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d >= minD) continue;
      if (d === 0) { dx = 1; dy = 0; d = 1; }
      const s = (minD - d) / 2 / d;
      p.x = clampX(p.x - dx * s); p.y = clampY(p.y - dy * s);
      q.x = clampX(q.x + dx * s); q.y = clampY(q.y + dy * s);
      moved = true;
    }
  }
}
function el(tag, attrs, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}
// sprites.js art centred (dx, dy) sprite pixels away from point p
function sprite(name, p, dx = 0, dy = 0, attrs = {}) {
  const s = SPRITES[name], w = s.w * SC, h = s.h * SC;
  return el("image", { href: s.url, x: p.x + dx * SC - w / 2, y: p.y + dy * SC - h / 2, width: w, height: h, ...attrs });
}
// upper left (kids sit upper right of their node); a unit fanned out beside another (p.n > 0) puts
// it on its right instead, clear of its neighbour's badge
function badge(name, p, n, color) {
  const side = p.n ? 1 : -1;
  svg.appendChild(sprite(name, p, 11 * side, -11));
  svg.appendChild(el("text", { x: p.x + 18 * SC * side, y: p.y - 7 * SC, "text-anchor": p.n ? "start" : "end", "font-size": 9 * SC,
    "font-weight": "bold", fill: color }, n));
}
function isBlocked(u, v) {
  return bundle.roadblocks.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
}
function unitPos(key, idx, f) {
  const u = bundle.frames[f][key][idx];
  if (u.node != null) return coord(u.node);
  let from = u.transit.to;
  for (let k = f - 1; k >= 0; k--) { const p = bundle.frames[k][key][idx]; if (p.node != null) { from = p.node; break; } }
  const a = coord(from), b = coord(u.transit.to), fr = u.transit.progress / u.transit.weight;
  return { x: a.x + (b.x - a.x) * fr, y: a.y + (b.y - a.y) * fr };
}

function render() {
  const fr = bundle.frames[frame];
  svg.innerHTML = "";
  // snow under the grid's snowy tiles (patches merge into fields)
  for (const i of snowy) { const p = coord(i); svg.appendChild(el("circle", { cx: p.x, cy: p.y, r: 1.7 * nodeR(), fill: "#d4e9f7" })); }
  // edges; on a grid, slow roads (touching snow) in blue
  const seen = new Set(), grid = isGrid();
  for (const u in bundle.graph) for (const v in bundle.graph[u]) {
    const a = +u, b = +v, key = Math.min(a, b) + "-" + Math.max(a, b);
    if (seen.has(key)) continue; seen.add(key);
    const p = coord(a), q = coord(b), blk = isBlocked(a, b), slow = grid && bundle.graph[u][v] > 1;
    svg.appendChild(el("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y,
      stroke: blk ? "#c0392b" : slow ? "#7fb6dd" : "#c8d4dc", "stroke-width": blk ? 2.5 : 1.5,
      "stroke-dasharray": blk ? "5 4" : "" }));
  }
  // nodes
  for (let i = 0; i < bundle.n_nodes; i++) {
    const p = coord(i);
    const r = nodeR();
    svg.appendChild(el("circle", { cx: p.x, cy: p.y, r, fill: "#fff", stroke: "#9fb3c0" }));
    if (r >= 9) svg.appendChild(el("text", { x: p.x, y: p.y + 4, "text-anchor": "middle", "font-size": 11, fill: "#6b7c8a" }, i));
  }
  // a kid waits at every destination; beside them each gift once delivered, or what's left of it.
  // Gifts share a destination only on old maps (distinct_dests off) or with more gifts than nodes:
  // one kid, their outcomes side by side.
  const shown = {};
  for (const g of bundle.gifts) {
    const st = fr.gift_status[g.gid], p = coord(g.dest);
    if (!(g.dest in shown)) { shown[g.dest] = 0; svg.appendChild(sprite("kid", p, 12, -13)); }
    if (st === "delivered" || st === "destroyed")
      svg.appendChild(sprite(st === "delivered" ? "gift" : "broken", p, 22 + 13 * shown[g.dest]++, -6));
  }
  // goblins, then elves on top; badge = gift being destroyed (with countdown) or gifts carried.
  // Goblins on one spot, or nearly (on their way along the same road), are drawn once with their
  // number; an elf on their spot (a catch) is fanned out to the right.
  const taken = {};
  const spread = (p) => {
    const k = p.x + "," + p.y, n = taken[k] = (taken[k] ?? -1) + 1;
    return { x: p.x + 16 * SC * n, y: p.y, n };
  };
  const packs = new Map(), cell = 8 * SC;
  fr.goblins.forEach((g, i) => {
    const p = unitPos("goblins", i, frame), k = Math.round(p.x / cell) + "," + Math.round(p.y / cell);
    if (!packs.has(k)) packs.set(k, { p, n: 0, timer: 0 });
    const pack = packs.get(k);
    pack.n++;
    if (g.destroy_timer > 0) pack.timer = pack.timer ? Math.min(pack.timer, g.destroy_timer) : g.destroy_timer;
  });
  for (const pack of packs.values()) {
    const p = spread(pack.p);
    svg.appendChild(sprite("goblin", p));
    if (pack.n > 1) svg.appendChild(el("text", { x: p.x + 9 * SC, y: p.y + 12 * SC, "font-size": 10 * SC,
      "font-weight": "bold", fill: "#2f5d1e", stroke: "#fff", "stroke-width": 3 * SC, "paint-order": "stroke" }, `×${pack.n}`));
    if (pack.timer) badge("broken", p, pack.timer, "#872c1d");
  }
  fr.elves.forEach((e, i) => {
    const p = spread(unitPos("elves", i, frame));
    svg.appendChild(sprite("elf", p));
    if (e.carrying.length) badge("gift", p, e.carrying.length, "#241009");
  });

  document.getElementById("scrub").value = frame;
  const last = bundle.frames.length - 1;
  document.getElementById("status").textContent =
    `tick ${fr.tick} of ${last} · delivered so far ${Object.values(fr.gift_status).filter(x => x === "delivered").length}`
    + ` · destroyed ${Object.values(fr.gift_status).filter(x => x === "destroyed").length}` + (frame === last ? " · final" : "");
  document.getElementById("moves").textContent = fr.moves
    ? `moves sent (per unit; null = stay): elf ${JSON.stringify(fr.moves.elf)} · goblin ${JSON.stringify(fr.moves.goblin)}` : "";
}

const $ = (id) => document.getElementById(id);
let current = null;

function show(b, meta) {
  stop();
  bundle = b;
  frame = 0;
  fit();
  layout();
  $("scrub").max = bundle.frames.length - 1;
  const res = bundle.result;
  $("title").textContent = meta.title;
  $("meta").textContent = meta.line;
  $("result").textContent = `Delivered ${res.delivered} of ${res.n_gifts} gifts, ${res.destroyed} destroyed, in ${res.ticks} ticks`
    + (res.forfeit ? ` · the ${res.forfeit} forfeited${res.forfeit_reason ? ": " + res.forfeit_reason : ""}` : "");
  $("stderr").hidden = !res.forfeit_stderr;
  $("stderr").textContent = (res.forfeit_stderr || []).join("\n");
  $("download").hidden = !meta.download;
  if (meta.download) $("download").href = meta.download;
  render();
}

// a game log: the site's (practice / tournament) or the player kit's (local)
function metaOf(g, download) {
  const kind = g.kind === "tournament" ? `tournament ${g.tournament}, round ${g.round}`
             : g.kind === "local" ? `played locally${g.map ? ", map " + g.map : ""}` : g.kind || "game";
  return {title: `${g.elf || "?"} (Elf) vs ${g.goblin || "?"} (Goblin)`,
          line: [kind, g.n_nodes && `${g.n_nodes} nodes`, g.seed != null && `seed ${g.seed}`, g.game && `game ${g.game} of 2 (sides swap)`,
                 g.time && g.time.replace("T", " ").replace("Z", " UTC")].filter(Boolean).join(" · "),
          download};
}

async function loadGame(id) {
  const r = await fetch(`/api/games/${id}`);
  const g = await r.json();
  if (g.error) { $("title").textContent = g.error; return; }
  current = id;
  history.replaceState(null, "", `/replay?game=${id}`);
  show(g, metaOf(g, `/api/games/${id}?download=1`));
  markCurrent();
}

async function loadFile(file) {                      // a downloaded log, or one from the player kit
  try {
    const g = JSON.parse(await file.text());
    if (!g.frames || !g.graph) throw new Error("not a game log");
    current = null;
    if ($("games")) markCurrent();
    show(g, metaOf(g));
  } catch (e) {
    $("title").textContent = `${file.name}: ${e.message}`;
  }
}

let listPages = null;                          // the site's game list, a page at a time (pager.js)
async function loadList(offset = 0) {
  const limit = 50;
  listPages = listPages || pager($("pages"), loadList);
  const {rows, total} = await page("/api/games", offset, limit);
  listPages.show(offset, limit, total);
  $("games").querySelector("tbody").replaceChildren(...rows.map(g => {
    const tr = document.createElement("tr");
    tr.dataset.id = g.id;
    tr.insertCell().textContent = `${g.elf} vs ${g.goblin}`;
    tr.insertCell().textContent = (g.kind === "tournament" ? `${g.tournament} r${g.round}` : "practice")
                                  + (g.n_nodes ? ` · ${g.n_nodes}` : "");
    tr.title = (g.seed != null ? `seed ${g.seed}, ` : "") + `game ${g.game} of 2 · ${g.time}`;
    tr.insertCell().textContent = `${g.delivered ?? g.score}/${g.n_gifts}` + (g.forfeit ? " ⚑" : "");
    tr.onclick = () => loadGame(g.id);
    return tr;
  }));
  if (!rows.length) $("games").querySelector("tbody").innerHTML = "<tr><td class='muted'>No games to show yet.</td></tr>";
  markCurrent();
  return rows;
}
function markCurrent() {
  for (const tr of $("games").querySelectorAll("tr")) tr.classList.toggle("current", tr.dataset.id === current);
}

async function tryMatchup() {                        // organizers only: a game played now
  const q = new URLSearchParams({elf: $("elf").value, goblin: $("goblin").value, seed: $("seed").value,
                                 map: $("map").value});
  $("title").textContent = "playing…";
  const b = await (await fetch("/api/replay?" + q)).json();
  if (b.error) { $("title").textContent = b.error; return; }
  current = null;
  markCurrent();
  show(b, {title: `${q.get("elf")} (Elf) vs ${q.get("goblin")} (Goblin)`,
           line: `played just now, not stored · seed ${q.get("seed")} · ${b.n_nodes} nodes`});
}

function stop() { if (timer) { clearInterval(timer); timer = null; $("play").textContent = "▶ Play"; } }
function play() {
  if (timer) return stop();
  if (frame >= bundle.frames.length - 1) frame = 0;
  $("play").textContent = "⏸ Pause";
  timer = setInterval(() => {
    if (frame >= bundle.frames.length - 1) return stop();
    frame++; render();
  }, +$("speed").value);
}
const go = (f) => { if (bundle) { frame = Math.max(0, Math.min(bundle.frames.length - 1, f)); render(); } };

for (const img of document.querySelectorAll("img[data-sprite]")) img.src = SPRITES[img.dataset.sprite].url;
$("play").onclick = () => { if (bundle) play(); };
$("step").onclick = () => { stop(); go(frame + 1); };
$("back").onclick = () => { stop(); go(frame - 1); };
$("speed").onchange = () => { if (timer) { stop(); play(); } };
$("scrub").oninput = (e) => go(+e.target.value);
document.addEventListener("keydown", (e) => {
  if (!bundle || e.target.matches("input, select, textarea")) return;
  if (e.key === " ") { e.preventDefault(); play(); }
  else if (e.key === "ArrowRight") { stop(); go(frame + 1); }
  else if (e.key === "ArrowLeft") { stop(); go(frame - 1); }
});
if ($("load")) $("load").onclick = tryMatchup;
if ($("file")) $("file").onchange = (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); };
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
});
let resizing = null;
window.addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => { if (bundle) { fit(); layout(); render(); } }, 150);
});

if ($("games")) (async () => {                     // the site: the games this viewer may see
  const rows = await loadList();
  const asked = new URLSearchParams(location.search).get("game");
  if (asked) loadGame(asked);
  else if (rows.length) loadGame(rows[0].id);         // the newest game this viewer may see
})();
