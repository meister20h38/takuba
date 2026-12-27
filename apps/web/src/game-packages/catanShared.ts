import {
  hexAxialToWorld,
  type DeckDef,
  type InitialPieceDef,
  type PieceTemplate,
  type SeatDef,
} from "@takuba/shared";

export const CATAN_HEX_RADIUS = 2.0;

export type TerrainKind = "wood" | "brick" | "sheep" | "wheat" | "ore" | "desert";

export interface CatanSeatSpec {
  id: string;
  name: string;
  color: string;
  handCenter: [number, number, number];
  handRotationY: number;
  supplyAnchor: [number, number];
  /** Supply axis: "horizontal" lays rows along X, "vertical" along Z */
  supplyOrientation: "horizontal" | "vertical";
}

export function buildCatanTemplates(seats: CatanSeatSpec[]): Record<string, PieceTemplate> {
  const templates: Record<string, PieceTemplate> = {
    // 6 Resource / Terrain Hex tiles
    "hex-wood": {
      id: "hex-wood",
      kind: "tile",
      label: "森林（木材）",
      mesh: "hex",
      size: [CATAN_HEX_RADIUS * 2, 0.14, CATAN_HEX_RADIUS * 2],
      color: "#2d5a34",
      frontTexture: "textures/hex-wood.svg",
      rotateStepDeg: 60,
      snapTargets: ["center"],
      autoLockOnCommit: true,
    },
    "hex-brick": {
      id: "hex-brick",
      kind: "tile",
      label: "丘陵（レンガ）",
      mesh: "hex",
      size: [CATAN_HEX_RADIUS * 2, 0.14, CATAN_HEX_RADIUS * 2],
      color: "#b35334",
      frontTexture: "textures/hex-brick.svg",
      rotateStepDeg: 60,
      snapTargets: ["center"],
      autoLockOnCommit: true,
    },
    "hex-sheep": {
      id: "hex-sheep",
      kind: "tile",
      label: "牧草地（羊毛）",
      mesh: "hex",
      size: [CATAN_HEX_RADIUS * 2, 0.14, CATAN_HEX_RADIUS * 2],
      color: "#77b34c",
      frontTexture: "textures/hex-sheep.svg",
      rotateStepDeg: 60,
      snapTargets: ["center"],
      autoLockOnCommit: true,
    },
    "hex-wheat": {
      id: "hex-wheat",
      kind: "tile",
      label: "畑（小麦）",
      mesh: "hex",
      size: [CATAN_HEX_RADIUS * 2, 0.14, CATAN_HEX_RADIUS * 2],
      color: "#d4a029",
      frontTexture: "textures/hex-wheat.svg",
      rotateStepDeg: 60,
      snapTargets: ["center"],
      autoLockOnCommit: true,
    },
    "hex-ore": {
      id: "hex-ore",
      kind: "tile",
      label: "山地（鉱石）",
      mesh: "hex",
      size: [CATAN_HEX_RADIUS * 2, 0.14, CATAN_HEX_RADIUS * 2],
      color: "#5e6573",
      frontTexture: "textures/hex-ore.svg",
      rotateStepDeg: 60,
      snapTargets: ["center"],
      autoLockOnCommit: true,
    },
    "hex-desert": {
      id: "hex-desert",
      kind: "tile",
      label: "砂漠",
      mesh: "hex",
      size: [CATAN_HEX_RADIUS * 2, 0.14, CATAN_HEX_RADIUS * 2],
      color: "#cfb076",
      frontTexture: "textures/hex-desert.svg",
      rotateStepDeg: 60,
      snapTargets: ["center"],
      autoLockOnCommit: true,
    },

    // Robber pawn (center snap, always unlocked)
    robber: {
      id: "robber",
      kind: "piece",
      label: "盗賊",
      mesh: "cone",
      size: [0.58, 1.05, 0.58],
      color: "#262626",
      rotateStepDeg: 0,
      snapTargets: ["center"],
      autoLockOnCommit: false,
    },

    // Resource Cards (toggleable faceUp/faceDown)
    "card-wood": {
      id: "card-wood",
      kind: "card",
      label: "木材",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#2f6b3a",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "card-brick": {
      id: "card-brick",
      kind: "card",
      label: "レンガ",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#b95032",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "card-sheep": {
      id: "card-sheep",
      kind: "card",
      label: "羊毛",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#6ea843",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "card-wheat": {
      id: "card-wheat",
      kind: "card",
      label: "小麦",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#ca9422",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "card-ore": {
      id: "card-ore",
      kind: "card",
      label: "鉱石",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#525b6b",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },

    // Development Cards
    "dev-knight": {
      id: "dev-knight",
      kind: "card",
      label: "発展: 騎士",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#581c87",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "dev-road": {
      id: "dev-road",
      kind: "card",
      label: "発展: 街道建設",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#0f766e",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "dev-plenty": {
      id: "dev-plenty",
      kind: "card",
      label: "発展: 発見",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#0f766e",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "dev-monopoly": {
      id: "dev-monopoly",
      kind: "card",
      label: "発展: 独占",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#0f766e",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
    "dev-vp": {
      id: "dev-vp",
      kind: "card",
      label: "発展: 勝利点 +1",
      mesh: "card",
      size: [1.18, 0.04, 1.62],
      color: "#b45309",
      backTexture: "textures/card-back.svg",
      rotateStepDeg: 0,
      autoLockOnCommit: false,
      allowToggleVisibility: true,
    },
  };

  // Number chits 2..12 (skipping 7)
  for (const num of [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]) {
    const isHot = num === 6 || num === 8;
    templates[`chit-${num}`] = {
      id: `chit-${num}`,
      kind: "token",
      label: String(num),
      mesh: "cylinder",
      size: [0.92, 0.08, 0.92],
      color: isHot ? "#fee2e2" : "#f5ebd6",
      rotateStepDeg: 0,
      snapTargets: ["center"],
      autoLockOnCommit: false,
    };
  }

  // Per-seat structure templates (Road -> edge snap, Settlement / City -> vertex snap, autoLockOnCommit: true)
  for (const seat of seats) {
    templates[`road-${seat.id}`] = {
      id: `road-${seat.id}`,
      kind: "piece",
      label: `${seat.name}・道`,
      mesh: "box",
      size: [1.18, 0.16, 0.24],
      color: seat.color,
      rotateStepDeg: 60,
      snapTargets: ["edge"],
      autoLockOnCommit: true,
    };
    templates[`settlement-${seat.id}`] = {
      id: `settlement-${seat.id}`,
      kind: "piece",
      label: `${seat.name}・開拓地`,
      mesh: "box",
      size: [0.46, 0.44, 0.46],
      color: seat.color,
      rotateStepDeg: 60,
      snapTargets: ["vertex"],
      autoLockOnCommit: true,
    };
    templates[`city-${seat.id}`] = {
      id: `city-${seat.id}`,
      kind: "piece",
      label: `${seat.name}・都市`,
      mesh: "cylinder",
      size: [0.56, 0.72, 0.56],
      color: seat.color,
      rotateStepDeg: 60,
      snapTargets: ["vertex"],
      autoLockOnCommit: true,
    };
  }

  return templates;
}

export function buildCatanResourceDecks(topZ: number, spacingX: number): DeckDef[] {
  const specs: Array<{ id: string; label: string; templateIds: string[] }> = [
    { id: "supply-wood", label: "木材", templateIds: Array(19).fill("card-wood") },
    { id: "supply-brick", label: "レンガ", templateIds: Array(19).fill("card-brick") },
    { id: "supply-sheep", label: "羊毛", templateIds: Array(19).fill("card-sheep") },
    { id: "supply-wheat", label: "小麦", templateIds: Array(19).fill("card-wheat") },
    { id: "supply-ore", label: "鉱石", templateIds: Array(19).fill("card-ore") },
    {
      id: "deck-dev",
      label: "発展カード山札",
      templateIds: [
        ...Array(14).fill("dev-knight"),
        ...Array(5).fill("dev-vp"),
        "dev-road",
        "dev-road",
        "dev-plenty",
        "dev-plenty",
        "dev-monopoly",
        "dev-monopoly",
      ],
    },
  ];

  const startX = -((specs.length - 1) * spacingX) / 2;
  return specs.map((spec, idx) => ({
    id: spec.id,
    label: spec.label,
    position: [startX + idx * spacingX, 0, topZ],
    cardTemplateIds: spec.templateIds,
    drawMode: "to_hand",
    displayMode: "stack",
    backTexture: "textures/card-back.svg",
  }));
}

export function buildCatanBoardPieces(
  hexCoords: Array<[number, number]>,
  terrains: TerrainKind[],
  numbers: number[],
  origin: [number, number],
  seats: CatanSeatSpec[],
): InitialPieceDef[] {
  const pieces: InitialPieceDef[] = [];
  let numberIdx = 0;
  let robberPlaced = false;

  hexCoords.forEach(([q, r], idx) => {
    const terrain = terrains[idx % terrains.length];
    const [wx, wz] = hexAxialToWorld(q, r, CATAN_HEX_RADIUS, origin);

    // Locked terrain hex tile
    pieces.push({
      templateId: `hex-${terrain}`,
      position: [wx, 0.07, wz],
      rotationY: 0,
      zone: "board",
      faceUp: true,
      locked: true,
    });

    if (terrain === "desert") {
      if (!robberPlaced) {
        robberPlaced = true;
        pieces.push({
          templateId: "robber",
          position: [wx, 0.52, wz],
          rotationY: 0,
          zone: "board",
          faceUp: true,
          locked: false,
        });
      }
    } else if (numberIdx < numbers.length) {
      const num = numbers[numberIdx++];
      pieces.push({
        templateId: `chit-${num}`,
        position: [wx, 0.04, wz],
        rotationY: 0,
        zone: "board",
        faceUp: true,
        locked: true,
      });
    }
  });

  // Per-seat structure supplies (settlements, cities, roads) + 2 starter hand cards (1 face-up, 1 face-down)
  const starterCards: Array<[string, string]> = [
    ["card-wood", "card-brick"],
    ["card-wheat", "card-sheep"],
    ["card-ore", "card-wheat"],
    ["card-brick", "card-sheep"],
    ["card-wood", "card-ore"],
    ["card-wheat", "card-wood"],
  ];

  seats.forEach((seat, seatIdx) => {
    const [ax, az] = seat.supplyAnchor;
    const isVert = seat.supplyOrientation === "vertical";

    // Helper mapping (row, col) to world XZ around supplyAnchor
    const placeAt = (row: number, col: number): [number, number] =>
      isVert
        ? [ax + row * 0.95, az + col * 0.72]
        : [ax + col * 0.72, az + row * 0.95];

    // 5 Settlements
    for (let i = 0; i < 5; i++) {
      const [x, z] = placeAt(0, i - 2);
      pieces.push({
        templateId: `settlement-${seat.id}`,
        position: [x, 0.22, z],
        rotationY: 0,
        ownerSeatId: seat.id,
        zone: "supply",
        faceUp: true,
        locked: false,
      });
    }

    // 4 Cities
    for (let i = 0; i < 4; i++) {
      const [x, z] = placeAt(1, i - 1.5);
      pieces.push({
        templateId: `city-${seat.id}`,
        position: [x, 0.36, z],
        rotationY: 0,
        ownerSeatId: seat.id,
        zone: "supply",
        faceUp: true,
        locked: false,
      });
    }

    // 8 Roads
    for (let i = 0; i < 8; i++) {
      const row = 2 + Math.floor(i / 4);
      const col = (i % 4) - 1.5;
      const [x, z] = placeAt(row, col * 1.4);
      pieces.push({
        templateId: `road-${seat.id}`,
        position: [x, 0.08, z],
        rotationY: isVert ? Math.PI / 2 : 0,
        ownerSeatId: seat.id,
        zone: "supply",
        faceUp: true,
        locked: false,
      });
    }

    // 2 starter resource cards in each seat's 3D hand area (1 faceUp, 1 faceDown for immediate testing)
    const [c1, c2] = starterCards[seatIdx % starterCards.length];
    pieces.push({
      templateId: c1,
      position: [seat.handCenter[0], 0.04, seat.handCenter[2]],
      rotationY: seat.handRotationY,
      ownerSeatId: seat.id,
      zone: "hand",
      faceUp: true,
      locked: false,
    });
    pieces.push({
      templateId: c2,
      position: [seat.handCenter[0], 0.04, seat.handCenter[2]],
      rotationY: seat.handRotationY,
      ownerSeatId: seat.id,
      zone: "hand",
      faceUp: false,
      locked: false,
    });
  });

  return pieces;
}

export function toSeatDefs(specs: CatanSeatSpec[]): SeatDef[] {
  return specs.map(({ id, name, color, handCenter, handRotationY }) => ({
    id,
    name,
    color,
    handCenter,
    handRotationY,
  }));
}
