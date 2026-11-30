// Sleigh & Seek — C++ starter bot.
//
// Same language-neutral contract as the other kits (see protocol/SPEC.md): read ONE JSON message
// per line from stdin, write ONE JSON reply per line to stdout. Debug goes to stderr ONLY — any
// non-protocol text on stdout corrupts the stream.
//
// Build: g++ -O2 -std=c++20 -o bot bot.cpp   (the platform adds -static and compiles every .cpp in
// your folder together). Standard library only: a small JSON reader/writer is included below.
//
// This template plays a simple legal move; replace `choose_moves` with your strategy.

#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstdio>
#include <iostream>
#include <set>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

// ------------------------------------------------------------------------------------------------
// JSON: objects (keys keep their order), arrays, strings, numbers (doubles: integers exact up to
// 2^53), true/false/null. A missing key reads as null, like Python's dict.get.
// ------------------------------------------------------------------------------------------------
struct Json {
    enum Kind { Null, Bool, Number, String, Array, Object } kind = Null;
    bool boolean = false;
    double number = 0;
    std::string str;
    std::vector<Json> items;                              // Array
    std::vector<std::pair<std::string, Json>> fields;     // Object

    Json() = default;
    Json(std::nullptr_t) {}
    Json(bool b) : kind(Bool), boolean(b) {}
    Json(int n) : kind(Number), number(n) {}
    Json(double n) : kind(Number), number(n) {}
    Json(const char* s) : kind(String), str(s) {}
    Json(std::string s) : kind(String), str(std::move(s)) {}
    static Json array(std::vector<Json> a = {}) { Json j; j.kind = Array; j.items = std::move(a); return j; }
    static Json object() { Json j; j.kind = Object; return j; }

    bool is_null() const { return kind == Null; }
    int as_int() const { return static_cast<int>(number); }
    const Json& operator[](const std::string& key) const {
        static const Json null;
        for (const auto& [k, v] : fields)
            if (k == key) return v;
        return null;
    }
    Json& set(const std::string& key, Json value) { fields.emplace_back(key, std::move(value)); return *this; }
};

class JsonReader {
public:
    explicit JsonReader(const std::string& text) : s(text) {}

    Json parse() {
        Json v = value();
        ws();
        if (i != s.size()) fail("trailing characters");
        return v;
    }

private:
    const std::string& s;
    size_t i = 0;

    [[noreturn]] void fail(const char* what) {
        throw std::runtime_error(std::string("bad JSON: ") + what + " at offset " + std::to_string(i));
    }
    void ws() { while (i < s.size() && (s[i] == ' ' || s[i] == '\t' || s[i] == '\n' || s[i] == '\r')) i++; }
    bool eat(char c) { ws(); if (i < s.size() && s[i] == c) { i++; return true; } return false; }
    void expect(char c) { if (!eat(c)) fail("unexpected character"); }
    bool digits() { size_t start = i; while (i < s.size() && s[i] >= '0' && s[i] <= '9') i++; return i > start; }
    void literal(const char* word) {
        for (const char* p = word; *p; p++)
            if (i >= s.size() || s[i++] != *p) fail("bad literal");
    }

    Json value() {
        ws();
        if (i >= s.size()) fail("unexpected end");
        switch (s[i]) {
            case '{': {
                i++;
                Json o = Json::object();
                if (eat('}')) return o;
                do {
                    ws();
                    if (i >= s.size() || s[i] != '"') fail("expected a key");
                    std::string key = string();
                    expect(':');
                    Json v = value();
                    o.fields.emplace_back(std::move(key), std::move(v));
                } while (eat(','));
                expect('}');
                return o;
            }
            case '[': {
                i++;
                Json a = Json::array();
                if (eat(']')) return a;
                do a.items.push_back(value()); while (eat(','));
                expect(']');
                return a;
            }
            case '"': return Json(string());
            case 't': literal("true"); return Json(true);
            case 'f': literal("false"); return Json(false);
            case 'n': literal("null"); return Json();
            default: return number();
        }
    }

