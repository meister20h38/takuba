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

// Standard 19-hex Catan island (3-4-5-4-3)
const STANDARD_HEX_COORDS: Array<[number, number]> = [
  // r = -2 (3)
  [0, -2],
  [1, -2],
  [2, -2],
  // r = -1 (4)
  [-1, -1],
  [0, -1],
  [1, -1],
  [2, -1],
  // r = 0 (5)
  [-2, 0],
  [-1, 0],
  [0, 0],
  [1, 0],
  [2, 0],
  // r = 1 (4)
  [-2, 1],
  [-1, 1],
  [0, 1],
  [1, 1],
  // r = 2 (3)
  [-2, 2],
  [-1, 2],
  [0, 2],
];

const STANDARD_TERRAINS: TerrainKind[] = [
  "ore",
  "sheep",
  "wood",
  "wheat",
  "brick",
  "sheep",
  "brick",
  "wheat",
  "wood",
  "desert",
  "wood",
  "ore",
  "wood",
  "ore",
  "wheat",
  "sheep",
  "brick",
  "wheat",
  "sheep",
];

const STANDARD_NUMBERS: number[] = [
  10, 2, 9, 12, 6, 4, 10, 9, 11, 3, 8, 8, 3, 4, 5, 5, 6, 11,
];

const STANDARD_SEATS: CatanSeatSpec[] = [
  {
    id: "red",
    name: "赤席",
    color: "#d94f3d",
    handCenter: [-5.8, 0.02, 11.4],
    handRotationY: 0,
    supplyAnchor: [-11.5, 8.2],
    supplyOrientation: "horizontal",
  },
  {
    id: "blue",
    name: "青席",
    color: "#3b82f6",
    handCenter: [5.8, 0.02, 11.4],
    handRotationY: 0,
    supplyAnchor: [11.5, 8.2],
    supplyOrientation: "horizontal",
  },
  {
    id: "yellow",
    name: "黄席",
    color: "#eab308",
    handCenter: [16.2, 0.02, -0.4],
    handRotationY: -Math.PI / 2,
    supplyAnchor: [11.2, -1.0],
    supplyOrientation: "vertical",
  },
  {
    id: "green",
    name: "緑席",
    color: "#10b981",
    handCenter: [-16.2, 0.02, -0.4],
    handRotationY: Math.PI / 2,
    supplyAnchor: [-13.6, -1.0],
    supplyOrientation: "vertical",
  },
];

const ORIGIN: [number, number] = [0, 0];

export const CATAN_STANDARD_PACKAGE: GamePackage = {
  id: "catan-standard",
  name: "カタン系（標準 19ヘックス）",
  tableSize: [38, 28],
  boardTexture: "textures/board-mat.svg",
  dice: { count: 2, sides: 6 },
  seats: toSeatDefs(STANDARD_SEATS),
  snapSystems: [
    {
      id: "catan-standard-hex",
      type: "hex_grid",
      radius: CATAN_HEX_RADIUS,
      origin: ORIGIN,
      targets: ["center", "vertex", "edge"],
      snapRadius: 0.72,
      hexCoords: STANDARD_HEX_COORDS,
    },
  ],
  templates: buildCatanTemplates(STANDARD_SEATS),
  decks: buildCatanResourceDecks(-11.4, 3.6),
  initialPieces: buildCatanBoardPieces(
    STANDARD_HEX_COORDS,
    STANDARD_TERRAINS,
    STANDARD_NUMBERS,
    ORIGIN,
    STANDARD_SEATS,
  ),
};
