export function assign(costs: number[][]): number[] {
  const rows = costs.length;
  if (!rows) return [];
  const columns = costs[0].length;
  if (columns < rows || costs.some(row => row.length !== columns || row.some(x => !Number.isFinite(x))))
    throw new Error("assignment needs finite rectangular costs with columns >= rows");
  const u = new Float64Array(rows + 1), v = new Float64Array(columns + 1);
  const owner = new Int32Array(columns + 1), previous = new Int32Array(columns + 1);
  for (let row = 1; row <= rows; row++) {
    owner[0] = row;
    let column = 0;
    const best = new Float64Array(columns + 1).fill(Infinity), used = new Uint8Array(columns + 1);
    do {
      used[column] = 1;
      const current = owner[column];
      let delta = Infinity, next = 0;
      for (let candidate = 1; candidate <= columns; candidate++) {
        if (used[candidate]) continue;
        const reduced = costs[current - 1][candidate - 1] - u[current] - v[candidate];
        if (reduced < best[candidate]) { best[candidate] = reduced; previous[candidate] = column; }
        if (best[candidate] < delta) { delta = best[candidate]; next = candidate; }
      }
      for (let candidate = 0; candidate <= columns; candidate++) {
        if (used[candidate]) { u[owner[candidate]] += delta; v[candidate] -= delta; }
        else best[candidate] -= delta;
      }
      column = next;
    } while (owner[column] !== 0);
    do {
      const next = previous[column];
      owner[column] = owner[next];
      column = next;
    } while (column !== 0);
  }
  const result = Array<number>(rows).fill(-1);
  for (let column = 1; column <= columns; column++) if (owner[column]) result[owner[column] - 1] = column - 1;
  return result;
}
