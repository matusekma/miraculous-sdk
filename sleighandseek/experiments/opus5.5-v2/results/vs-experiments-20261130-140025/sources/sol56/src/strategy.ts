import { GraphRouter, roadKey, type RouteTable } from "./graph.ts";
import type { GiftView, Observation, StaticState, UnitView } from "./types.ts";

export class Strategy {
  private readonly router: GraphRouter;
  private readonly giftDestinations = new Map<number, number>();
  private readonly plannedTargets = new Map<number, number>();
  private readonly currentTargets = new Map<number, number>();
  private blockedRoads = new Set<string>();
  private slowTiles = new Set<number>();
  private environmentKey = "";
  private readonly routeCache = new Map<number, RouteTable>();
  private readonly stat: StaticState;

  constructor(stat: StaticState) {
    this.stat = stat;
    this.router = new GraphRouter(stat.graph, stat.n_nodes);
    for (const [giftId, destination] of Object.entries(stat.gift_dests ?? {})) {
      this.giftDestinations.set(Number(giftId), destination);
    }
  }

  chooseLoadout(giftIds: number[], elfCount: number): Record<string, number[]> {
    const sortedGiftIds = [...giftIds].sort((left, right) => left - right);
    const groups = Array.from({ length: elfCount }, () => [] as number[]);
    if (sortedGiftIds.length === 0) return Object.fromEntries(groups.map((group, index) => [String(index), group]));

    const anchors: number[] = [sortedGiftIds[0]!];
    while (anchors.length < Math.min(elfCount, sortedGiftIds.length)) {
      let selected = -1;
      let selectedDistance = -1;
      for (const giftId of sortedGiftIds) {
        if (anchors.includes(giftId)) continue;
        const destination = this.giftDestinations.get(giftId)!;
        const nearestAnchor = Math.min(...anchors.map((anchor) =>
          this.router.distance(destination, this.giftDestinations.get(anchor)!),
        ));
        if (nearestAnchor > selectedDistance || (nearestAnchor === selectedDistance && giftId < selected)) {
          selected = giftId;
          selectedDistance = nearestAnchor;
        }
      }
      anchors.push(selected);
    }

    const capacities = groups.map((_, index) =>
      Math.floor(sortedGiftIds.length / elfCount) + (index < sortedGiftIds.length % elfCount ? 1 : 0),
    );
    anchors.forEach((giftId, index) => groups[index]!.push(giftId));
    for (const giftId of sortedGiftIds) {
      if (anchors.includes(giftId)) continue;
      const destination = this.giftDestinations.get(giftId)!;
      let selectedGroup = -1;
      let selectedDistance = Number.POSITIVE_INFINITY;
      for (let index = 0; index < groups.length; index += 1) {
        if (groups[index]!.length >= capacities[index]! || anchors[index] === undefined) continue;
        const distance = this.router.distance(destination, this.giftDestinations.get(anchors[index]!)!);
        if (distance < selectedDistance || (distance === selectedDistance && index < selectedGroup)) {
          selectedGroup = index;
          selectedDistance = distance;
        }
      }
      groups[selectedGroup]!.push(giftId);
    }

    for (let index = 0; index < groups.length; index += 1) {
      const anchor = anchors[index];
      if (anchor === undefined) continue;
      const anchorDestination = this.giftDestinations.get(anchor)!;
      groups[index] = groups[index]!
        .filter((giftId) => giftId !== anchor)
        .sort((left, right) => {
          const difference = this.router.distance(this.giftDestinations.get(right)!, anchorDestination)
            - this.router.distance(this.giftDestinations.get(left)!, anchorDestination);
          return difference || left - right;
        });
      groups[index]!.push(anchor);
      this.plannedTargets.set(index, anchor);
    }
    return Object.fromEntries(groups.map((group, index) => [String(index), group]));
  }

  chooseSlowTiles(): number[] {
    return [];
  }

  chooseGoblinSetup(defaultStarts: number[], slowTiles: number[]): { starts: number[]; roadblocks: number[][] } {
    this.configureEnvironment([], slowTiles);
    return { starts: [...defaultStarts], roadblocks: [] };
  }

  chooseElfStarts(view: Record<string, any>): number[] {
    this.configureEnvironment(view.roadblocks ?? [], view.slow_tiles ?? []);
    const forbidden = new Set(this.giftDestinations.values());
    const goblins = new Set<number>(view.goblin_starts ?? []);
    const carrying = view.carrying as Record<string, number[]>;
    const starts: number[] = [];

    for (let elf = 0; elf < Number(view.n_elves); elf += 1) {
      const gifts = carrying[String(elf)] ?? [];
      const preferred = this.plannedTargets.get(elf);
      const orderedGifts = preferred !== undefined && gifts.includes(preferred)
        ? [preferred, ...gifts.filter((giftId) => giftId !== preferred)]
        : [...gifts];
      const choice = this.chooseStartAndTarget(orderedGifts, forbidden, goblins);
      if (choice === null) {
        starts.push(Number(view.default_starts[elf]));
      } else {
        starts.push(choice.start);
        this.currentTargets.set(elf, choice.giftId);
      }
    }
    return starts;
  }

  chooseMoves(observation: Observation): (number | null)[] {
    this.configureEnvironment(
      this.stat.side === "elf" ? observation.roadblocks : [],
      observation.slow_tiles,
    );
    return this.stat.side === "elf"
      ? observation.my.map((unit) => this.chooseElfMove(unit, observation))
      : observation.my.map((unit) => this.chooseGoblinMove(unit, observation));
  }

