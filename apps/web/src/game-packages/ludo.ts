import type { GamePackage, InitialPieceDef, SnapNodeDef } from "@takuba/shared";

const STEP = 1.15;

const COLORS = {
  red: "#d94f3d",
  blue: "#3b82f6",
  yellow: "#eab308",
  green: "#10b981",
  track: "#e7dec8",
} as const;

function buildLudoNodes(): {
  nodes: SnapNodeDef[];
  paths: string[][];
  homeNodesByColor: Record<"red" | "blue" | "yellow" | "green", SnapNodeDef[]>;
} {
  const nodes: SnapNodeDef[] = [];

  // 40-node clockwise outer cross loop (grid coords in [-5..5])
  const loopCoords: Array<{
    gx: number;
    gz: number;
    color?: string;
    kind?: SnapNodeDef["kind"];
  }> = [
    // Red start & bottom-left going up
    { gx: -1, gz: 5, color: COLORS.red, kind: "start" },
    { gx: -1, gz: 4 },
    { gx: -1, gz: 3 },
    { gx: -1, gz: 2 },
    { gx: -1, gz: 1 },
    // Left arm bottom going left -> top -> right
    { gx: -2, gz: 1 },
    { gx: -3, gz: 1 },
    { gx: -4, gz: 1 },
    { gx: -5, gz: 1 },
    { gx: -5, gz: 0, color: COLORS.blue, kind: "safe" },
    // Blue start & left arm top going right
    { gx: -5, gz: -1, color: COLORS.blue, kind: "start" },
    { gx: -4, gz: -1 },
    { gx: -3, gz: -1 },
    { gx: -2, gz: -1 },
    { gx: -1, gz: -1 },
    // Top arm left going up -> right -> down
    { gx: -1, gz: -2 },
    { gx: -1, gz: -3 },
    { gx: -1, gz: -4 },
    { gx: -1, gz: -5 },
    { gx: 0, gz: -5, color: COLORS.yellow, kind: "safe" },
    // Yellow start & top arm right going down
    { gx: 1, gz: -5, color: COLORS.yellow, kind: "start" },
    { gx: 1, gz: -4 },
    { gx: 1, gz: -3 },
    { gx: 1, gz: -2 },
    { gx: 1, gz: -1 },
    // Right arm top going right -> down -> left
    { gx: 2, gz: -1 },
    { gx: 3, gz: -1 },
    { gx: 4, gz: -1 },
    { gx: 5, gz: -1 },
    { gx: 5, gz: 0, color: COLORS.green, kind: "safe" },
    // Green start & right arm bottom going left
    { gx: 5, gz: 1, color: COLORS.green, kind: "start" },
    { gx: 4, gz: 1 },
    { gx: 3, gz: 1 },
    { gx: 2, gz: 1 },
    { gx: 1, gz: 1 },
    // Bottom arm right going down -> left
    { gx: 1, gz: 2 },
    { gx: 1, gz: 3 },
    { gx: 1, gz: 4 },
    { gx: 1, gz: 5 },
    { gx: 0, gz: 5, color: COLORS.red, kind: "safe" },
  ];

  const loopIds: string[] = [];
  loopCoords.forEach((pt, idx) => {
    const id = `track-${idx}`;
    loopIds.push(id);
    nodes.push({
      id,
      x: pt.gx * STEP,
      z: pt.gz * STEP,
      color: pt.color ?? COLORS.track,
      kind: pt.kind ?? "track",
    });
  });

  // Goal lanes (4 steps per color toward the center)
  const goalConfigs: Array<{
    key: "red" | "blue" | "yellow" | "green";
    entryTrackId: string;
    coords: Array<[number, number]>;
  }> = [
    {
      key: "red",
      entryTrackId: "track-39",
      coords: [
        [0, 4],
        [0, 3],
        [0, 2],
        [0, 1],
      ],
    },
    {
      key: "blue",
      entryTrackId: "track-9",
      coords: [
        [-4, 0],
        [-3, 0],
        [-2, 0],
        [-1, 0],
      ],
    },
    {
      key: "yellow",
      entryTrackId: "track-19",
      coords: [
        [0, -4],
        [0, -3],
        [0, -2],
        [0, -1],
      ],
    },
    {
      key: "green",
      entryTrackId: "track-29",
      coords: [
        [4, 0],
        [3, 0],
        [2, 0],
        [1, 0],
      ],
    },
  ];

  const paths: string[][] = [[...loopIds, loopIds[0]]];

  for (const cfg of goalConfigs) {
    const laneIds: string[] = [cfg.entryTrackId];
    cfg.coords.forEach(([gx, gz], idx) => {
      const id = `goal-${cfg.key}-${idx}`;
      laneIds.push(id);
      nodes.push({
        id,
        x: gx * STEP,
        z: gz * STEP,
        color: COLORS[cfg.key],
        kind: "goal",
      });
    });
    paths.push(laneIds);
  }

  // Center goal finish node (optional resting spot for finished pawns)
  nodes.push({
    id: "goal-center",
    x: 0,
    z: 0,
    color: "#f59e0b",
    kind: "goal",
  });

  // 4x4 Home yard waiting nodes in each corner of the cross
  const homeCoords: Record<"red" | "blue" | "yellow" | "green", Array<[number, number]>> = {
    red: [
      [-4.2, 4.2],
      [-3.1, 4.2],
      [-4.2, 3.1],
      [-3.1, 3.1],
    ],
    blue: [
      [-4.2, -4.2],
      [-3.1, -4.2],
      [-4.2, -3.1],
      [-3.1, -3.1],
    ],
    yellow: [
      [3.1, -4.2],
      [4.2, -4.2],
      [3.1, -3.1],
      [4.2, -3.1],
    ],
    green: [
      [3.1, 3.1],
      [4.2, 3.1],
      [3.1, 4.2],
      [4.2, 4.2],
    ],
  };

  const homeNodesByColor: Record<"red" | "blue" | "yellow" | "green", SnapNodeDef[]> = {
    red: [],
    blue: [],
    yellow: [],
    green: [],
  };

  (["red", "blue", "yellow", "green"] as const).forEach((colorKey) => {
    homeCoords[colorKey].forEach(([gx, gz], idx) => {
      const node: SnapNodeDef = {
        id: `home-${colorKey}-${idx}`,
        x: gx * STEP,
        z: gz * STEP,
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
  tableSize: [24, 16],
  boardTexture: "textures/board-mat.svg",
  dice: { count: 1, sides: 6 },
  seats: [
    { id: "red", name: "赤席", color: COLORS.red, handCenter: [-5.5, 0.02, 6.2], handRotationY: 0 },
    { id: "blue", name: "青席", color: COLORS.blue, handCenter: [-5.5, 0.02, -6.2], handRotationY: Math.PI },
    { id: "yellow", name: "黄席", color: COLORS.yellow, handCenter: [5.5, 0.02, -6.2], handRotationY: Math.PI },
    { id: "green", name: "緑席", color: COLORS.green, handCenter: [5.5, 0.02, 6.2], handRotationY: 0 },
  ],
  snapSystems: [
    {
      id: "ludo-track-nodes",
      type: "node_list",
      nodes: LUDO_NODES,
      snapRadius: 0.56,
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
