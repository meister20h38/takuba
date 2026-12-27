import type { GamePackage, InitialPieceDef, SnapNodeDef } from "@takuba/shared";

const COLORS = {
  red: "#d94f3d",
  blue: "#3b82f6",
  yellow: "#eab308",
  green: "#10b981",
  track: "#e7dec8",
} as const;

type ColorKey = "red" | "blue" | "yellow" | "green";

/**
 * Generates a spacious cross-shaped Ludo board where each color's goal lane
 * terminates cleanly in its own dedicated 4-slot finish pocket (no shared center node).
 */
function buildLudoNodes(): {
  nodes: SnapNodeDef[];
  paths: string[][];
  homeNodesByColor: Record<ColorKey, SnapNodeDef[]>;
} {
  const nodes: SnapNodeDef[] = [];

  // Arm coordinate positions: inner edge at 1.9, outer edge at 6.3 (5 steps of 1.1)
  const C = [1.9, 3.0, 4.1, 5.2, 6.3] as const;

  const loopCoords: Array<{
    x: number;
    z: number;
    color?: string;
    kind?: SnapNodeDef["kind"];
  }> = [
    // Red arm (bottom, +Z) left lane heading up toward center
    { x: -C[0], z: C[4], color: COLORS.red, kind: "start" },
    { x: -C[0], z: C[3] },
    { x: -C[0], z: C[2] },
    { x: -C[0], z: C[1] },
    { x: -C[0], z: C[0] },
    // Blue arm (left, -X) bottom lane heading left -> end -> top lane
    { x: -C[1], z: C[0] },
    { x: -C[2], z: C[0] },
    { x: -C[3], z: C[0] },
    { x: -C[4], z: C[0] },
    { x: -C[4], z: 0, color: COLORS.blue, kind: "safe" },
    // Blue start & top lane heading right
    { x: -C[4], z: -C[0], color: COLORS.blue, kind: "start" },
    { x: -C[3], z: -C[0] },
    { x: -C[2], z: -C[0] },
    { x: -C[1], z: -C[0] },
    { x: -C[0], z: -C[0] },
    // Yellow arm (top, -Z) left lane heading up -> end -> right lane
    { x: -C[0], z: -C[1] },
    { x: -C[0], z: -C[2] },
    { x: -C[0], z: -C[3] },
    { x: -C[0], z: -C[4] },
    { x: 0, z: -C[4], color: COLORS.yellow, kind: "safe" },
    // Yellow start & right lane heading down
    { x: C[0], z: -C[4], color: COLORS.yellow, kind: "start" },
    { x: C[0], z: -C[3] },
    { x: C[0], z: -C[2] },
    { x: C[0], z: -C[1] },
    { x: C[0], z: -C[0] },
    // Green arm (right, +X) top lane heading right -> end -> bottom lane
    { x: C[1], z: -C[0] },
    { x: C[2], z: -C[0] },
    { x: C[3], z: -C[0] },
    { x: C[4], z: -C[0] },
    { x: C[4], z: 0, color: COLORS.green, kind: "safe" },
    // Green start & bottom lane heading left
    { x: C[4], z: C[0], color: COLORS.green, kind: "start" },
    { x: C[3], z: C[0] },
    { x: C[2], z: C[0] },
    { x: C[1], z: C[0] },
    { x: C[0], z: C[0] },
    // Red arm (bottom, +Z) right lane heading down -> end
    { x: C[0], z: C[1] },
    { x: C[0], z: C[2] },
    { x: C[0], z: C[3] },
    { x: C[0], z: C[4] },
    { x: 0, z: C[4], color: COLORS.red, kind: "safe" },
  ];

  const loopIds: string[] = [];
  loopCoords.forEach((pt, idx) => {
    const id = `track-${idx}`;
    loopIds.push(id);
    nodes.push({
      id,
      x: pt.x,
      z: pt.z,
      color: pt.color ?? COLORS.track,
      kind: pt.kind ?? "track",
    });
  });

  const paths: string[][] = [[...loopIds, loopIds[0]]];

  // Goal lanes (3 lane steps + dedicated 4-slot color finish pocket per color)
  // Pocket slots sit cleanly inside each color's central quadrant with no straight-through path.
  const goalSpecs: Array<{
    key: ColorKey;
    entryTrackId: string;
    laneCoords: Array<[number, number]>;
    pocketSlots: Array<[number, number]>;
  }> = [
    {
      key: "red",
      entryTrackId: "track-39",
      laneCoords: [
        [0, C[3]],
        [0, C[2]],
        [0, C[1]],
      ],
      pocketSlots: [
        [-0.45, 1.95],
        [0.45, 1.95],
        [-0.45, 1.12],
        [0.45, 1.12],
      ],
    },
    {
      key: "blue",
      entryTrackId: "track-9",
      laneCoords: [
        [-C[3], 0],
        [-C[2], 0],
        [-C[1], 0],
      ],
      pocketSlots: [
        [-1.95, -0.45],
        [-1.95, 0.45],
        [-1.12, -0.45],
        [-1.12, 0.45],
      ],
    },
    {
      key: "yellow",
      entryTrackId: "track-19",
      laneCoords: [
        [0, -C[3]],
        [0, -C[2]],
        [0, -C[1]],
      ],
      pocketSlots: [
        [-0.45, -1.95],
        [0.45, -1.95],
        [-0.45, -1.12],
        [0.45, -1.12],
      ],
    },
    {
      key: "green",
      entryTrackId: "track-29",
      laneCoords: [
        [C[3], 0],
        [C[2], 0],
        [C[1], 0],
      ],
      pocketSlots: [
        [1.95, -0.45],
        [1.95, 0.45],
        [1.12, -0.45],
        [1.12, 0.45],
      ],
    },
  ];

  for (const spec of goalSpecs) {
    const laneIds: string[] = [spec.entryTrackId];
    spec.laneCoords.forEach(([x, z], idx) => {
      const id = `goal-${spec.key}-lane-${idx}`;
      laneIds.push(id);
      nodes.push({
        id,
        x,
        z,
        color: COLORS[spec.key],
        kind: "goal",
      });
    });
    // Goal guide line terminates at the last lane step (never crosses the center)
    paths.push(laneIds);

    const lastLaneId = laneIds[laneIds.length - 1];
    const pocketIds: string[] = [];
    spec.pocketSlots.forEach(([x, z], idx) => {
      const id = `finish-${spec.key}-${idx}`;
      pocketIds.push(id);
      nodes.push({
        id,
        x,
        z,
        color: COLORS[spec.key],
        kind: "goal",
      });
    });

    // Draw short subtle pocket boundary loop so each color's 4-slot finish pocket reads clearly
    paths.push([lastLaneId, pocketIds[0], pocketIds[2], pocketIds[3], pocketIds[1], lastLaneId]);
  }

  // 4x4 Home yard waiting nodes in each outer corner
  const homeCoords: Record<ColorKey, Array<[number, number]>> = {
    red: [
      [-5.5, 5.5],
      [-4.2, 5.5],
      [-5.5, 4.2],
      [-4.2, 4.2],
    ],
    blue: [
      [-5.5, -5.5],
      [-4.2, -5.5],
      [-5.5, -4.2],
      [-4.2, -4.2],
    ],
    yellow: [
      [4.2, -5.5],
      [5.5, -5.5],
      [4.2, -4.2],
      [5.5, -4.2],
    ],
    green: [
      [4.2, 4.2],
      [5.5, 4.2],
      [4.2, 5.5],
      [5.5, 5.5],
    ],
  };

  const homeNodesByColor: Record<ColorKey, SnapNodeDef[]> = {
    red: [],
    blue: [],
    yellow: [],
    green: [],
  };

  (["red", "blue", "yellow", "green"] as const).forEach((colorKey) => {
    homeCoords[colorKey].forEach(([x, z], idx) => {
      const node: SnapNodeDef = {
        id: `home-${colorKey}-${idx}`,
        x,
        z,
        color: COLORS[colorKey],
        kind: "home",
      };
      nodes.push(node);
      homeNodesByColor[colorKey].push(node);
    });
  });

  return { nodes, paths, homeNodesByColor };
}

