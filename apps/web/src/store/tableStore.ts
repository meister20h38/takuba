import { create } from "zustand";
import {
  computeSnap,
  rotateAngleByStep,
  type DeckDef,
  type DeckState,
  type DeckTraySlot,
  type GamePackage,
  type PieceState,
  type PieceTemplate,
  type ScoreEntry,
  type SeatDef,
  type Vec3,
} from "@takuba/shared";
import { DEFAULT_GAME_PACKAGE } from "../game-packages";
import { LAYER_Y } from "../components/scene/sceneLayers";
import { preloadPackageTextures } from "../lib/preloadTextures";

const MAX_HISTORY = 50;
const MAX_LOGS = 30;

export const UNIVERSAL_BLANK_TEMPLATES: Record<string, PieceTemplate> = {
  "blank-card": {
    id: "blank-card",
    kind: "card",
    label: "白紙カード",
    mesh: "card",
    size: [1.18, 0.04, 1.62],
    color: "#f5f5f4",
    backTexture: "textures/card-back.svg",
    rotateStepDeg: 90,
    autoLockOnCommit: false,
    allowToggleVisibility: true,
  },
  "blank-token": {
    id: "blank-token",
    kind: "token",
    label: "白紙チップ",
    mesh: "cylinder",
    size: [0.96, 0.14, 0.96],
    color: "#f59e0b",
    rotateStepDeg: 0,
    autoLockOnCommit: false,
  },
  "blank-piece": {
    id: "blank-piece",
    kind: "piece",
    label: "白紙駒",
    mesh: "cone",
    size: [0.54, 0.86, 0.54],
    color: "#ec4899",
    rotateStepDeg: 45,
    autoLockOnCommit: false,
  },
};

export function resolvePieceTemplate(
  pkg: GamePackage,
  templateId: string,
): PieceTemplate | undefined {
  return pkg.templates[templateId] ?? UNIVERSAL_BLANK_TEMPLATES[templateId];
}

export interface ModifierKeys {
  shift: boolean;
  alt: boolean;
  space: boolean;
}

export interface SnapPreview {
  x: number;
  z: number;
  snapped: boolean;
  targetKind?: string;
  rotationY?: number;
}

export interface ActionLogEntry {
  id: number;
  text: string;
  time: string;
}

export type BlankPieceShape = "card" | "token" | "piece";

interface HistorySnapshot {
  pieces: Record<string, PieceState>;
  decks: Record<string, DeckState>;
  scores: ScoreEntry[];
}

interface TableStoreState {
  pkg: GamePackage;
  pieces: Record<string, PieceState>;
  decks: Record<string, DeckState>;
  scores: ScoreEntry[];
  actionLog: ActionLogEntry[];

  /** Phase 3 local debug viewer seat (`null` = Spectator) */
  viewerSeatId: string | null;

  selectedPieceId: string | null;
  draggingPieceId: string | null;
  dragOriginSnapshot: HistorySnapshot | null;
  dragOriginPiece: PieceState | null;
  lastRawDragXZ: [number, number] | null;
  snapPreview: SnapPreview | null;
  unlockMode: boolean;
  modifiers: ModifierKeys;
  cameraResetTick: number;
  pieceSeq: number;
  slotSeq: number;
  scoreSeq: number;
  logSeq: number;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  statusMessage: string | null;

  // Phase 2: Physical 3D Dice state (Rapier dice-only)
  diceCount: 1 | 2;
  diceRollTick: number;
  diceRolling: boolean;
  diceValues: number[];

  // Modals & Panels
  gameSwitcherOpen: boolean;
  rightPanelOpen: boolean;

  canInteractWithPiece: (pieceId: string) => boolean;
  getActiveGhostId: () => string | null;

  selectPiece: (pieceId: string | null) => void;
  startDrag: (pieceId: string) => boolean;
  updateDragPosition: (pieceId: string, rawX: number, rawZ: number) => void;
  endDrag: (pieceId: string) => void;
  rotatePiece: (direction: "cw" | "ccw", pieceId?: string) => void;

  drawFromDeck: (deckId: string, slotId?: string) => void;
  shuffleDeck: (deckId: string) => void;
  commitGhost: (pieceId?: string) => void;
  cancelGhost: (pieceId?: string) => void;
  toggleGhostShare: (pieceId?: string) => void;

  // Phase 3: Card visibility & seat view switching
  toggleCardFace: (pieceId?: string) => void;
  setViewerSeatId: (seatId: string | null) => void;

  // Phase 3: House rules (blank pieces & free score memo)
  spawnBlankPiece: (params: {
    shape: BlankPieceShape;
    color: string;
    label: string;
  }) => void;
  addScoreEntry: (label: string, color?: string) => void;
  adjustScore: (scoreId: string, delta: number) => void;
  setScoreValue: (scoreId: string, value: number) => void;
  removeScoreEntry: (scoreId: string) => void;
  resetScores: () => void;
  toggleRightPanel: () => void;

  setDiceCount: (count: 1 | 2) => void;
  triggerDiceRoll: () => void;
  finishDiceRoll: (values: number[]) => void;

  setGameSwitcherOpen: (open: boolean) => void;
  loadPackage: (pkg: GamePackage) => void;

  toggleUnlockMode: () => void;
  setModifier: (key: keyof ModifierKeys, pressed: boolean) => void;
  requestCameraReset: () => void;

  undo: () => void;
  redo: () => void;
}

function nowTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function appendLog(
  logs: ActionLogEntry[],
  seq: number,
  text: string,
): { logs: ActionLogEntry[]; nextSeq: number } {
  const next = [{ id: seq, text, time: nowTimeString() }, ...logs].slice(0, MAX_LOGS);
  return { logs: next, nextSeq: seq + 1 };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateTraySlots(
  count: number,
  traySize: [number, number],
  startSeq: number,
): { slots: DeckTraySlot[]; nextSeq: number } {
  const [tw, td] = traySize;
  const marginX = Math.min(0.95, tw * 0.34);
  const marginZ = Math.min(0.95, td * 0.16);
  const halfW = Math.max(0.2, tw / 2 - marginX);
  const halfD = Math.max(0.2, td / 2 - marginZ);

  const cols = tw >= 3.4 ? 2 : 1;
  const rows = Math.max(1, Math.ceil(count / cols));

  const anchors: Array<{ x: number; z: number; rotationY: number }> = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const baseX =
      cols === 1 ? 0 : -halfW * 0.72 + (col / (cols - 1)) * (halfW * 1.44);
    const baseZ = rows === 1 ? 0 : -halfD + (row / (rows - 1)) * (halfD * 2);

    const jitterX = (Math.random() - 0.5) * Math.min(0.85, halfW * 0.9);
    const jitterZ =
      (Math.random() - 0.5) * Math.min(0.85, (halfD * 2) / Math.max(2, rows));

    const x = Math.max(-halfW, Math.min(halfW, baseX + jitterX));
    const z = Math.max(-halfD, Math.min(halfD, baseZ + jitterZ));
    const rotationY = (Math.random() - 0.5) * 0.52;

    anchors.push({ x, z, rotationY });
  }

  const shuffledAnchors = shuffleArray(anchors);
  let seq = startSeq;
  const slots: DeckTraySlot[] = shuffledAnchors.map((anchor, order) => ({
    slotId: `slot-${seq++}`,
    x: anchor.x,
    z: anchor.z,
    rotationY: anchor.rotationY,
    order,
  }));

  return { slots, nextSeq: seq };
}

function buildInitialDecks(
  deckDefs: DeckDef[],
  startSlotSeq: number,
): { decks: Record<string, DeckState>; nextSlotSeq: number } {
  const decks: Record<string, DeckState> = {};
  let slotSeq = startSlotSeq;

  for (const def of deckDefs) {
    const displayMode = def.displayMode ?? "stack";
    const shuffledIds = shuffleArray(def.cardTemplateIds);
    const traySize: [number, number] | undefined =
      displayMode === "blind_tray" ? (def.traySize ?? [4.4, 10.6]) : def.traySize;

    let traySlots: DeckTraySlot[] | undefined;
    if (displayMode === "blind_tray" && traySize) {
      const generated = generateTraySlots(shuffledIds.length, traySize, slotSeq);
      traySlots = generated.slots;
      slotSeq = generated.nextSeq;
    }

    decks[def.id] = {
      id: def.id,
      label: def.label,
      position: [def.position[0], def.position[1], def.position[2]],
      drawMode: def.drawMode,
      displayMode,
      traySize,
      backTexture: def.backTexture,
      traySlots,
      cardTemplateIds: shuffledIds,
    };
  }

  return { decks, nextSlotSeq: slotSeq };
}

function buildInitialScores(pkg: GamePackage): ScoreEntry[] {
  return pkg.seats.map((seat) => ({
    id: `score-${seat.id}`,
    label: seat.name,
    color: seat.color,
    value: 0,
  }));
}

/**
 * Arranges all cards belonging to a given seat (`zone === "hand"`) cleanly in a row
 * across that seat's 3D hand area with tiny Y increments to avoid Z-fighting.
 */
function layoutHandCardsForSeat(
  pieces: Record<string, PieceState>,
  pkg: GamePackage,
  seat: SeatDef,
): Record<string, PieceState> {
  const handCards = Object.values(pieces).filter(
    (p) => p.zone === "hand" && p.ownerSeatId === seat.id && p.ghost === null,
  );
  if (handCards.length === 0) return pieces;

  const next = { ...pieces };
  const maxSpan = 6.2;
  const step =
    handCards.length <= 1 ? 0 : Math.min(1.28, maxSpan / (handCards.length - 1));
  const cos = Math.cos(seat.handRotationY);
  const sin = Math.sin(seat.handRotationY);

  handCards.forEach((card, idx) => {
    const tpl = resolvePieceTemplate(pkg, card.templateId);
    const halfH = tpl ? tpl.size[1] / 2 : 0.02;
    const localX = (idx - (handCards.length - 1) / 2) * step;
    // Rotate localX along seat's local +X axis: (cos, -sin) in Three.js Y-up
    const wx = seat.handCenter[0] + localX * cos;
    const wz = seat.handCenter[2] - localX * sin;
    const wy = LAYER_Y.PIECE_SURFACE + halfH + idx * 0.004;

    next[card.id] = {
      ...card,
      position: [wx, wy, wz],
      rotationY: seat.handRotationY,
    };
  });

  return next;
}

function layoutAllHands(
  pieces: Record<string, PieceState>,
  pkg: GamePackage,
): Record<string, PieceState> {
  let result = pieces;
  for (const seat of pkg.seats) {
    result = layoutHandCardsForSeat(result, pkg, seat);
  }
  return result;
}

function findHandSeatAtPosition(
  x: number,
  z: number,
  seats: SeatDef[],
): SeatDef | null {
  for (const seat of seats) {
    const dx = x - seat.handCenter[0];
    const dz = z - seat.handCenter[2];
    const cos = Math.cos(-seat.handRotationY);
    const sin = Math.sin(-seat.handRotationY);
    const localX = dx * cos + dz * sin;
    const localZ = -dx * sin + dz * cos;
    // Match 3D hand mat footprint (8.0 x 2.6)
    if (Math.abs(localX) <= 4.1 && Math.abs(localZ) <= 1.45) {
      return seat;
    }
  }
  return null;
}

function clonePiece(piece: PieceState): PieceState {
  return {
    ...piece,
    position: [piece.position[0], piece.position[1], piece.position[2]],
    ghost: piece.ghost
      ? {
          ...piece.ghost,
          originPosition: [
            piece.ghost.originPosition[0],
            piece.ghost.originPosition[1],
            piece.ghost.originPosition[2],
          ],
          originSlot: piece.ghost.originSlot ? { ...piece.ghost.originSlot } : undefined,
        }
      : null,
  };
}

