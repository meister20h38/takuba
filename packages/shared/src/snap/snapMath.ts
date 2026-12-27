import type { SnapSystemDef, SnapTargetKind, SquareGridSnapDef } from "../types/package";

export interface SnapResult {
  x: number;
  z: number;
  snapped: boolean;
  snapSystemId?: string;
  targetKind?: SnapTargetKind;
  rotationY?: number;
  gridCoord?: [number, number];
}

export interface ComputeSnapOptions {
  x: number;
  z: number;
  snapSystems: SnapSystemDef[];
  allowedTargets?: SnapTargetKind[];
  bypassSnap?: boolean;
}

export function snapToSquareGrid(
  x: number,
  z: number,
  def: SquareGridSnapDef,
): SnapResult & { distance: number } {
  const [ox, oz] = def.origin;
  const gx = Math.round((x - ox) / def.cellSize);
  const gz = Math.round((z - oz) / def.cellSize);
  const cx = ox + gx * def.cellSize;
  const cz = oz + gz * def.cellSize;
  const distance = Math.hypot(x - cx, z - cz);

  if (distance <= def.snapRadius) {
    return {
      x: cx,
      z: cz,
      snapped: true,
      snapSystemId: def.id,
      targetKind: "cell",
      gridCoord: [gx, gz],
      distance,
    };
  }

  return {
    x,
    z,
    snapped: false,
    distance,
  };
}

/**
 * Compute nearest snap point on the XZ tabletop plane.
 * Phase 1 implements `square_grid`. When `bypassSnap` is true (e.g. Shift held),
 * returns the raw coordinates immediately without snapping.
 */
export function computeSnap(options: ComputeSnapOptions): SnapResult {
  const { x, z, snapSystems, allowedTargets, bypassSnap } = options;

  if (bypassSnap || snapSystems.length === 0) {
    return { x, z, snapped: false };
  }

  let best: (SnapResult & { distance: number }) | null = null;

  for (const system of snapSystems) {
    if (system.type === "square_grid") {
      if (allowedTargets && allowedTargets.length > 0 && !allowedTargets.includes("cell")) {
        continue;
      }
      const candidate = snapToSquareGrid(x, z, system);
      if (candidate.snapped && (best === null || candidate.distance < best.distance)) {
        best = candidate;
      }
    }
    // `node_list` (Phase 2) and `hex_grid` (Phase 3) will be added in their respective phases.
  }

  if (best) {
    const { distance: _distance, ...result } = best;
    return result;
  }

  return { x, z, snapped: false };
}

/**
 * Rotate a Y-axis angle (in radians) by `stepDeg` degrees.
 * In Three.js right-handed Y-up coordinates (viewed from above):
 * - clockwise (`direction === "cw"`) decreases rotationY
 * - counter-clockwise (`direction === "ccw"`) increases rotationY
 */
export function rotateAngleByStep(
  currentRad: number,
  stepDeg: number,
  direction: "cw" | "ccw",
): number {
  if (stepDeg <= 0) {
    return currentRad;
  }
  const stepRad = (stepDeg * Math.PI) / 180;
  const delta = direction === "cw" ? -stepRad : stepRad;
  return currentRad + delta;
}
