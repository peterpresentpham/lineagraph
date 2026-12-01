import { NODE_HEIGHT, NODE_WIDTH, type Pos } from "./shared";
import type { FamilyTreeData } from "./types";

export type FamilyLineStyle = "spouse" | "parents" | "biological" | "adoptive" | "step";

export type FamilyLine = {
  id: string;
  /** Corners in drawing order; every segment is vertical or horizontal. */
  points: Pos[];
  /** "parents": they have a child together, but nothing says they were married. */
  style: FamilyLineStyle;
  disputed: boolean;
} & (
  | { kind: "couple"; partners: [string, string] }
  /** Two parents when the line starts at a joint, otherwise one. */
  | { kind: "child"; parents: string[]; child: string }
);

export type FamilyLayout = {
  /** Top-left corner of each box, always NODE_WIDTH x NODE_HEIGHT. */
  positions: Map<string, Pos>;
  lines: FamilyLine[];
  /** Where a couple's line meets the lines to its children: one per couple on a single row. */
  joints: Pos[];
};

// Every box and slot starts on this grid. The vertical parts of lines then get an x by what they
// are (see `step`), so that two unrelated ones in the same gap between rows never coincide.
const GRID = 20;
// From the start of one box, or slot, to the start of the next: its width plus a margin.
const BOX_STEP = 240;
const SLOT_STEP = 60;
const EDGE_MARGIN = 12;
const LANE = 12;
/** How far a joint stays from unrelated vertical parts, when there is room. */
const CLEARANCE = 12;
const MIN_ROW_GAP = 90;
const SWEEPS = 4;

/** A line between rows. It passes through one slot in each row between its two ends. */
type Wire = {
  id: string;
  /** The box, or the couple's joint, it leaves from, on row `top`. */
  from: { box: string } | { joint: string };
  /** The box it arrives at, on row `bottom`. */
  to: string;
  top: number;
  bottom: number;
  /** Wires with the same source may share their first port and lane. */
  source: string;
  line: FamilyLineInfo;
};

/** A line between two boxes of one row, through the gap below it. */
type Bridge = { id: string; ends: [string, string]; row: number; line: FamilyLineInfo };

type FamilyLineInfo =
  | Omit<Extract<FamilyLine, { kind: "couple" }>, "id" | "points">
  | Omit<Extract<FamilyLine, { kind: "child" }>, "id" | "points">;

type Joint = { id: string; bridgeId: string; row: number; parents: [string, string] };

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const pairKey = (a: string, b: string) => [a, b].sort(compare).join(" ");
const push = <K, V>(map: Map<K, V[]>, key: K, value: V) =>
  map.set(key, [...(map.get(key) ?? []), value]);
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const slotKey = (wire: Wire, row: number) => `${wire.id}@${row}`;