function clonePieces(pieces: Record<string, PieceState>): Record<string, PieceState> {
  const result: Record<string, PieceState> = {};
  for (const [id, piece] of Object.entries(pieces)) {
    result[id] = clonePiece(piece);
  }
  return result;
}

function cloneDeck(deck: DeckState): DeckState {
  return {
    ...deck,
    position: [deck.position[0], deck.position[1], deck.position[2]],
    traySize: deck.traySize ? [deck.traySize[0], deck.traySize[1]] : undefined,
    traySlots: deck.traySlots ? deck.traySlots.map((slot) => ({ ...slot })) : undefined,
    cardTemplateIds: [...deck.cardTemplateIds],
  };
}

function cloneDecks(decks: Record<string, DeckState>): Record<string, DeckState> {
  const result: Record<string, DeckState> = {};
  for (const [id, deck] of Object.entries(decks)) {
    result[id] = cloneDeck(deck);
  }
  return result;
}

function cloneScores(scores: ScoreEntry[]): ScoreEntry[] {
  return scores.map((s) => ({ ...s }));
}

function createSnapshot(
  pieces: Record<string, PieceState>,
  decks: Record<string, DeckState>,
  scores: ScoreEntry[],
): HistorySnapshot {
  return {
    pieces: clonePieces(pieces),
    decks: cloneDecks(decks),
    scores: cloneScores(scores),
  };
}

function pushHistory(
  past: HistorySnapshot[],
  snapshot: HistorySnapshot,
): HistorySnapshot[] {
  const next = [
    ...past,
    createSnapshot(snapshot.pieces, snapshot.decks, snapshot.scores),
  ];
  if (next.length > MAX_HISTORY) {
    return next.slice(next.length - MAX_HISTORY);
  }
  return next;
}

function buildInitialPieces(pkg: GamePackage): Record<string, PieceState> {
  const pieces: Record<string, PieceState> = {};
  pkg.initialPieces.forEach((init, index) => {
    const id = `piece-${index + 1}`;
    const tpl = resolvePieceTemplate(pkg, init.templateId);
    const baseY = LAYER_Y.PIECE_SURFACE + (tpl ? tpl.size[1] / 2 : init.position[1]);
    pieces[id] = {
      id,
      templateId: init.templateId,
      position: [init.position[0], baseY, init.position[2]],
      rotationY: init.rotationY ?? 0,
      zone: init.zone,
      ownerSeatId: init.ownerSeatId ?? null,
      faceUp: init.faceUp ?? true,
      locked: init.locked ?? false,
      grabbedBy: null,
      ghost: null,
    };
  });
  return layoutAllHands(pieces, pkg);
}

function clampToTable(x: number, z: number, tableSize: [number, number]): [number, number] {
  const halfW = tableSize[0] / 2 - 0.8;
  const halfD = tableSize[1] / 2 - 0.8;
  return [
    Math.max(-halfW, Math.min(halfW, x)),
    Math.max(-halfD, Math.min(halfD, z)),
  ];
}

function findNextSpawnPosition(
  pieces: Record<string, PieceState>,
  cellSize: number,
): [number, number] {
  const candidates: Array<[number, number]> = [
    [2, 0],
    [0, 2],
    [-2, 0],
    [0, -2],
    [2, 2],
    [2, -2],
    [-2, 2],
    [-2, -2],
    [4, 0],
    [0, 4],
    [-4, 0],
    [0, -4],
  ];

  for (const [cx, cz] of candidates) {
    const occupied = Object.values(pieces).some(
      (p) => Math.hypot(p.position[0] - cx, p.position[2] - cz) < cellSize * 0.45,
    );
    if (!occupied) {
      return [cx, cz];
    }
  }
  return [0, 0];
}

function snapshotsEqual(a: HistorySnapshot, b: HistorySnapshot): boolean {
  const pKeysA = Object.keys(a.pieces);
  const pKeysB = Object.keys(b.pieces);
  if (pKeysA.length !== pKeysB.length) return false;
  for (const key of pKeysA) {
    const pa = a.pieces[key];
    const pb = b.pieces[key];
    if (!pb) return false;
    if (
      pa.templateId !== pb.templateId ||
      pa.locked !== pb.locked ||
      pa.faceUp !== pb.faceUp ||
      pa.zone !== pb.zone ||
      pa.ownerSeatId !== pb.ownerSeatId ||
      pa.customLabel !== pb.customLabel ||
      pa.customColor !== pb.customColor ||
      Math.abs(pa.rotationY - pb.rotationY) > 1e-5 ||
      Math.abs(pa.position[0] - pb.position[0]) > 1e-5 ||
      Math.abs(pa.position[1] - pb.position[1]) > 1e-5 ||
      Math.abs(pa.position[2] - pb.position[2]) > 1e-5 ||
      Boolean(pa.ghost) !== Boolean(pb.ghost)
    ) {
      return false;
    }
  }

  const dKeysA = Object.keys(a.decks);
  const dKeysB = Object.keys(b.decks);
  if (dKeysA.length !== dKeysB.length) return false;
  for (const key of dKeysA) {
    const da = a.decks[key];
    const db = b.decks[key];
    if (!db) return false;
    if (da.cardTemplateIds.length !== db.cardTemplateIds.length) return false;
    for (let i = 0; i < da.cardTemplateIds.length; i++) {
      if (da.cardTemplateIds[i] !== db.cardTemplateIds[i]) return false;
    }
  }

  if (a.scores.length !== b.scores.length) return false;
  for (let i = 0; i < a.scores.length; i++) {
    if (
      a.scores[i].id !== b.scores[i].id ||
      a.scores[i].label !== b.scores[i].label ||
      a.scores[i].value !== b.scores[i].value
    ) {
      return false;
    }
  }
  return true;
}

