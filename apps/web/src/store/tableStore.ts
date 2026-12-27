import { create } from "zustand";
import {
  computeSnap,
  rotateAngleByStep,
  type GamePackage,
  type PieceState,
  type Vec3,
} from "@takuba/shared";
import { PHASE1_SANDBOX_PACKAGE, TILE_TEMPLATE_IDS } from "../game-packages/phase1Sandbox";
import { LAYER_Y } from "../components/scene/sceneLayers";

const MAX_HISTORY = 50;
const LOCAL_PLAYER_ID = "local-player";

export interface ModifierKeys {
  shift: boolean;
  alt: boolean;
  space: boolean;
}

export interface SnapPreview {
  x: number;
  z: number;
  snapped: boolean;
}

interface TableStoreState {
  pkg: GamePackage;
  pieces: Record<string, PieceState>;
  selectedPieceId: string | null;
  draggingPieceId: string | null;
  dragOriginSnapshot: Record<string, PieceState> | null;
  dragOriginPiece: PieceState | null;
  lastRawDragXZ: [number, number] | null;
  snapPreview: SnapPreview | null;
  unlockMode: boolean;
  modifiers: ModifierKeys;
  cameraResetTick: number;
  nextTileCursor: number;
  pieceSeq: number;
  past: Array<Record<string, PieceState>>;
  future: Array<Record<string, PieceState>>;
  statusMessage: string | null;

  canInteractWithPiece: (pieceId: string) => boolean;
  getActiveGhostId: () => string | null;

  selectPiece: (pieceId: string | null) => void;
  startDrag: (pieceId: string) => boolean;
  updateDragPosition: (pieceId: string, rawX: number, rawZ: number) => void;
  endDrag: (pieceId: string) => void;
  rotatePiece: (direction: "cw" | "ccw", pieceId?: string) => void;

  spawnGhostTile: (templateId?: string) => void;
  commitGhost: (pieceId?: string) => void;
  cancelGhost: (pieceId?: string) => void;

  toggleUnlockMode: () => void;
  setModifier: (key: keyof ModifierKeys, pressed: boolean) => void;
  requestCameraReset: () => void;

