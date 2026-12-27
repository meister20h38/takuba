import type { Vec3 } from "./package";

export interface GhostState {
  byPlayerId: string;
  shared: boolean;
  originZone: "board" | "hand" | "supply" | "deck";
  originDeckId?: string;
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
