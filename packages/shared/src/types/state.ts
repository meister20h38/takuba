import type { DeckDisplayMode, Vec3 } from "./package";

export interface DeckTraySlot {
  slotId: string;
  /** Relative X coordinate inside the blind tray */
  x: number;
  /** Relative Z coordinate inside the blind tray */
  z: number;
  /** Slight random Y rotation jitter in radians */
  rotationY: number;
  /** Layering order index (used to give each tile a tiny Y offset against Z-fighting) */
  order: number;
}

export interface GhostState {
  byPlayerId: string;
  shared: boolean;
  originZone: "board" | "hand" | "supply" | "deck";
  originDeckId?: string;
  originSlot?: DeckTraySlot;
  originPosition: Vec3;
}

export interface PieceState {
  id: string;
  templateId: string;
  customLabel?: string;
  customColor?: string;
  position: Vec3;
  rotationY: number; // radians
  zone: "board" | "hand" | "supply";
  ownerSeatId: string | null;
  faceUp: boolean;
  locked: boolean;
  grabbedBy: string | null;
  ghost: GhostState | null;
}

export interface DeckState {
  id: string;
  label: string;
  position: Vec3;
  drawMode: "to_hand" | "as_ghost";
  displayMode: DeckDisplayMode;
  traySize?: [number, number];
  backTexture?: string;
  /**
   * Public visual slots for `blind_tray`. Intentionally excludes `templateId`
   * so Phase 4 server sanitization can broadcast `traySlots` without leaking contents.
   */
  traySlots?: DeckTraySlot[];
  /**
   * Secret deck contents aligned by index with `traySlots` (for `blind_tray`)
   * or top-to-bottom order (for `stack`). Held server-side in Phase 4.
   */
  cardTemplateIds: string[];
}

export interface PlayerSession {
  playerId: string;
  displayName: string;
  seatId: string | null;
  connected: boolean;
}

export interface ScoreEntry {
  id: string;
  label: string;
  color?: string;
  value: number;
}

export interface RoomState {
  roomId: string;
  packageId: string;
  version: number;
  players: Record<string, PlayerSession>;
  pieces: Record<string, PieceState>;
  decks: Record<string, Omit<DeckState, "cardTemplateIds"> & { remainingCount: number }>;
  scores: ScoreEntry[];
  diceValues: number[];
}
