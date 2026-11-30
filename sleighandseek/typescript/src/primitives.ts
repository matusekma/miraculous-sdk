import type { Unit } from "./protocol.ts";

export function firstLegalTargetOrStay(unit: Unit): number | null {
  return unit.legal_targets[0] ?? null;
}

export function roundRobinGiftLoadout(giftIds: number[], elfCount: number): Record<string, number[]> {
  const loadout: Record<string, number[]> = {};
  for (let index = 0; index < elfCount; index += 1) loadout[String(index)] = [];
  for (const [index, giftId] of [...giftIds].sort((left, right) => left - right).entries()) {
    loadout[String(index % elfCount)]?.push(giftId);
  }
  return loadout;
}