  private chooseStartAndTarget(
    giftIds: number[],
    forbidden: ReadonlySet<number>,
    goblins: ReadonlySet<number>,
  ): { start: number; giftId: number } | null {
    for (const giftId of giftIds) {
      const target = this.giftDestinations.get(giftId);
      if (target === undefined) continue;
      const candidates = this.router.adjacency[target]!
        .filter((edge) => !forbidden.has(edge.to) && !this.blockedRoads.has(roadKey(target, edge.to)))
        .sort((left, right) => {
          const occupiedDifference = Number(goblins.has(left.to)) - Number(goblins.has(right.to));
          if (occupiedDifference !== 0) return occupiedDifference;
          const leftWeight = this.effectiveWeight(target, left.to, left.weight);
          const rightWeight = this.effectiveWeight(target, right.to, right.weight);
          if (leftWeight !== rightWeight) return leftWeight - rightWeight;
          const leftSafety = this.nearestDistance(left.to, goblins);
          const rightSafety = this.nearestDistance(right.to, goblins);
          return rightSafety - leftSafety || left.to - right.to;
        });
      if (candidates.length > 0) return { start: candidates[0]!.to, giftId };
    }
    return null;
  }

  private chooseElfMove(unit: UnitView, observation: Observation): number | null {
    const legalTargets = unit.legal_targets ?? [];
    if (unit.node === null || legalTargets.length === 0) return null;
    const carrying = observation.carrying?.[String(unit.idx)] ?? [];
    const gifts = new Map(observation.gifts.map((gift) => [gift.gid, gift]));
    let targetGift = this.currentTargets.get(unit.idx);
    if (targetGift === undefined || !carrying.includes(targetGift) || gifts.get(targetGift)?.status !== "carried") {
      targetGift = this.nearestCarriedGift(unit.node, carrying, gifts);
      if (targetGift === undefined) return null;
      this.currentTargets.set(unit.idx, targetGift);
    }
    const destination = this.giftDestinations.get(targetGift) ?? gifts.get(targetGift)?.dest;
    if (destination === undefined) return null;
    const preferredHop = this.routesFor(destination).nextHops[unit.node]!;
    if (legalTargets.includes(preferredHop)) return preferredHop;
    return this.bestLegalStep(unit.node, destination, legalTargets);
  }

  private chooseGoblinMove(unit: UnitView, observation: Observation): number | null {
    const legalTargets = unit.legal_targets ?? [];
    if (unit.node === null || legalTargets.length === 0) return null;
    const visibleElves = observation.elves
      .map((elf) => ({ idx: elf.idx, node: elf.node ?? elf.transit?.to }))
      .filter((elf): elf is { idx: number; node: number } => elf.node !== undefined);
    if (visibleElves.length === 0) return legalTargets.reduce((best, node) => Math.min(best, node));

    visibleElves.sort((left, right) => {
      const distanceDifference = this.router.distance(unit.node!, left.node) - this.router.distance(unit.node!, right.node);
      return distanceDifference || left.idx - right.idx || left.node - right.node;
    });
    const target = visibleElves[0]!.node;
    const preferredHop = this.router.nextHop(unit.node, target);
    if (legalTargets.includes(preferredHop)) return preferredHop;
    return this.bestLegalStep(unit.node, target, legalTargets);
  }

  private nearestCarriedGift(node: number, carrying: number[], gifts: Map<number, GiftView>): number | undefined {
    return carrying
      .filter((giftId) => gifts.get(giftId)?.status === "carried")
      .sort((left, right) => {
        const leftDestination = this.giftDestinations.get(left) ?? gifts.get(left)?.dest;
        const rightDestination = this.giftDestinations.get(right) ?? gifts.get(right)?.dest;
        const distanceDifference = this.router.distance(node, leftDestination!) - this.router.distance(node, rightDestination!);
        return distanceDifference || left - right;
      })[0];
  }

  private bestLegalStep(node: number, target: number, legalTargets: number[]): number {
    const routes = this.routesFor(target);
    return [...legalTargets].sort((left, right) => {
      const leftCost = this.effectiveWeight(node, left, this.router.edgeWeight(node, left)) + routes.distances[left]!;
      const rightCost = this.effectiveWeight(node, right, this.router.edgeWeight(node, right)) + routes.distances[right]!;
      return leftCost - rightCost || left - right;
    })[0]!;
  }

  private routesFor(target: number): RouteTable {
    let routes = this.routeCache.get(target);
    if (routes === undefined) {
      routes = this.router.routesTo(target, this.blockedRoads, this.slowTiles, this.stat.slow_ticks);
      this.routeCache.set(target, routes);
    }
    return routes;
  }

  private configureEnvironment(roadblocks: number[][], slowTiles: number[]): void {
    const blocked = roadblocks.map(([left, right]) => roadKey(left!, right!)).sort();
    const slow = [...slowTiles].sort((left, right) => left - right);
    const key = blocked.join(",") + "|" + slow.join(",");
    if (key === this.environmentKey) return;
    this.environmentKey = key;
    this.blockedRoads = new Set(blocked);
    this.slowTiles = new Set(slow);
    this.routeCache.clear();
  }

  private effectiveWeight(from: number, to: number, weight: number): number {
    return this.slowTiles.has(from) || this.slowTiles.has(to) ? Math.max(weight, this.stat.slow_ticks) : weight;
  }

  private nearestDistance(node: number, targets: ReadonlySet<number>): number {
    let nearest = Number.POSITIVE_INFINITY;
    for (const target of targets) nearest = Math.min(nearest, this.router.distance(node, target));
    return nearest;
  }
}