/** What has to be drawn, before anything has a position. */
function findConnections(tree: FamilyTreeData, rowOf: Map<string, number>) {
  // Several rows can say the same thing; together they are in dispute only if all of them are.
  const spouses = new Map<string, { ends: [string, string]; disputed: boolean }>();
  const parentLinks = new Map<
    string,
    {
      parent: string;
      child: string;
      style: "biological" | "adoptive" | "step";
      disputed: boolean;
    }
  >();
  for (const e of tree.edges) {
    if (e.type === "spouse_of") {
      const key = pairKey(e.source, e.target);
      const disputed = e.disputed && (spouses.get(key)?.disputed ?? true);
      spouses.set(key, { ends: [e.source, e.target], disputed });
    } else if (e.type === "parent_of") {
      const style = e.variant === "step" || e.variant === "adoptive" ? e.variant : "biological";
      const key = `${e.source} ${e.target} ${style}`;
      const disputed = e.disputed && (parentLinks.get(key)?.disputed ?? true);
      parentLinks.set(key, { parent: e.source, child: e.target, style, disputed });
    }
  }

  const bridges = new Map<string, Bridge>();
  const wires: Wire[] = [];
  const joints: Joint[] = [];
  const partners = new Map<string, string[]>();
  const addBridge = (
    id: string,
    ends: [string, string],
    line: FamilyLineInfo,
    areCouple: boolean,
  ) => {
    bridges.set(id, { id, ends, row: rowOf.get(ends[0])!, line });
    if (!areCouple) return;
    push(partners, ends[0], ends[1]);
    push(partners, ends[1], ends[0]);
  };

  for (const [key, { ends, disputed }] of spouses) {
    const line: FamilyLineInfo = { kind: "couple", partners: ends, style: "spouse", disputed };
    const [top, bottom] = ends.map((id) => rowOf.get(id)!) as [number, number];
    if (top === bottom) addBridge(`couple ${key}`, ends, line, true);
    else {
      const [from, to] = top < bottom ? ends : [ends[1], ends[0]];
      wires.push({
        id: `couple ${key}`,
        from: { box: from },
        to,
        top: Math.min(top, bottom),
        bottom: Math.max(top, bottom),
        source: `couple ${key}`,
        line,
      });
    }
  }

  for (const { parentIds, variant, childIds } of tree.couples) {
    const row = rowOf.get(parentIds[0])!;
    if (row !== rowOf.get(parentIds[1])) continue;
    const key = pairKey(...parentIds);
    const bridgeId = `couple ${key}`;
    if (!bridges.has(bridgeId)) {
      addBridge(
        bridgeId,
        parentIds,
        { kind: "couple", partners: parentIds, style: "parents", disputed: false },
        true,
      );
    }
    const joint = { id: `joint ${key} ${variant}`, bridgeId, row, parents: parentIds };
    joints.push(joint);
    for (const child of childIds) {
      // The line from the joint stands for both of these.
      for (const parent of parentIds) parentLinks.delete(`${parent} ${child} ${variant}`);
      wires.push({
        id: `child ${key} ${child} ${variant}`,
        from: { joint: joint.id },
        to: child,
        top: row,
        bottom: rowOf.get(child)!,
        source: joint.id,
        line: { kind: "child", parents: parentIds, child, style: variant, disputed: false },
      });
    }
  }

  for (const [key, { parent, child, style, disputed }] of parentLinks) {
    const id = `child ${key}`;
    const line: FamilyLineInfo = { kind: "child", parents: [parent], child, style, disputed };
    const parentRow = rowOf.get(parent)!;
    const childRow = rowOf.get(child)!;
    if (parentRow === childRow) {
      addBridge(id, [parent, child], line, false);
      continue;
    }
    const isDown = parentRow < childRow;
    wires.push({
      id,
      from: { box: isDown ? parent : child },
      to: isDown ? child : parent,
      top: Math.min(parentRow, childRow),
      bottom: Math.max(parentRow, childRow),
      // Only children on the very next row can hang from one shared lane.
      source: childRow === parentRow + 1 ? `children ${parent} ${style} ${disputed}` : id,
      line,
    });
  }
  return { bridges: [...bridges.values()], wires, joints, partners };
}

type Connections = ReturnType<typeof findConnections>;

/** Splits a row into couples (or chains of them), the one with the most partners in the middle. */
function findClusters(row: string[], partners: Map<string, string[]>): string[][] {
  const partnersOf = (id: string) => partners.get(id) ?? [];
  const seen = new Set<string>();
  return row.flatMap((first) => {
    if (seen.has(first)) return [];
    const members = [first];
    seen.add(first);
    for (const id of members) {
      for (const other of partnersOf(id)) {
        if (seen.has(other)) continue;
        seen.add(other);
        members.push(other);
      }
    }
    const hub = members.reduce((best, id) => {
      const difference = partnersOf(id).length - partnersOf(best).length;
      return difference > 0 || (difference === 0 && id < best) ? id : best;
    });
    const order = [hub];
    for (const id of order) {
      for (const other of partnersOf(id)) if (!order.includes(other)) order.push(other);
    }
    const right = order.filter((_, i) => i % 2 === 1);
    const left = order.filter((_, i) => i > 0 && i % 2 === 0);
    return [[...left.reverse(), hub, ...right]];
  });
}