    Json number() {
        size_t start = i;
        if (i < s.size() && s[i] == '-') i++;
        if (i < s.size() && s[i] == '0') i++;
        else if (!digits()) fail("bad number");
        if (i < s.size() && s[i] == '.') { i++; if (!digits()) fail("bad number"); }
        if (i < s.size() && (s[i] == 'e' || s[i] == 'E')) {
            i++;
            if (i < s.size() && (s[i] == '+' || s[i] == '-')) i++;
            if (!digits()) fail("bad number");
        }
        double d = 0;
        std::from_chars(s.data() + start, s.data() + i, d);
        return Json(d);
    }

    unsigned hex4() {
        unsigned v = 0;
        auto [end, ec] = std::from_chars(s.data() + i, s.data() + std::min(i + 4, s.size()), v, 16);
        if (ec != std::errc() || end != s.data() + i + 4) fail("bad \\u escape");
        i += 4;
        return v;
    }

    static void utf8(std::string& out, unsigned cp) {
        if (cp < 0x80) {
            out += char(cp);
        } else if (cp < 0x800) {
            out += char(0xC0 | cp >> 6);
            out += char(0x80 | (cp & 0x3F));
        } else if (cp < 0x10000) {
            out += char(0xE0 | cp >> 12);
            out += char(0x80 | (cp >> 6 & 0x3F));
            out += char(0x80 | (cp & 0x3F));
        } else {
            out += char(0xF0 | cp >> 18);
            out += char(0x80 | (cp >> 12 & 0x3F));
            out += char(0x80 | (cp >> 6 & 0x3F));
            out += char(0x80 | (cp & 0x3F));
        }
    }

    std::string string() {                                // at the opening quote; returns UTF-8
        i++;
        std::string out;
        while (true) {
            if (i >= s.size()) fail("unterminated string");
            char c = s[i++];
            if (c == '"') return out;
            if (static_cast<unsigned char>(c) < 0x20) fail("control character in string");
            if (c != '\\') { out += c; continue; }
            if (i >= s.size()) fail("unterminated string");
            switch (s[i++]) {
                case '"': out += '"'; break;
                case '\\': out += '\\'; break;
                case '/': out += '/'; break;
                case 'b': out += '\b'; break;
                case 'f': out += '\f'; break;
                case 'n': out += '\n'; break;
                case 'r': out += '\r'; break;
                case 't': out += '\t'; break;
                case 'u': {
                    unsigned cp = hex4();
                    // characters beyond U+FFFF arrive as a surrogate pair (Python escapes non-ASCII)
                    if (cp >= 0xD800 && cp < 0xDC00 && s.compare(i, 2, "\\u") == 0) {
                        size_t back = i;
                        i += 2;
                        unsigned lo = hex4();
                        if (lo >= 0xDC00 && lo < 0xE000) cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00);
                        else i = back;                    // a lone surrogate: kept as is, like Python
                    }
                    utf8(out, cp);
                    break;
                }
                default: fail("bad escape");
            }
        }
    }
};

void write_json(const Json& j, std::string& out) {
    switch (j.kind) {
        case Json::Null: out += "null"; break;
        case Json::Bool: out += j.boolean ? "true" : "false"; break;
        case Json::Number: {
            char buf[32];
            char* end;
            if (!std::isfinite(j.number)) { out += "null"; break; }      // JSON has no NaN/Infinity
            // whole numbers as integers: the shortest double form would write 100000 as 1e+05
            if (j.number == std::trunc(j.number) && std::fabs(j.number) < 9007199254740992.0)
                end = std::to_chars(buf, buf + sizeof buf, static_cast<long long>(j.number)).ptr;
            else
                end = std::to_chars(buf, buf + sizeof buf, j.number).ptr;
            out.append(buf, end);
            break;
        }
        case Json::String:
            out += '"';
            for (char c : j.str) {
                if (c == '"' || c == '\\') { out += '\\'; out += c; }
                else if (static_cast<unsigned char>(c) < 0x20) {
                    char buf[8];
                    std::snprintf(buf, sizeof buf, "\\u%04x", c);
                    out += buf;
                } else out += c;                                          // UTF-8 passes through
            }
            out += '"';
            break;
        case Json::Array:
            out += '[';
            for (size_t k = 0; k < j.items.size(); k++) {
                if (k) out += ',';
                write_json(j.items[k], out);
            }
            out += ']';
            break;
        case Json::Object:
            out += '{';
            for (size_t k = 0; k < j.fields.size(); k++) {
                if (k) out += ',';
                write_json(Json(j.fields[k].first), out);
                out += ':';
                write_json(j.fields[k].second, out);
            }
            out += '}';
            break;
    }
}

