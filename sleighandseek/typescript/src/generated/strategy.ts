import type { Observation } from "../protocol.ts";
import { firstLegalTargetOrStay, roundRobinGiftLoadout } from "../primitives.ts";

export const generatedRuleIds = ["elf-default","elf-loadout","elf-no-target","elf-slow-tiles","elf-starts","elf-transit","goblin-default","goblin-no-target","goblin-setup","goblin-transit"] as const;

export function chooseLoadout(giftIds: number[], elfCount: number): Record<string, number[]> {
  return roundRobinGiftLoadout(giftIds, elfCount);
}

export function chooseSlowTiles(): number[] {
  return [];
}

export function chooseGoblinSetup(defaultStarts: number[]): { starts: number[]; roadblocks: number[][] } {
  return { starts: defaultStarts, roadblocks: [] };
}

export function chooseElfStarts(defaultStarts: number[]): number[] {
  return defaultStarts;
}

export function chooseElfMoves(current: Observation): (number | null)[] {
  return current.my.map((unit) => {
    if (unit.transit !== null) return null;
    if (unit.legal_targets.length === 0) return null;
    if (true) return firstLegalTargetOrStay(unit);
    return null;
  });
}

export function chooseGoblinMoves(current: Observation): (number | null)[] {
  return current.my.map((unit) => {
    if (unit.transit !== null) return null;
    if (unit.legal_targets.length === 0) return null;
    if (true) return firstLegalTargetOrStay(unit);
    return null;
  });
}

export function chooseMoves(staticState: Record<string, unknown>, current: Observation): (number | null)[] {
  return staticState.side === "goblin" ? chooseGoblinMoves(current) : chooseElfMoves(current);
}