/**
 * Where to put blocks, in this order and without overlaps, to be as close as possible to where
 * they want to be (least squares; blocks that push against each other move as one).
 */
function packBlocks(wanted: number[], widths: number[]): number[] {
  let offset = 0;
  const offsets = widths.map((width) => (offset += width) - width);
  const pools: { sum: number; count: number }[] = [];
  wanted.forEach((x, i) => {
    let pool = { sum: x - offsets[i]!, count: 1 };
    for (
      let last = pools.at(-1);
      last && last.sum / last.count >= pool.sum / pool.count;
      last = pools.at(-1)
    ) {
      pool = { sum: pool.sum + last.sum, count: pool.count + last.count };
      pools.pop();
    }
    pools.push(pool);
  });
  // Widths are multiples of GRID, so rounding cannot make two blocks overlap.
  const starts = pools.flatMap(({ sum, count }) =>
    Array<number>(count).fill(Math.round(sum / count / GRID) * GRID),
  );
  return starts.map((start, i) => start + offsets[i]!);
}

/** The left edge of every box and slot. */
function placeHorizontally(
  rows: string[][],
  rootId: string,
  { wires, joints, partners }: Connections,
) {
  const slots = rows.map((_, row) =>
    wires.filter((w) => w.top < row && row < w.bottom).map((w) => slotKey(w, row)),
  );
  const isSlot = new Set(slots.flat());
  const stepOf = (key: string) => (isSlot.has(key) ? SLOT_STEP : BOX_STEP);
  const middleOf = (key: string) => (isSlot.has(key) ? GRID / 2 : NODE_WIDTH / 2);

  const above = new Map<string, string[]>();
  const below = new Map<string, string[]>();
  const parentsAt = new Map(joints.map((j) => [j.id, j.parents]));
  for (const w of wires) {
    let upper = "box" in w.from ? [w.from.box] : parentsAt.get(w.from.joint)!;
    for (let row = w.top + 1; row <= w.bottom; row++) {
      const lower = row === w.bottom ? w.to : slotKey(w, row);
      for (const key of upper) {
        push(below, key, lower);
        push(above, lower, key);
      }
      upper = [lower];
    }
  }

  const x = new Map<string, number>();
  const placeRow = (blocks: string[][], wanted: number[]) => {
    const widths = blocks.map((keys) => keys.reduce((sum, key) => sum + stepOf(key), 0));
    const starts = packBlocks(wanted, widths);
    blocks.forEach((keys, i) => {
      let start = starts[i]!;
      for (const key of keys) {
        x.set(key, start);
        start += stepOf(key);
      }
    });
  };
  const blocksByRow = rows.map((row, i) => [
    ...findClusters(row, partners),
    ...slots[i]!.map((key) => [key]),
  ]);
  for (const blocks of blocksByRow) {
    placeRow(
      blocks,
      blocks.map(() => 0),
    );
  }

  const sweep = (row: number, neighbours: Map<string, string[]>) => {
    const blocks = blocksByRow[row]!.map((keys) => {
      const start = x.get(keys[0]!)!;
      const wanted = keys.flatMap((key) =>
        (neighbours.get(key) ?? []).map(
          (other) => x.get(other)! + middleOf(other) - (x.get(key)! - start) - middleOf(key),
        ),
      );
      const width = keys.reduce((sum, key) => sum + stepOf(key), 0);
      const target = wanted.length > 0 ? mean(wanted) : start;
      return { keys, target, middle: target + width / 2, firstId: [...keys].sort(compare)[0]! };
    });
    blocks.sort((a, b) => a.middle - b.middle || compare(a.firstId, b.firstId));
    blocksByRow[row] = blocks.map((b) => b.keys);
    placeRow(
      blocksByRow[row],
      blocks.map((b) => b.target),
    );
  };
  for (let i = 0; i < SWEEPS; i++) {
    for (let row = 1; row < rows.length; row++) sweep(row, above);
    for (let row = rows.length - 2; row >= 0; row--) sweep(row, below);
  }

  const rootX = x.get(rootId)!;
  return new Map([...x].map(([key, value]) => [key, value - rootX]));
}