std::string to_json(const Json& j) {
    std::string out;
    write_json(j, out);
    return out;
}

// One move per unit in static.my_units order: a node in that unit's legal_targets, or null to stay.
// obs["my"][i]["legal_targets"] already lists the nodes unit i may move to this tick (empty while
// mid-edge). Elf bots also get obs["carrying"] + stat["gift_dests"]; Goblin bots get every unit's
// position but NOT gift destinations.
Json choose_moves(const Json& stat, const Json& obs) {
    (void)stat;                                           // your strategy will want it
    Json moves = Json::array();
    for (const Json& u : obs["my"].items) {
        const Json& targets = u["legal_targets"];
        moves.items.push_back(targets.items.empty() ? Json() : targets.items[0]);   // naive: the first open node
    }
    return moves;
}

std::vector<int> sorted_ints(const Json& a) {
    std::set<int> s;
    for (const Json& x : a.items) s.insert(x.as_int());
    return {s.begin(), s.end()};
}

int main() {
    Json stat;                                            // init.static: later messages omit the graph
    std::string line;
    while (std::getline(std::cin, line)) {
        if (line.find_first_not_of(" \t\r") == std::string::npos) continue;
        try {
            Json m = JsonReader(line).parse();
            const std::string& type = m["type"].str;
            const Json& view = m["view"];
            Json reply = Json::object().set("type", type);
            if (type == "init") {
                stat = m["static"];
                reply = Json::object().set("type", "ready").set("name", "cpp-starter");
            // --- the draft pre-game: loadout -> slow_tiles -> goblin_setup -> elf_starts (see SPEC.md) ---
            } else if (type == "loadout") {
                // Elf: {elf_idx: [gid, ...]}; list order = carry order (index 0 is lost first on a catch).
                std::vector<int> gids = sorted_ints(view["gift_ids"]);
                int n = view["n_elves"].as_int();
                Json loadout = Json::object();
                for (int e = 0; e < n; e++) {
                    Json mine = Json::array();
                    for (size_t k = e; k < gids.size(); k += n) mine.items.push_back(gids[k]);
                    loadout.set(std::to_string(e), mine);
                }
                reply.set("loadout", loadout);
            } else if (type == "goblin_setup") {
                // Goblin: a start node per goblin + roadblocks (the graph must stay connected); this places none.
                reply.set("starts", view["default_starts"]).set("roadblocks", Json::array());
            } else if (type == "elf_starts") {
                // Elf: a start node per elf; view has goblin_starts, roadblocks, your carrying lists.
                reply.set("starts", view["default_starts"]);
            } else if (type == "slow_tiles") {
                // Elf, draft step 2 (every map has slow tiles): nodes whose roads become slow; this places none.
                reply.set("tiles", Json::array());
            } else if (type == "obs") {
                // echo the tick: if you ever answer late, that reply is then never taken for the next tick
                reply = Json::object().set("type", "action").set("tick", m["obs"]["tick"])
                                      .set("moves", choose_moves(stat, m["obs"]));
            } else if (type == "game_over") {
                break;
            } else {
                continue;
            }
            std::cout << to_json(reply) << std::endl;     // endl flushes: the engine waits for each reply
        } catch (const std::exception& e) {
            std::cerr << "cpp-starter: " << e.what() << '\n';   // no reply: the engine falls back
        }
    }
}
