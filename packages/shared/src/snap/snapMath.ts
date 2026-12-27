import type {
  NodeListSnapDef,
  SnapSystemDef,
  SnapTargetKind,
  SquareGridSnapDef,
} from "../types/package";

export interface SnapResult {
  x: number;
  z: number;
  snapped: boolean;
  snapSystemId?: string;
  targetKind?: SnapTargetKind;
  rotationY?: number;
  gridCoord?: [number, number];
  nodeId?: string;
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

export function snapToNodeList(
  x: number,
  z: number,
  def: NodeListSnapDef,
): SnapResult & { distance: number } {
  let nearestNode: NodeListSnapDef["nodes"][number] | null = null;
  let minDistance = Number.POSITIVE_INFINITY;

  for (const node of def.nodes) {
    const distance = Math.hypot(x - node.x, z - node.z);
    if (distance < minDistance) {
      minDistance = distance;
      nearestNode = node;
    }
  }

  if (nearestNode && minDistance <= def.snapRadius) {
    return {
      x: nearestNode.x,
      z: nearestNode.z,
      snapped: true,
      snapSystemId: def.id,
      targetKind: "node",
      nodeId: nearestNode.id,
      distance: minDistance,
    };
  }

  return {
    x,
    z,
    snapped: false,
    distance: minDistance,
  };
}

/**
 * Compute nearest snap point on the XZ tabletop plane.
 * Supports `square_grid` (Phase 1) and `node_list` (Phase 2).
 * When `bypassSnap` is true (e.g. Shift held), returns the raw coordinates immediately.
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
    } else if (system.type === "node_list") {
      if (allowedTargets && allowedTargets.length > 0 && !allowedTargets.includes("node")) {
        continue;
      }
      const candidate = snapToNodeList(x, z, system);
      if (candidate.snapped && (best === null || candidate.distance < best.distance)) {
        best = candidate;
      }
    }
    // `hex_grid` will be added in Phase 3.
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