const { nodes: LUDO_NODES, paths: LUDO_PATHS, homeNodesByColor } = buildLudoNodes();

const LUDO_INITIAL_PIECES: InitialPieceDef[] = (
  ["red", "blue", "yellow", "green"] as const
).flatMap((colorKey) =>
  homeNodesByColor[colorKey].map((node) => ({
    templateId: `ludo-pawn-${colorKey}`,
    position: [node.x, 0.43, node.z] as [number, number, number],
    rotationY: 0,
    ownerSeatId: colorKey,
    zone: "board" as const,
    faceUp: true,
    locked: false,
  })),
);

export const LUDO_PACKAGE: GamePackage = {
  id: "ludo",
  name: "ルドー系",
  tableSize: [28, 20],
  boardTexture: "textures/board-mat.svg",
  dice: { count: 1, sides: 6 },
  seats: [
    { id: "red", name: "赤席", color: COLORS.red, handCenter: [-6.0, 0.02, 8.2], handRotationY: 0 },
    { id: "blue", name: "青席", color: COLORS.blue, handCenter: [-6.0, 0.02, -8.2], handRotationY: Math.PI },
    { id: "yellow", name: "黄席", color: COLORS.yellow, handCenter: [6.0, 0.02, -8.2], handRotationY: Math.PI },
    { id: "green", name: "緑席", color: COLORS.green, handCenter: [6.0, 0.02, 8.2], handRotationY: 0 },
  ],
  snapSystems: [
    {
      id: "ludo-track-nodes",
      type: "node_list",
      nodes: LUDO_NODES,
      snapRadius: 0.52,
      paths: LUDO_PATHS,
    },
  ],
  templates: {
    "ludo-pawn-red": {
      id: "ludo-pawn-red",
      kind: "piece",
      label: "赤コマ",
      mesh: "cone",
      size: [0.54, 0.86, 0.54],
      color: COLORS.red,
      rotateStepDeg: 0,
      snapTargets: ["node"],
      autoLockOnCommit: false,
    },
    "ludo-pawn-blue": {
      id: "ludo-pawn-blue",
      kind: "piece",
      label: "青コマ",
      mesh: "cone",
      size: [0.54, 0.86, 0.54],
      color: COLORS.blue,
      rotateStepDeg: 0,
      snapTargets: ["node"],
      autoLockOnCommit: false,
    },
    "ludo-pawn-yellow": {
      id: "ludo-pawn-yellow",
      kind: "piece",
      label: "黄コマ",
      mesh: "cone",
      size: [0.54, 0.86, 0.54],
      color: COLORS.yellow,
      rotateStepDeg: 0,
      snapTargets: ["node"],
      autoLockOnCommit: false,
    },
    "ludo-pawn-green": {
      id: "ludo-pawn-green",
      kind: "piece",
      label: "緑コマ",
      mesh: "cone",
      size: [0.54, 0.86, 0.54],
      color: COLORS.green,
      rotateStepDeg: 0,
      snapTargets: ["node"],
      autoLockOnCommit: false,
    },
  },
  decks: [],
  initialPieces: LUDO_INITIAL_PIECES,
};
