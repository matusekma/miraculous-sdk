// Structural FFI only. All strategy algorithms live in src/*.abap.
// Uses the generated public class/parameter metadata of the pinned transpiler.
import './build/init.mjs';
const { abap } = globalThis;
abap.Classes.ZCL_TYPES.inf.set(Infinity);

export function encode(type, value) {
  if (value?.constructor?.name === 'ABAPObject') return value;
  if (type.constructor.name === 'ABAPObject') { type.set(value); return type; }
  if (typeof type.getRowType === 'function') {
    for (const row of value) type.append(encode(type.getRowType().clone(), row));
  } else if (type.constructor.name === 'Structure') {
    for (const [key, field] of Object.entries(type.get())) {
      if (Object.hasOwn(value, key)) encode(field, value[key]);
    }
  } else type.set(typeof value === 'boolean' ? value ? 'X' : ' ' : value);
  return type;
}
export function decode(value) {
  if (value === undefined) return undefined;
  if (typeof value.getRowType === 'function') return value.array().map(decode);
  if (value.constructor.name === 'Structure') return Object.fromEntries(Object.entries(value.get()).map(([k,v])=>[k,decode(v)]));
  if (value.constructor.name === 'Float') return value.getRaw();
  if (value.getQualifiedName?.() === 'ABAP_BOOL') return value.get() === 'X';
  return value.get();
}
export async function call(target, method, values = {}) {
  const meta = (typeof target === 'function' ? target : target.constructor).METHODS[method.toUpperCase()];
  if (!meta) throw new Error(`Unknown ABAP method ${method}`);
  const args = {};
  for (const [key, value] of Object.entries(values)) {
    const parm = meta.parameters[key.toUpperCase()];
    if (!parm) throw new Error(`Unknown ABAP parameter ${method}.${key}`);
    args[key] = encode(parm.type(), value);
  }
  return target[method === 'constructor' ? 'constructor_' : method](args);
}
export async function instance(name, values = {}) {
  const target = new abap.Classes[name]();
  if (target.constructor.METHODS.CONSTRUCTOR) await call(target, 'constructor', values);
  else await target.constructor_();
  return target;
}
export async function createGraph(raw, tiles = [], slow = 1, blocks = []) {
  const edges = Object.entries(raw).flatMap(([u, row]) => Object.entries(row).map(([v, weight])=>({u:Number(u),v:Number(v),weight})));
  const graph = await instance('ZCL_GRAPH', {size:Object.keys(raw).length,raw:edges,tiles,slow,blocks:blocks.map(([u,v])=>({u,v}))});
  await call(graph,'prepare'); return graph;
}
export function position(p) {
  return {idx:p.idx,node:p.node ?? -1,in_transit:p.transit !== null && p.transit !== undefined,
    frm:p.transit?.frm ?? -1,to:p.transit?.to ?? -1,progress:p.transit?.progress ?? 0,
    weight:p.transit?.weight ?? 0,destroy_timer:p.destroy_timer ?? 0,dwell:p.dwell ?? 0,legal_targets:p.legal_targets ?? []};
}
export const classes = abap.Classes;
