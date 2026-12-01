import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Graph } from "../src/graph.ts";
import { Strategy } from "../src/strategy.ts";
import { ElfController } from "../src/elf.ts";
import { featureConfig } from "../src/generated/feature-config.ts";
import { grammar } from "../src/policy.ts";
import type { StrategyConfig } from "../src/policy.ts";
import { compileFeature } from "../tools/compiler.ts";

function graph(): Graph {
  const result = new Graph({0:{1:1,3:3},1:{0:1,2:2},2:{1:2,3:1},3:{0:3,2:1}});
  result.prepare(); return result;
}
test("all-goal search equals separate complete A* for every nonnegative cost pair", () => {
  const g = graph();
  for (let seed = 0; seed < 10; seed++) for (let source = 0; source < g.n; source++) {
    const penalty = (node: number, edge: {to:number}) => (node * 7 + edge.to + seed) % 5;
    const legal = new Set(g.adj[source].map(e => e.to));
    const tree = g.search(source, penalty, legal, g.n);
    for (let goal = 0; goal < g.n; goal++) assert.equal(tree.distance[goal], g.astar(source, goal, {penalty, legal}).cost);
  }
});
test("all-goal search marks unsettled goals unreachable instead of claiming optimality", () => {
  const g = graph(), tree = g.search(0, () => 0, new Set([1]), 1);
  assert.deepEqual(tree.order, [0]);
  assert.equal(tree.distance[1], Infinity);
  assert.equal(tree.distance[3], Infinity);
  const complete = g.search(0, () => 0, new Set([1]), g.n);
  assert.equal(complete.first[3], 1);
  assert.deepEqual(g.search(0, () => 0, new Set(), g.n).order, [0]);
});
test("all-goal search rejects negative and nonfinite penalty functions", () => {
  const g = graph();
  for (const value of [-1, Infinity, NaN]) assert.throws(() => g.search(0, () => value, new Set([1]), 4));
});
test("cargo isolation sacrifices the hard outlier ahead of a delivery cluster", () => {
  const raw = {0:{1:1},1:{0:1,2:1},2:{1:1,3:20},3:{2:20}};
  const strategy = new Strategy({side:"elf", graph:raw, gift_dests:{0:0,1:1,2:3}, n_nodes:4,
    t_max:200, my_units:[0], goblin_max_dwell:3, destroy_ticks:3, n_roadblocks:0});
  const cargo = strategy.loadout({gift_ids:[0,1,2], n_elves:1});
  assert.equal(cargo[0][0], 2);
  assert.deepEqual([...cargo[0]].sort(), [0,1,2]);
  assert.deepEqual(strategy.loadout({gift_ids:[], n_elves:2}), {0:[],1:[]});
});
test("compiled loss alters live road crossing economics without treating catches as forbidden", () => {
  const g = graph(), config: StrategyConfig = structuredClone(featureConfig);
  const edge = g.adj[0][0];
  const goblin = {idx:0,node:null,transit:{frm:1,to:0,progress:1,weight:4},destroy_timer:0,dwell:0};
  const controller = new ElfController(g,g,{0:2},200,config.elf);
  assert.equal(controller.crossing(0,edge,[goblin]),30);
  const costly = new ElfController(g,g,{0:2},200,{...config.elf,movement:{...config.elf.movement,loss:150}});
  assert.equal(costly.crossing(0,edge,[goblin]),150);
});
test("feature-selected search policies dispatch distinct search algorithms", () => {
  const g = graph(), config: StrategyConfig = structuredClone(featureConfig);
  config.elf.mode_selector.find(rule => rule.mode === "cruise")!.algorithm = "all-goal";
  let searches = 0, astars = 0;
  const search = g.search.bind(g), astar = g.astar.bind(g);
  g.search = (...args) => { searches++; return search(...args); };
  g.astar = (...args) => { astars++; return astar(...args); };
  const obs = {tick:1,score:0,my:[{idx:0,node:0,transit:null,legal_targets:[1,3]}],
    elves:[{idx:0,node:0,transit:null}],goblins:[],gifts:[],carrying:{0:[0,1]},roadblocks:[]};
  new ElfController(g,g,{0:1,1:2},200,config.elf).moves(obs);
  assert.equal(searches,1); assert.equal(astars,0);
  config.elf.mode_selector.find(rule => rule.mode === "cruise")!.algorithm = "adaptive-landmark";
  new ElfController(g,g,{0:1,1:2},200,config.elf).moves(obs);
  assert.equal(searches,1); assert.equal(astars,2);
});
for (const side of ["elf","goblin"] as const) test(side + " compiler validates every numeric boundary and required parameter", () => {
  const source = readFileSync(new URL("../features/" + side + ".feature", import.meta.url), "utf8");
  for (const [phase, rule] of Object.entries(grammar[side])) {
    if (!("parameters" in rule)) continue;
    for (const [key, limits] of Object.entries(rule.parameters)) {
    const [min,max,integer] = limits as readonly [number,number,boolean];
    const phaseStart = source.indexOf("When phase is " + phase + "\n");
    const next = source.indexOf("Scenario:",phaseStart);
    const end = next < 0 ? source.length : next;
    const prefix = source.slice(0,phaseStart), suffix = source.slice(end), block = source.slice(phaseStart,end);
    const line = new RegExp("And " + key + " = [0-9.]+");
    for (const value of [min,max]) assert.doesNotThrow(() => compileFeature(prefix + block.replace(line,"And " + key + " = " + value) + suffix,side));
    assert.throws(() => compileFeature(prefix + block.replace(line,"And " + key + " = " + (max + 1)) + suffix,side));
    assert.throws(() => compileFeature(prefix + block.replace(line,"") + suffix,side));
    if (integer) assert.throws(() => compileFeature(prefix + block.replace(line,"And " + key + " = " + (min + 0.5)) + suffix,side));
    }
  }
});
test("strict compiler rejects unimplemented selector algorithms", () => {
  const source = readFileSync(new URL("../features/elf.feature",import.meta.url),"utf8");
  for (const algorithm of ["temporal-beam","constructor","all-goal;process.exit"])
    assert.throws(() => compileFeature(source.replace("And algorithm = catch-budget","And algorithm = " + algorithm),"elf"));
  const compiled = compileFeature(source.replace("And algorithm = catch-budget","And algorithm = adaptive-landmark"),"elf");
  assert.equal((compiled.mode_selector as { mode: string; algorithm: string }[]).find(rule => rule.mode === "sprint")!.algorithm,"adaptive-landmark");
});