/** Puts intervals that come too close to each other on different lanes. */
function assignLanes(intervals: Map<string, [number, number]>): {
  laneOf: Map<string, number>;
  count: number;
} {
  const lanes: [number, number][][] = [];
  const laneOf = new Map<string, number>();
  const sorted = [...intervals].sort(
    ([a, [a1, a2]], [b, [b1, b2]]) => a1 - b1 || a2 - b2 || compare(a, b),
  );
  for (const [key, [start, end]] of sorted) {
    // Two lines that nearly touch on one lane would look like a single line.
    let lane = lanes.findIndex((taken) =>
      taken.every(([from, to]) => end + GRID < from || to + GRID < start),
    );
    if (lane < 0) lane = lanes.push([]) - 1;
    lanes[lane]!.push([start, end]);
    laneOf.set(key, lane);
  }
  return { laneOf, count: lanes.length };
}

/** Removes repeated points, and points in the middle of a straight segment. */
function simplify(points: Pos[]): Pos[] {
  const result: Pos[] = [];
  for (const p of points) {
    const last = result.at(-1);
    if (last && last.x === p.x && last.y === p.y) continue;
    const previous = result.at(-2);
    const isStraight =
      last &&
      previous &&
      ((previous.x === last.x && last.x === p.x) || (previous.y === last.y && last.y === p.y));
    if (isStraight) result.pop();
    result.push(p);
  }
  return result;
}

/**
 * Lays out a family tree: one row per generation, partners side by side, and lines that only run
 * through the gaps between rows or through slots kept free for them. No line passes behind a box,
 * where it would look like a link to that person, and unrelated lines never share a segment.
 */
