export type JsonRecord = Record<string, unknown>;

export interface Transit {
  frm: number;
  to: number;
  progress: number;
  weight: number;
}

export interface Unit {
  idx: number;
  node: number | null;
  transit: Transit | null;
  legal_targets: number[];
}

export interface Observation {
  tick: number;
  my: Unit[];
}

export function asRecord(value: unknown): JsonRecord {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("expected JSON object");
  }
  return value as JsonRecord;
}

export function numberArray(value: unknown): number[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "number" || !Number.isInteger(item))) {
    throw new Error("expected integer array");
  }
  return value;
}

function transit(value: unknown): Transit | null {
  if (value === null) return null;
  const input = asRecord(value);
  if (![input.frm, input.to, input.progress, input.weight].every((field) => typeof field === "number" && Number.isInteger(field))) {
    throw new Error("invalid transit");
  }
  return { frm: input.frm as number, to: input.to as number, progress: input.progress as number, weight: input.weight as number };
}

export function observation(value: unknown): Observation {
  const input = asRecord(value);
  if (typeof input.tick !== "number" || !Number.isInteger(input.tick) || !Array.isArray(input.my)) {
    throw new Error("invalid observation");
  }
  return {
    tick: input.tick,
    my: input.my.map((raw, index) => {
      const unit = asRecord(raw);
      return {
        idx: typeof unit.idx === "number" ? unit.idx : index,
        node: typeof unit.node === "number" ? unit.node : null,
        transit: transit(unit.transit),
        legal_targets: numberArray(unit.legal_targets),
      };
    }),
  };
}
