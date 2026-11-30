// Sleigh & Seek — C# starter bot.
//
// Same language-neutral contract as the other kits (see protocol/SPEC.md): read ONE JSON message
// per line from stdin, write ONE JSON reply per line to stdout. Debug goes to stderr ONLY
// (Console.Error) — any non-protocol text on stdout corrupts the stream.
//
// This template plays a simple legal move; replace ChooseMoves with your strategy.

using System.Text.Json.Nodes;

JsonNode stat = null!;
string? line;
while ((line = Console.ReadLine()) != null)
{
    if (string.IsNullOrWhiteSpace(line)) continue;
    var m = JsonNode.Parse(line)!;
    var view = m["view"];
    JsonObject reply;
    switch ((string?)m["type"])
    {
        case "init":
            stat = m["static"]!;
            reply = new() { ["type"] = "ready", ["name"] = "csharp-starter" };
            break;
        // --- the draft pre-game: loadout -> slow_tiles -> goblin_setup -> elf_starts (see SPEC.md) ---
        case "loadout":
        {
            // Elf: {elf_idx: [gid, ...]}; list order = carry order (index 0 is lost first on a catch).
            var gids = Ints(view!["gift_ids"]).Order().ToList();
            var n = (int)view["n_elves"]!;
            var loadout = new JsonObject();
            for (var i = 0; i < n; i++)
                loadout[i.ToString()] = new JsonArray(gids.Where((_, k) => k % n == i).Select(g => (JsonNode?)g).ToArray());
            reply = new() { ["type"] = "loadout", ["loadout"] = loadout };
            break;
        }
        case "goblin_setup":
            // Goblin: a start node per goblin + roadblocks (the graph must stay connected); this places none.
            reply = new() { ["type"] = "goblin_setup", ["starts"] = view!["default_starts"]!.DeepClone(),
                            ["roadblocks"] = new JsonArray() };
            break;
        case "elf_starts":
            // Elf: a start node per elf; view has goblin_starts, roadblocks, your carrying lists.
            reply = new() { ["type"] = "elf_starts", ["starts"] = view!["default_starts"]!.DeepClone() };
            break;
        case "slow_tiles":
            // Elf, draft step 2 (every map has slow tiles): nodes whose roads become slow; this places none.
            reply = new() { ["type"] = "slow_tiles", ["tiles"] = new JsonArray() };
            break;
        case "obs":
            var moves = ChooseMoves(stat, m["obs"]!);
            // echo the tick: if you ever answer late, that reply is then never taken for the next tick
            reply = new() { ["type"] = "action", ["tick"] = m["obs"]!["tick"]!.DeepClone(),
                            ["moves"] = new JsonArray(moves.Select(x => (JsonNode?)x).ToArray()) };
            break;
        case "game_over":
            return;
        default:
            continue;
    }
    Console.WriteLine(reply.ToJsonString());   // Console.Out flushes on every write
}

// One move per unit, in unit order: a destination node id, or null to stay. obs["my"][i]["legal_targets"]
// lists the nodes unit i may move to this tick (empty while mid-edge). Elves also get obs["carrying"] +
// static["gift_dests"]; goblins see every unit's position but NOT gift destinations.
static List<int?> ChooseMoves(JsonNode stat, JsonNode obs)
{
    var moves = new List<int?>();
    foreach (var u in obs["my"]!.AsArray())
    {
        var targets = u!["legal_targets"]!.AsArray();
        moves.Add(targets.Count > 0 ? (int?)targets[0] : null);   // naive: step to the first open node
    }
    return moves;
}

static IEnumerable<int> Ints(JsonNode? array) => array!.AsArray().Select(x => (int)x!);
