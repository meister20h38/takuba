export type Vec3 = [number, number, number];

export type SnapTargetKind = "cell" | "center" | "vertex" | "edge" | "node";

export type SquareGridSnapDef = {
  id: string;
  type: "square_grid";
  cellSize: number;
  origin: [number, number];
  snapRadius: number;
};

export type HexGridSnapDef = {
  id: string;
  type: "hex_grid";
  radius: number;
  origin: [number, number];
  targets: Array<"center" | "vertex" | "edge">;
  snapRadius: number;
};

export type NodeListSnapDef = {
  id: string;
  type: "node_list";
  nodes: Array<{ id: string; x: number; z: number }>;
  snapRadius: number;
};

export type SnapSystemDef = SquareGridSnapDef | HexGridSnapDef | NodeListSnapDef;

export type PieceKind = "piece" | "tile" | "card" | "token";

export type PieceMeshType = "box" | "cylinder" | "cone" | "hex" | "card";

export interface PieceTemplate {
  id: string;
  kind: PieceKind;
  label?: string;
  mesh: PieceMeshType;
  size: Vec3; // [width, height, depth]
  color?: string;
  frontTexture?: string;
  backTexture?: string;
  rotateStepDeg: number; // e.g. 90 (Carcassonne), 60 (Catan road), 0 (no rotation)
  snapTargets?: SnapTargetKind[];
  autoLockOnCommit: boolean;
  useGhostOnDraw?: boolean;
  allowToggleVisibility?: boolean;
}

export interface DeckDef {
  id: string;
  label: string;
  position: Vec3;
  cardTemplateIds: string[];
  drawMode: "to_hand" | "as_ghost";
}

export interface SeatDef {
  id: string;
  name: string;
  color: string;
  handCenter: Vec3;
  handRotationY: number;
}

export interface InitialPieceDef {
  templateId: string;
  position: Vec3;
  rotationY?: number;
  ownerSeatId?: string | null;
  zone: "board" | "hand" | "supply";
  faceUp?: boolean;
  locked?: boolean;
}

export interface GamePackage {
  id: string;
  name: string;
  tableSize: [number, number]; // [width, depth]
  boardTexture?: string;
  dice: { count: number; sides: number };
  seats: SeatDef[];
  snapSystems: SnapSystemDef[];
  templates: Record<string, PieceTemplate>;
  decks: DeckDef[];
  initialPieces: InitialPieceDef[];
}