export function familyLayout(tree: FamilyTreeData): FamilyLayout {
  // Rows are numbered without gaps, whatever the generations are.
  const generations = [...new Set(tree.people.map((p) => p.generation))].sort((a, b) => a - b);
  const rowOf = new Map(tree.people.map((p) => [p.id, generations.indexOf(p.generation)]));
  const rows = generations.map((generation) =>
    tree.people.filter((p) => p.generation === generation).map((p) => p.id),
  );
  const connections = findConnections(tree, rowOf);
  const { bridges, wires, joints } = connections;
  const left = placeHorizontally(rows, tree.rootId, connections);
  const centre = (id: string) => left.get(id)! + NODE_WIDTH / 2;
  const jointById = new Map(joints.map((j) => [j.id, j]));
  const fromCentre = (w: Wire) =>
    "box" in w.from
      ? centre(w.from.box)
      : mean(jointById.get(w.from.joint)!.parents.map((id) => centre(id)));

  // --- Ports: where lines meet the edges of boxes. Each port has a key and the x it leads to. ---
  type Port = { key: string; towards: number };
  const bottomPorts = new Map<string, Map<string, Port>>();
  const topPorts = new Map<string, Port[]>();
  const addBottom = (id: string, key: string, towards: number) => {
    const ports = bottomPorts.get(id) ?? new Map<string, Port>();
    if (!ports.has(key)) ports.set(key, { key, towards });
    bottomPorts.set(id, ports);
  };
  for (const b of bridges) {
    addBottom(b.ends[0], b.id, centre(b.ends[1]));
    addBottom(b.ends[1], b.id, centre(b.ends[0]));
  }
  for (const w of wires) {
    if ("box" in w.from) addBottom(w.from.box, w.source, centre(w.to));
    push(topPorts, w.to, { key: w.id, towards: fromCentre(w) });
  }

  const candidates = (id: string, offset: number, step: number) => {
    const start = left.get(id)!;
    const result: number[] = [];
    for (let x = start + offset; x <= start + NODE_WIDTH - EDGE_MARGIN; x += step) {
      if (x >= start + EDGE_MARGIN) result.push(x);
    }
    return result;
  };
  const mostPorts = Math.max(
    0,
    ...[...bottomPorts.values()].map((ports) => ports.size),
    ...[...topPorts.values()].map((ports) => ports.length),
  );
  // The x of a vertical part, modulo `step`: all five are different, hence never the same x. Even
  // and odd rows have their own, because slots of two neighbouring rows meet in the gap between
  // them. A box has 9 ports per edge, or 17 with the smaller step; any further lines share the
  // last one.
  const step = mostPorts <= 9 ? GRID : GRID / 2;
  const [bottomOffset, jointOffset, topOffset, evenSlot, oddSlot] = [0, 1, 2, 3, 4].map(
    (i) => (i * step) / 5,
  ) as [number, number, number, number, number];

  const spread = (id: string, ports: Port[], offset: number): [string, number][] => {
    const free = candidates(id, offset, step);
    const first = Math.max(0, Math.floor((free.length - ports.length) / 2));
    return [...ports]
      .sort((a, b) => a.towards - b.towards || compare(a.key, b.key))
      .map(({ key }, i) => [key, free[Math.min(first + i, free.length - 1)]!]);
  };
  const bottomX = new Map(
    [...bottomPorts].map(([id, ports]) => [
      id,
      new Map(spread(id, [...ports.values()], bottomOffset)),
    ]),
  );
  const topX = new Map([...topPorts].flatMap(([id, ports]) => spread(id, ports, topOffset)));

  // --- Joints: on the couple's line, as close to its middle as possible, but not right next to an
  // unrelated vertical part, which would look joined to it. ---
  const isCrowded = (x: number, jointId: string, bridgeId: string, row: number) => {
    const isNear = (other: number) => Math.abs(other - x) < CLEARANCE;
    const nearBottomPort = rows[row]!.some((id) =>
      [...(bottomX.get(id) ?? [])].some(([key, portX]) => key !== bridgeId && isNear(portX)),
    );
    const nearTopPort = wires.some(
      (w) => w.bottom === row + 1 && w.source !== jointId && isNear(topX.get(w.id)!),
    );
    return nearBottomPort || nearTopPort;
  };
  const jointX = new Map<string, number>();
  const usedJoints = new Map<number, Set<number>>();
  for (const { id, bridgeId, row, parents } of joints) {
    const [from, to] = parents
      .map((parent) => bottomX.get(parent)!.get(bridgeId)!)
      .sort((a, b) => a - b) as [number, number];
    const used = usedJoints.get(row) ?? new Set<number>();
    usedJoints.set(row, used);
    const middle = (from + to) / 2;
    const options: number[] = [];
    for (let x = from + jointOffset; x < to; x += step) options.push(x);
    options.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle) || a - b);
    const free = options.filter((option) => !used.has(option));
    const x =
      free.find((option) => !isCrowded(option, id, bridgeId, row)) ?? free[0] ?? options[0]!;
    used.add(x);
    jointX.set(id, x);
  }

  /** The x of each vertical part of a wire, from its top row to its bottom row. */
  const columnsOf = (w: Wire): number[] => {
    const start =
      "box" in w.from ? bottomX.get(w.from.box)!.get(w.source)! : jointX.get(w.from.joint)!;
    const columns = [start];
    for (let row = w.top + 1; row < w.bottom; row++) {
      columns.push(left.get(slotKey(w, row))! + (row % 2 === 0 ? evenSlot : oddSlot));
    }
    // Straight down when the box is right below. That x already belongs to this line's source, so
    // it is still not shared with an unrelated line.
    const last = columns.at(-1)!;
    const boxStart = left.get(w.to)!;
    const isAbove = last >= boxStart + EDGE_MARGIN && last <= boxStart + NODE_WIDTH - EDGE_MARGIN;
    return [...columns, isAbove ? last : topX.get(w.id)!];
  };
  const columns = new Map(wires.map((w) => [w.id, columnsOf(w)]));

  // --- Lanes: the horizontal parts, in the gap below each row. Couples go above children. ---
  const laneKey = (w: Wire, row: number) =>
    row === w.top && w.bottom === w.top + 1 ? w.source : w.id;
  const gaps = rows.map((_, row) => {
    const upper = new Map<string, [number, number]>();
    for (const b of bridges) {
      if (b.row !== row) continue;
      const ends = b.ends.map((id) => bottomX.get(id)!.get(b.id)!);
      upper.set(b.id, [Math.min(...ends), Math.max(...ends)]);
    }
    const lower = new Map<string, [number, number]>();
    for (const w of wires) {
      if (row < w.top || row >= w.bottom) continue;
      const [from, to] = columns.get(w.id)!.slice(row - w.top, row - w.top + 2) as [number, number];
      if (from === to) continue;
      const key = laneKey(w, row);
      const known = lower.get(key) ?? [from, to];
      lower.set(key, [Math.min(from, to, ...known), Math.max(from, to, ...known)]);
    }
    const couples = assignLanes(upper);
    const children = assignLanes(lower);
    const height = Math.max(MIN_ROW_GAP, 48 + LANE * (couples.count + children.count));
    return { couples, children, height };
  });

  const rowTop: number[] = [];
  let y = 0;
  for (const { height } of gaps) {
    rowTop.push(y);
    y += NODE_HEIGHT + height;
  }
  const rowBottom = (row: number) => rowTop[row]! + NODE_HEIGHT;
  const coupleLaneY = (row: number, key: string) =>
    rowBottom(row) + 20 + LANE * gaps[row]!.couples.laneOf.get(key)!;
  const childLaneY = (row: number, key: string) => {
    const { children, height } = gaps[row]!;
    // Wires that go straight down have no lane; any y in the gap will do for them.
    return rowBottom(row) + height - 24 - LANE * (children.laneOf.get(key) ?? 0);
  };

  const bridgeLines = bridges.map((b): FamilyLine => {
    const [from, to] = b.ends.map((id) => bottomX.get(id)!.get(b.id)!) as [number, number];
    const bottom = rowBottom(b.row);
    const lane = coupleLaneY(b.row, b.id);
    const points = [
      { x: from, y: bottom },
      { x: from, y: lane },
      { x: to, y: lane },
      { x: to, y: bottom },
    ];
    return { ...b.line, id: b.id, points };
  });
  const wireLines = wires.map((w): FamilyLine => {
    const xs = columns.get(w.id)!;
    const startY =
      "box" in w.from
        ? rowBottom(w.top)
        : coupleLaneY(w.top, jointById.get(w.from.joint)!.bridgeId);
    const points = [{ x: xs[0]!, y: startY }];
    for (let row = w.top; row < w.bottom; row++) {
      const lane = childLaneY(row, laneKey(w, row));
      points.push({ x: xs[row - w.top]!, y: lane }, { x: xs[row - w.top + 1]!, y: lane });
    }
    points.push({ x: xs.at(-1)!, y: rowTop[w.bottom]! });
    return { ...w.line, id: w.id, points: simplify(points) };
  });

  return {
    positions: new Map(
      tree.people.map((p) => [p.id, { x: left.get(p.id)!, y: rowTop[rowOf.get(p.id)!]! }]),
    ),
    lines: [...bridgeLines, ...wireLines],
    joints: joints.map((j) => ({ x: jointX.get(j.id)!, y: coupleLaneY(j.row, j.bridgeId) })),
  };
}