const initialPieces = buildInitialPieces(DEFAULT_GAME_PACKAGE);
const { decks: initialDecks, nextSlotSeq: initialSlotSeq } = buildInitialDecks(
  DEFAULT_GAME_PACKAGE.decks,
  1,
);
const initialScores = buildInitialScores(DEFAULT_GAME_PACKAGE);

export const useTableStore = create<TableStoreState>((set, get) => ({
  pkg: DEFAULT_GAME_PACKAGE,
  pieces: initialPieces,
  decks: initialDecks,
  scores: initialScores,
  actionLog: [
    {
      id: 1,
      text: `「${DEFAULT_GAME_PACKAGE.name}」を開きました`,
      time: nowTimeString(),
    },
  ],
  viewerSeatId: DEFAULT_GAME_PACKAGE.seats[0]?.id ?? null,

  selectedPieceId: null,
  draggingPieceId: null,
  dragOriginSnapshot: null,
  dragOriginPiece: null,
  lastRawDragXZ: null,
  snapPreview: null,
  unlockMode: false,
  modifiers: {
    shift: false,
    alt: false,
    space: false,
  },
  cameraResetTick: 0,
  pieceSeq: Object.keys(initialPieces).length + 1,
  slotSeq: initialSlotSeq,
  scoreSeq: initialScores.length + 1,
  logSeq: 2,
  past: [],
  future: [],
  statusMessage: null,

  diceCount: DEFAULT_GAME_PACKAGE.dice.count >= 2 ? 2 : 1,
  diceRollTick: 0,
  diceRolling: false,
  diceValues: [],

  gameSwitcherOpen: false,
  rightPanelOpen: false,

  canInteractWithPiece: (pieceId) => {
    const state = get();
    const piece = state.pieces[pieceId];
    if (!piece) return false;
    // Hidden private ghost belonging to another viewer cannot be interacted with
    const viewerActor = state.viewerSeatId ?? "spectator";
    if (piece.ghost && !piece.ghost.shared && piece.ghost.byPlayerId !== viewerActor) {
      return false;
    }
    if (!piece.locked) return true;
    return state.unlockMode || state.modifiers.alt;
  },

  getActiveGhostId: () => {
    const state = get();
    const viewerActor = state.viewerSeatId ?? "spectator";
    const isVisibleGhost = (p: PieceState | undefined): p is PieceState =>
      Boolean(p?.ghost && (p.ghost.shared || p.ghost.byPlayerId === viewerActor));

    if (state.selectedPieceId && isVisibleGhost(state.pieces[state.selectedPieceId])) {
      return state.selectedPieceId;
    }
    const found = Object.values(state.pieces).find((p) => isVisibleGhost(p));
    return found ? found.id : null;
  },

  selectPiece: (pieceId) => {
    const state = get();
    if (pieceId === null) {
      set({ selectedPieceId: null });
      return;
    }
    if (!state.canInteractWithPiece(pieceId)) {
      return;
    }
    set({ selectedPieceId: pieceId });
  },

  startDrag: (pieceId) => {
    const state = get();
    if (state.modifiers.space) return false;
    const piece = state.pieces[pieceId];
    if (!piece) return false;
    if (!state.canInteractWithPiece(pieceId)) return false;

    const snapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const originPiece = clonePiece(piece);
    const nextPieces = {
      ...state.pieces,
      [pieceId]: {
        ...piece,
        grabbedBy: state.viewerSeatId ?? "spectator",
      },
    };

    set({
      pieces: nextPieces,
      selectedPieceId: pieceId,
      draggingPieceId: pieceId,
      dragOriginSnapshot: snapshot,
      dragOriginPiece: originPiece,
      lastRawDragXZ: [piece.position[0], piece.position[2]],
      snapPreview: null,
    });
    return true;
  },

  updateDragPosition: (pieceId, rawX, rawZ) => {
    const state = get();
    if (state.draggingPieceId !== pieceId) return;
    const piece = state.pieces[pieceId];
    if (!piece) return;

    const template = resolvePieceTemplate(state.pkg, piece.templateId);
    const [clampedX, clampedZ] = clampToTable(rawX, rawZ, state.pkg.tableSize);

    const snap = computeSnap({
      x: clampedX,
      z: clampedZ,
      snapSystems: state.pkg.snapSystems,
      allowedTargets: template?.snapTargets,
      bypassSnap: state.modifiers.shift,
      currentRotationY: piece.rotationY,
    });

    const [finalX, finalZ] = clampToTable(snap.x, snap.z, state.pkg.tableSize);
    const baseY = template ? LAYER_Y.PIECE_SURFACE + template.size[1] / 2 : piece.position[1];
    const nextRotationY =
      snap.snapped && snap.rotationY !== undefined ? snap.rotationY : piece.rotationY;

    set({
      pieces: {
        ...state.pieces,
        [pieceId]: {
          ...piece,
          position: [finalX, baseY, finalZ],
          rotationY: nextRotationY,
        },
      },
      lastRawDragXZ: [rawX, rawZ],
      snapPreview: {
        x: finalX,
        z: finalZ,
        snapped: snap.snapped,
        targetKind: snap.targetKind,
        rotationY: snap.rotationY,
      },
    });
  },

  endDrag: (pieceId) => {
    const state = get();
    if (state.draggingPieceId !== pieceId) return;
    const piece = state.pieces[pieceId];
    if (!piece) {
      set({
        draggingPieceId: null,
        dragOriginSnapshot: null,
        dragOriginPiece: null,
        lastRawDragXZ: null,
        snapPreview: null,
      });
      return;
    }

    const template = resolvePieceTemplate(state.pkg, piece.templateId);
    const isCard = template?.kind === "card";
    const droppedHandSeat = isCard
      ? findHandSeatAtPosition(piece.position[0], piece.position[2], state.pkg.seats)
      : null;

    const snappedToBoard =
      piece.ghost === null &&
      !droppedHandSeat &&
      Boolean(state.snapPreview?.snapped);

    const shouldAutoLockOnDrop =
      piece.ghost === null &&
      !piece.locked &&
      Boolean(template?.autoLockOnCommit) &&
      snappedToBoard;

    const releasedPiece: PieceState = {
      ...piece,
      grabbedBy: null,
      zone: piece.ghost ? piece.zone : droppedHandSeat ? "hand" : "board",
      ownerSeatId: droppedHandSeat ? droppedHandSeat.id : piece.ownerSeatId,
      locked: shouldAutoLockOnDrop ? true : piece.locked,
    };

    let nextPieces: Record<string, PieceState> = {
      ...state.pieces,
      [pieceId]: releasedPiece,
    };

    // Re-layout affected hand mats cleanly if a card entered or left a seat's hand
    const prevSeatId = state.dragOriginPiece?.zone === "hand" ? state.dragOriginPiece.ownerSeatId : null;
    if (droppedHandSeat) {
      nextPieces = layoutHandCardsForSeat(nextPieces, state.pkg, droppedHandSeat);
    }
    if (prevSeatId && prevSeatId !== droppedHandSeat?.id) {
      const prevSeat = state.pkg.seats.find((s) => s.id === prevSeatId);
      if (prevSeat) {
        nextPieces = layoutHandCardsForSeat(nextPieces, state.pkg, prevSeat);
      }
    }

    const origin = state.dragOriginPiece;
    const movedOrRotated =
      origin !== null &&
      (Math.hypot(
        releasedPiece.position[0] - origin.position[0],
        releasedPiece.position[2] - origin.position[2],
      ) > 1e-4 ||
        Math.abs(releasedPiece.rotationY - origin.rotationY) > 1e-4 ||
        releasedPiece.zone !== origin.zone ||
        releasedPiece.ownerSeatId !== origin.ownerSeatId);

    if (releasedPiece.ghost === null && movedOrRotated && state.dragOriginSnapshot) {
      const label = piece.customLabel || template?.label || "パーツ";
      const message = shouldAutoLockOnDrop
        ? `${label} を配置し、自動ロックしました`
        : droppedHandSeat
          ? `${label} を ${droppedHandSeat.name} の手元へ移動しました`
          : releasedPiece.locked
            ? `${label} を移動し、再ロックしました`
            : `${label} を移動しました`;
      const logged = appendLog(state.actionLog, state.logSeq, message);

      set({
        pieces: nextPieces,
        selectedPieceId: shouldAutoLockOnDrop ? null : pieceId,
        draggingPieceId: null,
        dragOriginSnapshot: null,
        dragOriginPiece: null,
        lastRawDragXZ: null,
        snapPreview: null,
        past: pushHistory(state.past, state.dragOriginSnapshot),
        future: [],
        statusMessage: message,
        actionLog: logged.logs,
        logSeq: logged.nextSeq,
      });
      return;
    }

    set({
      pieces: nextPieces,
      draggingPieceId: null,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
    });
  },

  rotatePiece: (direction, explicitPieceId) => {
    const state = get();
    const targetId =
      explicitPieceId ??
      state.draggingPieceId ??
      state.selectedPieceId ??
      state.getActiveGhostId();

    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece) return;
    if (!state.canInteractWithPiece(targetId)) return;

    const template = resolvePieceTemplate(state.pkg, piece.templateId);
    const stepDeg = template?.rotateStepDeg ?? 90;
    if (stepDeg <= 0) return;

    const nextRotationY = rotateAngleByStep(piece.rotationY, stepDeg, direction);
    const nextPieces = {
      ...state.pieces,
      [targetId]: {
        ...piece,
        rotationY: nextRotationY,
      },
    };

    const shouldPushHistory =
      state.draggingPieceId !== targetId && piece.ghost === null;

    set({
      pieces: nextPieces,
      selectedPieceId: targetId,
      past: shouldPushHistory
        ? pushHistory(state.past, createSnapshot(state.pieces, state.decks, state.scores))
        : state.past,
      future: shouldPushHistory ? [] : state.future,
    });
  },

  drawFromDeck: (deckId, slotId) => {
    const state = get();
    const deck = state.decks[deckId];
    if (!deck) return;

    if (deck.cardTemplateIds.length === 0) {
      set({ statusMessage: `${deck.label} は空です` });
      return;
    }

    let drawIndex = 0;
    let removedSlot: DeckTraySlot | undefined;

    if (deck.displayMode === "blind_tray" && deck.traySlots && deck.traySlots.length > 0) {
      if (slotId) {
        const idx = deck.traySlots.findIndex((s) => s.slotId === slotId);
        drawIndex = idx >= 0 ? idx : deck.traySlots.length - 1;
      } else {
        drawIndex = deck.traySlots.length - 1;
      }
      removedSlot = deck.traySlots[drawIndex];
    }

    const templateId = deck.cardTemplateIds[drawIndex];
    const template = resolvePieceTemplate(state.pkg, templateId);
    if (!template) return;

    const nextCardIds = [
      ...deck.cardTemplateIds.slice(0, drawIndex),
      ...deck.cardTemplateIds.slice(drawIndex + 1),
    ];
    const nextTraySlots = deck.traySlots
      ? [
          ...deck.traySlots.slice(0, drawIndex),
          ...deck.traySlots.slice(drawIndex + 1),
        ]
      : undefined;

    const nextDeck: DeckState = {
      ...deck,
      cardTemplateIds: nextCardIds,
      traySlots: nextTraySlots,
    };

    const isGhostDraw = deck.drawMode === "as_ghost" || Boolean(template.useGhostOnDraw);
    const targetSeat =
      state.pkg.seats.find((s) => s.id === state.viewerSeatId) ?? state.pkg.seats[0] ?? null;

    const squareGrid = state.pkg.snapSystems.find((s) => s.type === "square_grid");
    const cellSize = squareGrid?.type === "square_grid" ? squareGrid.cellSize : 2.0;
    const [spawnX, spawnZ] = isGhostDraw
      ? findNextSpawnPosition(state.pieces, cellSize)
      : targetSeat
        ? [targetSeat.handCenter[0], targetSeat.handCenter[2]]
        : [0, 0];

    const baseY = LAYER_Y.PIECE_SURFACE + template.size[1] / 2;
    const originPosition: Vec3 = [spawnX, baseY, spawnZ];
    const id = `piece-${state.pieceSeq}`;

    // Development cards drawn from a secret deck start face-down; resource supplies start face-up.
    const defaultFaceUp = isGhostDraw ? true : !deck.id.includes("dev");

    const drawnPiece: PieceState = {
      id,
      templateId,
      position: [...originPosition],
      rotationY: !isGhostDraw && targetSeat ? targetSeat.handRotationY : 0,
      zone: isGhostDraw ? "board" : targetSeat ? "hand" : "board",
      ownerSeatId: targetSeat?.id ?? null,
      faceUp: defaultFaceUp,
      locked: false,
      grabbedBy: null,
      ghost: isGhostDraw
        ? {
            byPlayerId: state.viewerSeatId ?? "spectator",
            shared: true,
            originZone: "deck",
            originDeckId: deck.id,
            originSlot: removedSlot ? { ...removedSlot } : undefined,
            originPosition,
          }
        : null,
    };

    let nextPieces: Record<string, PieceState> = {
      ...state.pieces,
      [id]: drawnPiece,
    };
    if (!isGhostDraw && targetSeat) {
      nextPieces = layoutHandCardsForSeat(nextPieces, state.pkg, targetSeat);
    }

    const preDrawSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const message = isGhostDraw
      ? `${template.label ?? "タイル"} を引きました（仮置き中・R/E/Qで回転・Enterで確定）`
      : `${targetSeat ? `${targetSeat.name}の手元へ ` : ""}${template.label ?? "カード"} を1枚引きました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      pieces: nextPieces,
      decks: {
        ...state.decks,
        [deck.id]: nextDeck,
      },
      selectedPieceId: id,
      pieceSeq: state.pieceSeq + 1,
      past: pushHistory(state.past, preDrawSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  shuffleDeck: (deckId) => {
    const state = get();
    const deck = state.decks[deckId];
    if (!deck || deck.cardTemplateIds.length === 0) return;

    const preShuffleSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const shuffledIds = shuffleArray(deck.cardTemplateIds);

    let nextTraySlots = deck.traySlots;
    let nextSlotSeq = state.slotSeq;

    if (deck.displayMode === "blind_tray") {
      const generated = generateTraySlots(
        shuffledIds.length,
        deck.traySize ?? [4.4, 10.6],
        state.slotSeq,
      );
      nextTraySlots = generated.slots;
      nextSlotSeq = generated.nextSeq;
    }

    const message = `${deck.label} を混ぜました（残り ${shuffledIds.length} 枚）`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      decks: {
        ...state.decks,
        [deck.id]: {
          ...deck,
          cardTemplateIds: shuffledIds,
          traySlots: nextTraySlots,
        },
      },
      slotSeq: nextSlotSeq,
      past: pushHistory(state.past, preShuffleSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  commitGhost: (explicitPieceId) => {
    const state = get();
    const targetId = explicitPieceId ?? state.getActiveGhostId();
    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece || !piece.ghost) return;

    const template = resolvePieceTemplate(state.pkg, piece.templateId);
    const shouldAutoLock = template?.autoLockOnCommit ?? true;

    const committed: PieceState = {
      ...piece,
      ghost: null,
      grabbedBy: null,
      zone: "board",
      locked: shouldAutoLock ? true : piece.locked,
    };

    const nextPieces = {
      ...state.pieces,
      [targetId]: committed,
    };

    const message = shouldAutoLock
      ? `${template?.label ?? "タイル"} を確定し、自動ロックしました`
      : `${template?.label ?? "パーツ"} の配置を確定しました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      pieces: nextPieces,
      selectedPieceId: shouldAutoLock ? null : targetId,
      draggingPieceId: state.draggingPieceId === targetId ? null : state.draggingPieceId,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      past: pushHistory(state.past, createSnapshot(state.pieces, state.decks, state.scores)),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  cancelGhost: (explicitPieceId) => {
    const state = get();
    const targetId = explicitPieceId ?? state.getActiveGhostId();
    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece || !piece.ghost) return;

    const template = resolvePieceTemplate(state.pkg, piece.templateId);
    const nextPieces = { ...state.pieces };
    const nextDecks = { ...state.decks };
    let nextSlotSeq = state.slotSeq;

    if (piece.ghost.originZone === "deck") {
      delete nextPieces[targetId];

      const originDeckId = piece.ghost.originDeckId;
      if (originDeckId && nextDecks[originDeckId]) {
        const deck = nextDecks[originDeckId];
        if (deck.displayMode === "blind_tray") {
          const restoredSlot: DeckTraySlot = piece.ghost.originSlot
            ? { ...piece.ghost.originSlot }
            : {
                slotId: `slot-${nextSlotSeq++}`,
                x: 0,
                z: 0,
                rotationY: 0,
                order: deck.traySlots?.length ?? 0,
              };
          nextDecks[originDeckId] = {
            ...deck,
            cardTemplateIds: [...deck.cardTemplateIds, piece.templateId],
            traySlots: [...(deck.traySlots ?? []), restoredSlot],
          };
        } else {
          nextDecks[originDeckId] = {
            ...deck,
            cardTemplateIds: [piece.templateId, ...deck.cardTemplateIds],
          };
        }
      }
    } else {
      nextPieces[targetId] = {
        ...piece,
        position: [...piece.ghost.originPosition],
        zone: piece.ghost.originZone,
        ghost: null,
        grabbedBy: null,
      };
    }

    const postCancelSnapshot: HistorySnapshot = {
      pieces: nextPieces,
      decks: nextDecks,
      scores: state.scores,
    };

    let nextPast = state.past;
    if (
      nextPast.length > 0 &&
      snapshotsEqual(nextPast[nextPast.length - 1], postCancelSnapshot)
    ) {
      nextPast = nextPast.slice(0, -1);
    }

    const message = `${template?.label ?? "タイル"} の仮置きを取り消し、元に戻しました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      pieces: nextPieces,
      decks: nextDecks,
      slotSeq: nextSlotSeq,
      selectedPieceId: state.selectedPieceId === targetId ? null : state.selectedPieceId,
      draggingPieceId: state.draggingPieceId === targetId ? null : state.draggingPieceId,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      past: nextPast,
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  toggleGhostShare: (explicitPieceId) => {
    const state = get();
    const targetId = explicitPieceId ?? state.getActiveGhostId();
    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece || !piece.ghost) return;

    const nextShared = !piece.ghost.shared;
    const nextPieces = {
      ...state.pieces,
      [targetId]: {
        ...piece,
        ghost: {
          ...piece.ghost,
          shared: nextShared,
        },
      },
    };
    const message = nextShared
      ? "仮置きを「全員に共有」に切り替えました"
      : "仮置きを「自分のみ表示（非公開）」に切り替えました";
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      pieces: nextPieces,
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  toggleCardFace: (explicitPieceId) => {
    const state = get();
    const targetId = explicitPieceId ?? state.selectedPieceId;
    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece) return;

    const template = resolvePieceTemplate(state.pkg, piece.templateId);
    if (!template || (!template.allowToggleVisibility && template.kind !== "card")) {
      return;
    }

    const nextFaceUp = !piece.faceUp;
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const nextPieces = {
      ...state.pieces,
      [targetId]: {
        ...piece,
        faceUp: nextFaceUp,
      },
    };

    const label = piece.customLabel || template.label || "カード";
    const message = nextFaceUp
      ? `${label} を表向き（全員へ公開）にしました`
      : `${label} を裏向き（非公開）にしました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      pieces: nextPieces,
      past: pushHistory(state.past, preSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  setViewerSeatId: (seatId) => {
    const state = get();
    const seatName = seatId
      ? (state.pkg.seats.find((s) => s.id === seatId)?.name ?? seatId)
      : "観戦席";
    const viewerActor = seatId ?? "spectator";
    const selected = state.selectedPieceId ? state.pieces[state.selectedPieceId] : null;
    const hideSelected =
      selected?.ghost && !selected.ghost.shared && selected.ghost.byPlayerId !== viewerActor;

    set({
      viewerSeatId: seatId,
      selectedPieceId: hideSelected ? null : state.selectedPieceId,
      statusMessage: `視点を「${seatName}」へ切り替えました`,
    });
  },

  spawnBlankPiece: ({ shape, color, label }) => {
    const state = get();
    const templateId = `blank-${shape}`;
    const template = resolvePieceTemplate(state.pkg, templateId);
    if (!template) return;

    const trimmedLabel = label.trim() || template.label || "ブランク";
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);

    const id = `piece-${state.pieceSeq}`;
    const jitterX = (Math.random() - 0.5) * 2.2;
    const jitterZ = (Math.random() - 0.5) * 2.2;
    const baseY = LAYER_Y.PIECE_SURFACE + template.size[1] / 2;

    const newPiece: PieceState = {
      id,
      templateId,
      customLabel: trimmedLabel,
      customColor: color,
      position: [jitterX, baseY, jitterZ],
      rotationY: 0,
      zone: "board",
      ownerSeatId: state.viewerSeatId,
      faceUp: true,
      locked: false,
      grabbedBy: null,
      ghost: null,
    };

    const message = `ブランク${shape === "card" ? "カード" : shape === "token" ? "チップ" : "駒"}「${trimmedLabel}」を発行しました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      pieces: {
        ...state.pieces,
        [id]: newPiece,
      },
      selectedPieceId: id,
      pieceSeq: state.pieceSeq + 1,
      past: pushHistory(state.past, preSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  addScoreEntry: (label, color) => {
    const state = get();
    const trimmed = label.trim();
    if (!trimmed) return;
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const entry: ScoreEntry = {
      id: `score-custom-${state.scoreSeq}`,
      label: trimmed,
      color: color ?? "#a8a29e",
      value: 0,
    };
    const message = `スコア項目「${trimmed}」を追加しました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      scores: [...state.scores, entry],
      scoreSeq: state.scoreSeq + 1,
      past: pushHistory(state.past, preSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  adjustScore: (scoreId, delta) => {
    const state = get();
    const target = state.scores.find((s) => s.id === scoreId);
    if (!target) return;
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const nextValue = target.value + delta;
    const nextScores = state.scores.map((s) =>
      s.id === scoreId ? { ...s, value: nextValue } : s,
    );
    const message = `${target.label}: ${delta >= 0 ? `+${delta}` : delta}（計 ${nextValue}）`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      scores: nextScores,
      past: pushHistory(state.past, preSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  setScoreValue: (scoreId, value) => {
    const state = get();
    if (!Number.isFinite(value)) return;
    const target = state.scores.find((s) => s.id === scoreId);
    if (!target || target.value === value) return;
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const nextScores = state.scores.map((s) =>
      s.id === scoreId ? { ...s, value } : s,
    );

    set({
      scores: nextScores,
      past: pushHistory(state.past, preSnapshot),
      future: [],
    });
  },

  removeScoreEntry: (scoreId) => {
    const state = get();
    const target = state.scores.find((s) => s.id === scoreId);
    if (!target) return;
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const message = `スコア項目「${target.label}」を削除しました`;
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      scores: state.scores.filter((s) => s.id !== scoreId),
      past: pushHistory(state.past, preSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  resetScores: () => {
    const state = get();
    if (state.scores.every((s) => s.value === 0)) return;
    const preSnapshot = createSnapshot(state.pieces, state.decks, state.scores);
    const message = "自由スコアメモをすべて 0 にリセットしました";
    const logged = appendLog(state.actionLog, state.logSeq, message);

    set({
      scores: state.scores.map((s) => ({ ...s, value: 0 })),
      past: pushHistory(state.past, preSnapshot),
      future: [],
      statusMessage: message,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  toggleRightPanel: () => {
    set((state) => ({ rightPanelOpen: !state.rightPanelOpen }));
  },

  setDiceCount: (count) => {
    set((state) => ({
      diceCount: count,
      diceValues: state.diceValues.slice(0, count),
      statusMessage: `ダイス設定を ${count}D6 に切り替えました`,
    }));
  },

  triggerDiceRoll: () => {
    set((state) => ({
      diceRollTick: state.diceRollTick + 1,
      diceRolling: true,
      statusMessage: `${state.diceCount}D6 ダイスを振っています...`,
    }));
  },

  finishDiceRoll: (values) => {
    const state = get();
    const sum = values.reduce((acc, v) => acc + v, 0);
    const label =
      values.length === 1
        ? `ダイス出目: ${values[0]}`
        : `ダイス出目: ${values.join(" + ")} = ${sum}`;
    const logged = appendLog(state.actionLog, state.logSeq, label);
    set({
      diceRolling: false,
      diceValues: values,
      statusMessage: label,
      actionLog: logged.logs,
      logSeq: logged.nextSeq,
    });
  },

  setGameSwitcherOpen: (open) => {
    set({ gameSwitcherOpen: open });
  },

  loadPackage: (nextPkg) => {
    preloadPackageTextures(nextPkg);
    const nextPieces = buildInitialPieces(nextPkg);
    const { decks: nextDecks, nextSlotSeq } = buildInitialDecks(nextPkg.decks, 1);
    const nextScores = buildInitialScores(nextPkg);
    const message = `「${nextPkg.name}」へ切り替えました`;

    set((state) => ({
      pkg: nextPkg,
      pieces: nextPieces,
      decks: nextDecks,
      scores: nextScores,
      viewerSeatId: nextPkg.seats[0]?.id ?? null,
      selectedPieceId: null,
      draggingPieceId: null,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      unlockMode: false,
      pieceSeq: Object.keys(nextPieces).length + 1,
      slotSeq: nextSlotSeq,
      scoreSeq: nextScores.length + 1,
      past: [],
      future: [],
      diceCount: nextPkg.dice.count >= 2 ? 2 : 1,
      diceRolling: false,
      diceValues: [],
      gameSwitcherOpen: false,
      cameraResetTick: state.cameraResetTick + 1,
      statusMessage: message,
      actionLog: [{ id: state.logSeq, text: message, time: nowTimeString() }],
      logSeq: state.logSeq + 1,
    }));
  },

  toggleUnlockMode: () => {
    set((state) => ({
      unlockMode: !state.unlockMode,
      statusMessage: !state.unlockMode
        ? "ロック解除モード ON（確定済みタイルを移動できます）"
        : "ロック解除モード OFF",
    }));
  },

  setModifier: (key, pressed) => {
    const state = get();
    if (state.modifiers[key] === pressed) return;
    const nextModifiers = { ...state.modifiers, [key]: pressed };
    set({ modifiers: nextModifiers });

    if (key === "shift" && state.draggingPieceId && state.lastRawDragXZ) {
      get().updateDragPosition(
        state.draggingPieceId,
        state.lastRawDragXZ[0],
        state.lastRawDragXZ[1],
      );
    }
  },

  requestCameraReset: () => {
    set((state) => ({
      cameraResetTick: state.cameraResetTick + 1,
      statusMessage: "カメラ視点をリセットしました",
    }));
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;

    const previous = state.past[state.past.length - 1];
    const nextPast = state.past.slice(0, -1);
    const nextFuture = [
      createSnapshot(state.pieces, state.decks, state.scores),
      ...state.future,
    ].slice(0, MAX_HISTORY);

    const restoredPieces = clonePieces(previous.pieces);
    const restoredDecks = cloneDecks(previous.decks);
    const restoredScores = cloneScores(previous.scores);
    const nextSelected =
      state.selectedPieceId &&
      restoredPieces[state.selectedPieceId] &&
      (!restoredPieces[state.selectedPieceId].locked || state.unlockMode || state.modifiers.alt)
        ? state.selectedPieceId
        : Object.values(restoredPieces).find((p) => p.ghost !== null)?.id ?? null;

    set({
      pieces: restoredPieces,
      decks: restoredDecks,
      scores: restoredScores,
      selectedPieceId: nextSelected,
      draggingPieceId: null,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      past: nextPast,
      future: nextFuture,
      statusMessage: "直前の操作を取り消しました (Undo)",
    });
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;

    const next = state.future[0];
    const nextFuture = state.future.slice(1);
    const nextPast = pushHistory(
      state.past,
      createSnapshot(state.pieces, state.decks, state.scores),
    );

    const restoredPieces = clonePieces(next.pieces);
    const restoredDecks = cloneDecks(next.decks);
    const restoredScores = cloneScores(next.scores);
    const nextSelected =
      Object.values(restoredPieces).find((p) => p.ghost !== null)?.id ?? null;

    set({
      pieces: restoredPieces,
      decks: restoredDecks,
      scores: restoredScores,
      selectedPieceId: nextSelected,
      draggingPieceId: null,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      past: nextPast,
      future: nextFuture,
      statusMessage: "操作をやり直しました (Redo)",
    });
  },
}));
