import type { GamePackage } from "@takuba/shared";
import {
  buildCatanBoardPieces,
  buildCatanResourceDecks,
  buildCatanTemplates,
  CATAN_HEX_RADIUS,
  toSeatDefs,
  type CatanSeatSpec,
  type TerrainKind,
} from "./catanShared";

// 5-6 player extended 30-hex Catan island (rows: 3-4-5-6-5-4-3)
const EXTENDED_HEX_COORDS: Array<[number, number]> = [
  // r = -3 (3)
  [0, -3],
  [1, -3],
  [2, -3],
  // r = -2 (4)
  [-1, -2],
  [0, -2],
  [1, -2],
  [2, -2],
  // r = -1 (5)
  [-2, -1],
  [-1, -1],
  [0, -1],
  [1, -1],
  [2, -1],
  // r = 0 (6)
  [-3, 0],
  [-2, 0],
  [-1, 0],
  [0, 0],
  [1, 0],
  [2, 0],
  // r = 1 (5)
  [-3, 1],
  [-2, 1],
  [-1, 1],
  [0, 1],
  [1, 1],
  // r = 2 (4)
  [-3, 2],
  [-2, 2],
  [-1, 2],
  [0, 2],
  // r = 3 (3)
  [-3, 3],
  [-2, 3],
  [-1, 3],
];

// 30 hexes: 6 wood, 6 sheep, 6 wheat, 5 brick, 5 ore, 2 desert
const EXTENDED_TERRAINS: TerrainKind[] = [
  "ore",
  "sheep",
  "wood",
  "wheat",
  "brick",
  "wood",
  "sheep",
  "brick",
  "ore",
  "wheat",
  "sheep",
  "wood",
  "wheat",
  "desert",
  "brick",
  "wood",
  "ore",
  "sheep",
  "sheep",
  "wheat",
  "ore",
  "desert",
  "brick",
  "wood",
  "wheat",
  "sheep",
  "ore",
  "brick",
  "wood",
  "wheat",
];

// 28 number chits for the 28 non-desert hexes
const EXTENDED_NUMBERS: number[] = [
  2, 5, 4, 6, 3, 9, 8, 11, 11, 10, 6, 3, 8, 4, 8, 10, 11, 12, 10, 5, 4, 9, 5, 9, 12, 3, 2, 6,
];

// Shift origin X by +0.5 * hexWidth so the 6-wide middle row (q=-3..+2) centers symmetrically at x=0
const ORIGIN: [number, number] = [CATAN_HEX_RADIUS * Math.sqrt(3) * 0.5, 0];

// 6 seats around the perimeter; 4 players can play seamlessly leaving 2 seats empty
const EXTENDED_SEATS: CatanSeatSpec[] = [
  {
    id: "red",
    name: "赤席",
    color: "#d94f3d",
    handCenter: [-6.0, 0.02, 14.6],
    handRotationY: 0,
    supplyAnchor: [-13.6, 11.4],
    supplyOrientation: "horizontal",
  },
  {
    id: "blue",
    name: "青席",
    color: "#3b82f6",
    handCenter: [6.0, 0.02, 14.6],
    handRotationY: 0,
    supplyAnchor: [13.6, 11.4],
    supplyOrientation: "horizontal",
  },
  {
    id: "yellow",
    name: "黄席",
    color: "#eab308",
    handCenter: [20.2, 0.02, 5.2],
    handRotationY: -Math.PI / 2,
    supplyAnchor: [14.2, 5.2],
    supplyOrientation: "vertical",
  },
  {
    id: "green",
    name: "緑席",
    color: "#10b981",
    handCenter: [20.2, 0.02, -5.2],
    handRotationY: -Math.PI / 2,
    supplyAnchor: [14.2, -5.2],
    supplyOrientation: "vertical",
  },
  {
    id: "brown",
    name: "茶席",
    color: "#a16207",
    handCenter: [-20.2, 0.02, -5.2],
    handRotationY: Math.PI / 2,
    supplyAnchor: [-16.6, -5.2],
    supplyOrientation: "vertical",
  },
  {
    id: "white",
    name: "白席",
    color: "#e2e8f0",
    handCenter: [-20.2, 0.02, 5.2],
    handRotationY: Math.PI / 2,
    supplyAnchor: [-16.6, 5.2],
    supplyOrientation: "vertical",
  },
];

export const CATAN_EXTENDED_PACKAGE: GamePackage = {
  id: "catan-extended",
  name: "カタン系（拡張 30ヘックス / 6席）",
  tableSize: [46, 34],
  boardTexture: "textures/board-mat.svg",
  dice: { count: 2, sides: 6 },
  seats: toSeatDefs(EXTENDED_SEATS),
  snapSystems: [
    {
      id: "catan-extended-hex",
      type: "hex_grid",
      radius: CATAN_HEX_RADIUS,
      origin: ORIGIN,
      targets: ["center", "vertex", "edge"],
      snapRadius: 0.72,
      hexCoords: EXTENDED_HEX_COORDS,
    },
  ],
  templates: buildCatanTemplates(EXTENDED_SEATS),
  decks: buildCatanResourceDecks(-14.3, 4.0),
  initialPieces: buildCatanBoardPieces(
    EXTENDED_HEX_COORDS,
    EXTENDED_TERRAINS,
    EXTENDED_NUMBERS,
    ORIGIN,
    EXTENDED_SEATS,
  ),
};
