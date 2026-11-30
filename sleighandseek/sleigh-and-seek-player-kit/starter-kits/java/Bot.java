// Sleigh & Seek — Java starter bot.
//
// Same language-neutral contract as the Python kit (see protocol/SPEC.md): read ONE JSON message
// per line from stdin, write ONE JSON reply per line to stdout. Debug goes to System.err ONLY — any
// non-protocol text on stdout corrupts the stream.
//
// Standard library only; the JDK has no JSON library, so a small reader/writer is at the bottom.
// JSON values map to Map<String, Object> (objects), List<Object> (arrays), String, Long (integers),
// Double (other numbers), Boolean and null.
//
// This template plays a simple legal move; replace `chooseMoves` with your strategy.

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class Bot {
    static Map<String, Object> stat;                       // init.static: keep it, later messages omit the graph

    static void log(Object msg) { System.err.println(msg); }   // debug goes to stderr, never stdout

    @SuppressWarnings("unchecked")
    static Map<String, Object> obj(Object v) { return (Map<String, Object>) v; }

    @SuppressWarnings("unchecked")
    static List<Object> arr(Object v) { return (List<Object>) v; }

    static int num(Object v) { return ((Number) v).intValue(); }

    // One move per unit, in static.my_units order: a node id (one of its legal_targets) or null to stay.
    // obs.my[i].legal_targets already lists the nodes unit i may move to this tick (empty while
    // mid-edge). Elf bots also get obs.carrying + static.gift_dests; Goblin bots get every unit's
    // position but NOT gift destinations.
    static List<Integer> chooseMoves(Map<String, Object> stat, Map<String, Object> obs) {
        List<Integer> moves = new ArrayList<>();
        for (Object o : arr(obs.get("my"))) {
            List<Object> targets = arr(obj(o).get("legal_targets"));
            moves.add(targets.isEmpty() ? null : num(targets.get(0)));   // naive: step to the first open node
        }
        return moves;
    }

    static List<Integer> sortedGiftIds(Map<String, Object> view) {
        List<Integer> gids = new ArrayList<>();
        for (Object g : arr(view.get("gift_ids"))) gids.add(num(g));
        gids.sort(null);
        return gids;
    }

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        String line;
        while ((line = in.readLine()) != null) {
            line = line.strip();
            if (line.isEmpty()) continue;
            Map<String, Object> m = obj(Json.parse(line));
            Map<String, Object> view = m.containsKey("view") ? obj(m.get("view")) : null;
            String type = (String) m.get("type");
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("type", type);   // a reply has its request's type, except init -> ready and obs -> action
            switch (type) {
                case "init" -> {
                    stat = obj(m.get("static"));
                    out.put("type", "ready");
                    out.put("name", "java-starter");
                }
                // --- the draft pre-game: loadout -> slow_tiles -> goblin_setup -> elf_starts (see SPEC.md) ---
                case "loadout" -> {  // Elf: {elf_idx: [gid, ...]}; list order = carry order (index 0 is lost first on a catch)
                    List<Integer> gids = sortedGiftIds(view);
                    int n = num(view.get("n_elves"));
                    Map<String, Object> loadout = new LinkedHashMap<>();
                    for (int i = 0; i < n; i++) {
                        List<Integer> mine = new ArrayList<>();
                        for (int k = i; k < gids.size(); k += n) mine.add(gids.get(k));
                        loadout.put(String.valueOf(i), mine);
                    }
                    out.put("loadout", loadout);
                }
                case "slow_tiles" ->      // Elf, draft step 2 (every map has slow tiles): nodes whose roads become slow; this places none
                    out.put("tiles", List.of());
                case "goblin_setup" -> {  // Goblin: a start node per goblin + roadblocks (the graph must stay connected); this places none
                    out.put("starts", view.get("default_starts"));
                    out.put("roadblocks", List.of());
                }
                case "elf_starts" ->      // Elf: a start node per elf; view has goblin_starts, roadblocks, your carrying lists
                    out.put("starts", view.get("default_starts"));
                case "obs" -> {
                    Map<String, Object> obs = obj(m.get("obs"));
                    out.put("type", "action");
                    out.put("tick", obs.get("tick"));   // echo it: if you ever answer late, that reply is then never taken for the next tick
                    out.put("moves", chooseMoves(stat, obs));
                }
                case "game_over" -> { return; }
                default -> { continue; }
            }
            System.out.print(Json.write(out) + "\n");
            System.out.flush();
        }
    }

    // ------------------------------------------------------------------------------------------ //
    // Minimal JSON (RFC 8259): parse(text) -> Map / List / String / Long / Double / Boolean / null;
    // write(value) -> text, from those plus any Map, Collection or Number.
    // ------------------------------------------------------------------------------------------ //
    static final class Json {
        private static final Pattern NUMBER = Pattern.compile("-?(?:0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?");
        private final String s;
        private int i;

        private Json(String s) { this.s = s; }

        static Object parse(String text) {
            Json p = new Json(text);
            Object v = p.value();
            p.ws();
            if (p.i != text.length()) throw p.error("trailing characters");
            return v;
        }

        static String write(Object v) {
            StringBuilder b = new StringBuilder();
            write(v, b);
            return b.toString();
        }

        private IllegalArgumentException error(String what) {
            return new IllegalArgumentException("JSON: " + what + " at offset " + i);
        }

        private void ws() {
            while (i < s.length() && " \t\n\r".indexOf(s.charAt(i)) >= 0) i++;
        }

        private void expect(char c) {
            ws();
            if (i >= s.length() || s.charAt(i) != c) throw error("expected '" + c + "'");
            i++;
        }

        private boolean consume(char c) {
            ws();
            if (i < s.length() && s.charAt(i) == c) { i++; return true; }
            return false;
        }

        private Object value() {
            ws();
            if (i >= s.length()) throw error("unexpected end");
            return switch (s.charAt(i)) {
                case '{' -> object();
                case '[' -> array();
                case '"' -> string();
                case 't' -> literal("true", Boolean.TRUE);
                case 'f' -> literal("false", Boolean.FALSE);
                case 'n' -> literal("null", null);
                default -> number();
            };
        }

        private Map<String, Object> object() {
            i++;
            Map<String, Object> m = new LinkedHashMap<>();
            if (consume('}')) return m;
            do {
                ws();
                String key = string();
                expect(':');
                m.put(key, value());
            } while (consume(','));
            expect('}');
            return m;
        }

        private List<Object> array() {
            i++;
            List<Object> a = new ArrayList<>();
            if (consume(']')) return a;
            do a.add(value()); while (consume(','));
            expect(']');
            return a;
        }

        private Object number() {
            Matcher n = NUMBER.matcher(s).region(i, s.length());
            if (!n.lookingAt()) throw error("unexpected character");
            i = n.end();
            if (n.group(1) == null && n.group(2) == null) return Long.parseLong(n.group());
            return Double.parseDouble(n.group());
        }

        private Object literal(String word, Object v) {
            if (!s.startsWith(word, i)) throw error("unexpected character");
            i += word.length();
            return v;
        }

        private String string() {
            if (i >= s.length() || s.charAt(i) != '"') throw error("expected a string");
            i++;
            StringBuilder b = new StringBuilder();
            while (true) {
                if (i >= s.length()) throw error("unterminated string");
                char c = s.charAt(i++);
                if (c == '"') return b.toString();
                if (c < 0x20) throw error("control character in string");
                if (c != '\\') { b.append(c); continue; }
                if (i >= s.length()) throw error("unterminated string");
                char e = s.charAt(i++);
                switch (e) {
                    case '"', '\\', '/' -> b.append(e);
                    case 'b' -> b.append('\b');
                    case 'f' -> b.append('\f');
                    case 'n' -> b.append('\n');
                    case 'r' -> b.append('\r');
                    case 't' -> b.append('\t');
                    case 'u' -> {   // one UTF-16 unit; a surrogate pair arrives as two escapes, as Java stores it
                        int code = 0;
                        for (int k = 0; k < 4; k++) {
                            int d = i < s.length() ? Character.digit(s.charAt(i++), 16) : -1;
                            if (d < 0) throw error("bad \\u escape");
                            code = code * 16 + d;
                        }
                        b.append((char) code);
                    }
                    default -> throw error("bad escape");
                }
            }
        }

        private static void write(Object v, StringBuilder b) {
            if (v == null || v instanceof Boolean || v instanceof Number) {
                b.append(v);
            } else if (v instanceof Map<?, ?> m) {
                b.append('{');
                String sep = "";
                for (var e : m.entrySet()) {
                    b.append(sep);
                    quote(String.valueOf(e.getKey()), b);
                    b.append(':');
                    write(e.getValue(), b);
                    sep = ",";
                }
                b.append('}');
            } else if (v instanceof Collection<?> c) {
                b.append('[');
                String sep = "";
                for (Object x : c) {
                    b.append(sep);
                    write(x, b);
                    sep = ",";
                }
                b.append(']');
            } else {
                quote(v.toString(), b);
            }
        }

        // Non-ASCII goes out as \\u escapes, so the output is the same whatever the container's locale.
        private static void quote(String str, StringBuilder b) {
            b.append('"');
            for (char c : str.toCharArray()) {
                switch (c) {
                    case '"' -> b.append("\\\"");
                    case '\\' -> b.append("\\\\");
                    case '\n' -> b.append("\\n");
                    case '\r' -> b.append("\\r");
                    case '\t' -> b.append("\\t");
                    default -> {
                        if (c < 0x20 || c > 0x7e) b.append(String.format("\\u%04x", (int) c));
                        else b.append(c);
                    }
                }
            }
            b.append('"');
        }
    }
}