  undo: () => void;
  redo: () => void;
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

function pushHistory(
  past: Array<Record<string, PieceState>>,
  snapshot: Record<string, PieceState>,
): Array<Record<string, PieceState>> {
  const next = [...past, clonePieces(snapshot)];
  if (next.length > MAX_HISTORY) {
    return next.slice(next.length - MAX_HISTORY);
  }
  return next;
}

function buildInitialPieces(pkg: GamePackage): Record<string, PieceState> {
  const pieces: Record<string, PieceState> = {};
  pkg.initialPieces.forEach((init, index) => {
    const id = `piece-${index + 1}`;
    const tpl = pkg.templates[init.templateId];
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
  return pieces;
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
    [2, 2],
    [-2, 0],
    [0, -2],
    [2, -2],
    [-2, 2],
    [-2, -2],
    [4, 0],
    [0, 4],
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

function piecesEqual(
  a: Record<string, PieceState>,
  b: Record<string, PieceState>,
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const pa = a[key];
    const pb = b[key];
    if (!pb) return false;
    if (
      pa.templateId !== pb.templateId ||
      pa.locked !== pb.locked ||
      pa.zone !== pb.zone ||
      Math.abs(pa.rotationY - pb.rotationY) > 1e-5 ||
      Math.abs(pa.position[0] - pb.position[0]) > 1e-5 ||
      Math.abs(pa.position[1] - pb.position[1]) > 1e-5 ||
      Math.abs(pa.position[2] - pb.position[2]) > 1e-5 ||
      Boolean(pa.ghost) !== Boolean(pb.ghost)
    ) {
      return false;
    }
  }
  return true;
}

const initialPieces = buildInitialPieces(PHASE1_SANDBOX_PACKAGE);

export const useTableStore = create<TableStoreState>((set, get) => ({
  pkg: PHASE1_SANDBOX_PACKAGE,
  pieces: initialPieces,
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
  nextTileCursor: 0,
  pieceSeq: Object.keys(initialPieces).length + 1,
  past: [],
  future: [],
  statusMessage: null,

  canInteractWithPiece: (pieceId) => {
    const state = get();
    const piece = state.pieces[pieceId];
    if (!piece) return false;
    if (!piece.locked) return true;
    return state.unlockMode || state.modifiers.alt;
  },

  getActiveGhostId: () => {
    const state = get();
    if (state.selectedPieceId && state.pieces[state.selectedPieceId]?.ghost) {
      return state.selectedPieceId;
    }
    const found = Object.values(state.pieces).find((p) => p.ghost !== null);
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

    const snapshot = clonePieces(state.pieces);
    const originPiece = clonePiece(piece);
    const nextPieces = {
      ...state.pieces,
      [pieceId]: {
        ...piece,
        grabbedBy: LOCAL_PLAYER_ID,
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

    const template = state.pkg.templates[piece.templateId];
    const [clampedX, clampedZ] = clampToTable(rawX, rawZ, state.pkg.tableSize);

    const snap = computeSnap({
      x: clampedX,
      z: clampedZ,
      snapSystems: state.pkg.snapSystems,
      allowedTargets: template?.snapTargets,
      bypassSnap: state.modifiers.shift,
    });

    const [finalX, finalZ] = clampToTable(snap.x, snap.z, state.pkg.tableSize);
    const baseY = template ? LAYER_Y.PIECE_SURFACE + template.size[1] / 2 : piece.position[1];

    set({
      pieces: {
        ...state.pieces,
        [pieceId]: {
          ...piece,
          position: [finalX, baseY, finalZ],
        },
      },
      lastRawDragXZ: [rawX, rawZ],
      snapPreview: {
        x: finalX,
        z: finalZ,
        snapped: snap.snapped,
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

    const releasedPiece: PieceState = {
      ...piece,
      grabbedBy: null,
      zone: piece.ghost ? piece.zone : "board",
      // Locked pieces moved via Alt or unlockMode stay locked automatically upon release.
      locked: piece.locked,
    };

    const nextPieces = {
      ...state.pieces,
      [pieceId]: releasedPiece,
    };

    const origin = state.dragOriginPiece;
    const movedOrRotated =
      origin !== null &&
      (Math.hypot(
        releasedPiece.position[0] - origin.position[0],
        releasedPiece.position[2] - origin.position[2],
      ) > 1e-4 ||
        Math.abs(releasedPiece.rotationY - origin.rotationY) > 1e-4);

    if (releasedPiece.ghost === null && movedOrRotated && state.dragOriginSnapshot) {
      const label = state.pkg.templates[releasedPiece.templateId]?.label ?? "パーツ";
      set({
        pieces: nextPieces,
        draggingPieceId: null,
        dragOriginSnapshot: null,
        dragOriginPiece: null,
        lastRawDragXZ: null,
        snapPreview: null,
        past: pushHistory(state.past, state.dragOriginSnapshot),
        future: [],
        statusMessage: releasedPiece.locked
          ? `${label} を移動し、再ロックしました`
          : `${label} を移動しました`,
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

    const template = state.pkg.templates[piece.templateId];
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

    // Push undo entry when rotating a settled non-ghost piece outside an active drag.
    const shouldPushHistory =
      state.draggingPieceId !== targetId && piece.ghost === null;

    set({
      pieces: nextPieces,
      selectedPieceId: targetId,
      past: shouldPushHistory ? pushHistory(state.past, state.pieces) : state.past,
      future: shouldPushHistory ? [] : state.future,
    });
  },

  spawnGhostTile: (explicitTemplateId) => {
    const state = get();
    const templateId =
      explicitTemplateId ??
      TILE_TEMPLATE_IDS[state.nextTileCursor % TILE_TEMPLATE_IDS.length];
    const template = state.pkg.templates[templateId];
    if (!template) return;

    const squareGrid = state.pkg.snapSystems.find((s) => s.type === "square_grid");
    const cellSize = squareGrid?.type === "square_grid" ? squareGrid.cellSize : 2.0;
    const [spawnX, spawnZ] = findNextSpawnPosition(state.pieces, cellSize);
    const baseY = LAYER_Y.PIECE_SURFACE + template.size[1] / 2;
    const originPosition: Vec3 = [spawnX, baseY, spawnZ];

    const id = `piece-${state.pieceSeq}`;
    const newGhost: PieceState = {
      id,
      templateId,
      position: [...originPosition],
      rotationY: 0,
      zone: "board",
      ownerSeatId: "red",
      faceUp: true,
      locked: false,
      grabbedBy: null,
      ghost: {
        byPlayerId: LOCAL_PLAYER_ID,
        shared: true,
        originZone: "deck",
        originPosition,
      },
    };

    set({
      pieces: {
        ...state.pieces,
        [id]: newGhost,
      },
      selectedPieceId: id,
      nextTileCursor: state.nextTileCursor + 1,
      pieceSeq: state.pieceSeq + 1,
      past: pushHistory(state.past, state.pieces),
      future: [],
      statusMessage: `${template.label ?? "タイル"} を仮置き生成しました（R/E/Qで回転・Enterで確定）`,
    });
  },

  commitGhost: (explicitPieceId) => {
    const state = get();
    const targetId = explicitPieceId ?? state.getActiveGhostId();
    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece || !piece.ghost) return;

    const template = state.pkg.templates[piece.templateId];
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

    set({
      pieces: nextPieces,
      selectedPieceId: shouldAutoLock ? null : targetId,
      draggingPieceId: state.draggingPieceId === targetId ? null : state.draggingPieceId,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      past: pushHistory(state.past, state.pieces),
      future: [],
      statusMessage: shouldAutoLock
        ? `${template?.label ?? "タイル"} を確定し、自動ロックしました`
        : `${template?.label ?? "パーツ"} の配置を確定しました`,
    });
  },

  cancelGhost: (explicitPieceId) => {
    const state = get();
    const targetId = explicitPieceId ?? state.getActiveGhostId();
    if (!targetId) return;
    const piece = state.pieces[targetId];
    if (!piece || !piece.ghost) return;

    const template = state.pkg.templates[piece.templateId];
    const nextPieces = { ...state.pieces };

    if (piece.ghost.originZone === "deck") {
      delete nextPieces[targetId];
    } else {
      nextPieces[targetId] = {
        ...piece,
        position: [...piece.ghost.originPosition],
        zone: piece.ghost.originZone,
        ghost: null,
        grabbedBy: null,
      };
    }

    // If the most recent undo snapshot matches the post-cancel state (e.g. spawn -> cancel),
    // pop it so Undo does not require an extra no-op step.
    let nextPast = state.past;
    if (nextPast.length > 0 && piecesEqual(nextPast[nextPast.length - 1], nextPieces)) {
      nextPast = nextPast.slice(0, -1);
    }

    set({
      pieces: nextPieces,
      selectedPieceId: state.selectedPieceId === targetId ? null : state.selectedPieceId,
      draggingPieceId: state.draggingPieceId === targetId ? null : state.draggingPieceId,
      dragOriginSnapshot: null,
      dragOriginPiece: null,
      lastRawDragXZ: null,
      snapPreview: null,
      past: nextPast,
      statusMessage: `${template?.label ?? "タイル"} の仮置きをキャンセルしました`,
    });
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

    // Re-evaluate snap immediately if Shift toggles mid-drag.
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
    const nextFuture = [clonePieces(state.pieces), ...state.future].slice(0, MAX_HISTORY);

    const restoredPieces = clonePieces(previous);
    const nextSelected =
      state.selectedPieceId &&
      restoredPieces[state.selectedPieceId] &&
      (!restoredPieces[state.selectedPieceId].locked || state.unlockMode || state.modifiers.alt)
        ? state.selectedPieceId
        : Object.values(restoredPieces).find((p) => p.ghost !== null)?.id ?? null;

    set({
      pieces: restoredPieces,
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
    const nextPast = pushHistory(state.past, state.pieces);

    const restoredPieces = clonePieces(next);
    const nextSelected =
      Object.values(restoredPieces).find((p) => p.ghost !== null)?.id ?? null;

    set({
      pieces: restoredPieces,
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
