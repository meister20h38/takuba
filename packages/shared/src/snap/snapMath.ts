import type {
  HexGridSnapDef,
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
  /** Optional current rotationY (radians) used to pick the closest equivalent edge orientation */
  currentRotationY?: number;
}

const SQRT3 = Math.sqrt(3);

/**
 * Converts pointy-top axial hex coordinates `(q, r)` to world `[x, z]` coordinates.
 */
export function hexAxialToWorld(
  q: number,
  r: number,
  radius: number,
  origin: [number, number] = [0, 0],
): [number, number] {
  const [ox, oz] = origin;
  const x = ox + radius * SQRT3 * (q + r / 2);
  const z = oz + radius * 1.5 * r;
  return [x, z];
}

function roundAxial(qf: number, rf: number): [number, number] {
  const sf = -qf - rf;
  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);

  const dq = Math.abs(rq - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(rs - sf);

  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }
  return [rq, rr];
}

/**
 * Picks the equivalent edge orientation (`baseAngle + k * PI`) closest to `currentRad`
 * so road pieces snap cleanly to 0° / 60° / 120° edges without unnecessary 180° flips.
 */
function nearestSymmetricAngle(baseAngle: number, currentRad?: number): number {
  if (currentRad === undefined) {
    return baseAngle;
  }
  const k = Math.round((currentRad - baseAngle) / Math.PI);
  return baseAngle + k * Math.PI;
}

const HEX_NEIGHBOR_OFFSETS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
];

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
 * Pointy-top hex grid snap supporting `center`, `vertex`, and `edge` targets.
 * For `edge` targets, also computes `rotationY` aligned to the hex edge direction (0° / 60° / 120°).
 */
export function snapToHexGrid(
  x: number,
  z: number,
  def: HexGridSnapDef,
  allowedTargets?: SnapTargetKind[],
  currentRotationY?: number,
): SnapResult & { distance: number } {
  const [ox, oz] = def.origin;
  const R = def.radius;

  const allowCenter =
    def.targets.includes("center") &&
    (!allowedTargets || allowedTargets.length === 0 || allowedTargets.includes("center"));
  const allowVertex =
    def.targets.includes("vertex") &&
    (!allowedTargets || allowedTargets.length === 0 || allowedTargets.includes("vertex"));
  const allowEdge =
    def.targets.includes("edge") &&
    (!allowedTargets || allowedTargets.length === 0 || allowedTargets.includes("edge"));

  if (!allowCenter && !allowVertex && !allowEdge) {
    return { x, z, snapped: false, distance: Number.POSITIVE_INFINITY };
  }

  // Convert world XZ to fractional axial (qf, rf), then inspect the nearest hex and its 6 neighbors.
  const dx = x - ox;
  const dz = z - oz;
  const rf = ((2 / 3) * dz) / R;
  const qf = ((SQRT3 / 3) * dx - (1 / 3) * dz) / R;
  const [q0, r0] = roundAxial(qf, rf);

  let best: (SnapResult & { distance: number }) | null = null;

  const consider = (
    cx: number,
    cz: number,
    targetKind: "center" | "vertex" | "edge",
    gridCoord: [number, number],
    rotationY?: number,
  ) => {
    const distance = Math.hypot(x - cx, z - cz);
    if (distance <= def.snapRadius && (best === null || distance < best.distance)) {
      best = {
        x: cx,
        z: cz,
        snapped: true,
        snapSystemId: def.id,
        targetKind,
        gridCoord,
        rotationY,
        distance,
      };
    }
  };

  for (const [dq, dr] of HEX_NEIGHBOR_OFFSETS) {
    const q = q0 + dq;
    const r = r0 + dr;
    const [hx, hz] = hexAxialToWorld(q, r, R, def.origin);

    if (allowCenter) {
      consider(hx, hz, "center", [q, r]);
    }

    if (allowVertex || allowEdge) {
      const corners: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        corners.push([hx + R * Math.cos(angle), hz + R * Math.sin(angle)]);
      }

      if (allowVertex) {
        for (const [vx, vz] of corners) {
          consider(vx, vz, "vertex", [q, r]);
        }
      }

      if (allowEdge) {
        for (let i = 0; i < 6; i++) {
          const [ax, az] = corners[i];
          const [bx, bz] = corners[(i + 1) % 6];
          const ex = (ax + bx) / 2;
          const ez = (az + bz) / 2;
          // In Three.js Y-up coordinates, local +X rotated by theta points to (cos theta, -sin theta).
          const edgeAngle = Math.atan2(-(bz - az), bx - ax);
          const snappedRot = nearestSymmetricAngle(edgeAngle, currentRotationY);
          consider(ex, ez, "edge", [q, r], snappedRot);
        }
      }
    }
  }

  return best ?? { x, z, snapped: false, distance: Number.POSITIVE_INFINITY };
}

/**
 * Compute nearest snap point on the XZ tabletop plane.
 * Supports `square_grid` (Phase 1), `node_list` (Phase 2), and `hex_grid` (Phase 3).
 * When `bypassSnap` is true (e.g. Shift held), returns the raw coordinates immediately.
 */
export function computeSnap(options: ComputeSnapOptions): SnapResult {
  const { x, z, snapSystems, allowedTargets, bypassSnap, currentRotationY } = options;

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
    } else if (system.type === "hex_grid") {
      const candidate = snapToHexGrid(x, z, system, allowedTargets, currentRotationY);
      if (candidate.snapped && (best === null || candidate.distance < best.distance)) {
        best = candidate;
      }
    }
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
