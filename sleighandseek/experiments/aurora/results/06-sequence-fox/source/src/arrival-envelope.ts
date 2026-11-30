export class ArrivalEnvelope {
  rows: Float64Array[];
  minimum: Float64Array;
  second: Float64Array;
  owner: Int32Array;
  constructor(rows: Float64Array[], size: number) {
    this.rows = rows;
    this.minimum = new Float64Array(size);
    this.second = new Float64Array(size);
    this.owner = new Int32Array(size);
    for (let node = 0; node < size; node++) this.refresh(node);
  }
  refresh(node: number): void {
    let first = Infinity, second = Infinity, owner = -1;
    for (let i = 0; i < this.rows.length; i++) {
      const value = this.rows[i][node];
      if (value < first) { second = first; first = value; owner = i; }
      else if (value < second) second = value;
    }
    this.minimum[node] = first; this.second[node] = second; this.owner[node] = owner;
  }
  excluding(index: number, output: Float64Array): void {
    for (let node = 0; node < output.length; node++) {
      output[node] = this.owner[node] === index ? this.second[node] : this.minimum[node];
    }
  }
  update(index: number, distance: Float64Array, delay: number): void {
    const row = this.rows[index];
    for (let node = 0; node < row.length; node++) {
      const old = row[node], value = delay + distance[node];
      row[node] = value;
      if (old !== value && (old <= this.second[node] || value < this.second[node])) this.refresh(node);
    }
  }
}
