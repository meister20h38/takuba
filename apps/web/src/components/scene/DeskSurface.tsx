import { useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import {
  hexAxialToWorld,
  type HexGridSnapDef,
  type NodeListSnapDef,
} from "@takuba/shared";
import { useTableStore } from "../../store/tableStore";
import { assetUrl } from "../../lib/assetUrl";
import { LAYER_Y } from "./sceneLayers";

function WoodenDeskFrame({ tableW, tableD }: { tableW: number; tableD: number }) {
  const slabHeight = 0.7;
  const railHeight = 0.24;

  return (
    <group>
      {/* Outer wooden desk slab: top face at LAYER_Y.DESK_SLAB_TOP (0.0), offset back in depth */}
      <mesh
        position={[0, LAYER_Y.DESK_SLAB_TOP - slabHeight / 2, 0]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[tableW + 1.4, slabHeight, tableD + 1.4]} />
        <meshStandardMaterial
          color="#6e472b"
          roughness={0.78}
          metalness={0.05}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>

      {/* Raised wooden rim rails: bottom face strictly at LAYER_Y.DESK_SLAB_TOP */}
      <mesh
        position={[0, LAYER_Y.DESK_SLAB_TOP + railHeight / 2, -(tableD / 2 + 0.35)]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[tableW + 1.4, railHeight, 0.7]} />
        <meshStandardMaterial color="#855736" roughness={0.72} />
      </mesh>
      <mesh
        position={[0, LAYER_Y.DESK_SLAB_TOP + railHeight / 2, tableD / 2 + 0.35]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[tableW + 1.4, railHeight, 0.7]} />
        <meshStandardMaterial color="#855736" roughness={0.72} />
      </mesh>
      <mesh
        position={[-(tableW / 2 + 0.35), LAYER_Y.DESK_SLAB_TOP + railHeight / 2, 0]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[0.7, railHeight, tableD]} />
        <meshStandardMaterial color="#855736" roughness={0.72} />
      </mesh>
      <mesh
        position={[tableW / 2 + 0.35, LAYER_Y.DESK_SLAB_TOP + railHeight / 2, 0]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[0.7, railHeight, tableD]} />
        <meshStandardMaterial color="#855736" roughness={0.72} />
      </mesh>
    </group>
  );
}

function NodeListOverlay({ def }: { def: NodeListSnapDef }) {
  const pathGeometry = useMemo(() => {
    const nodeMap = new Map(def.nodes.map((n) => [n.id, n]));
    const vertices: number[] = [];

    for (const seq of def.paths ?? []) {
      for (let i = 0; i < seq.length - 1; i++) {
        const a = nodeMap.get(seq[i]);
        const b = nodeMap.get(seq[i + 1]);
        if (!a || !b) continue;
        vertices.push(a.x, LAYER_Y.GRID_LINES, a.z, b.x, LAYER_Y.GRID_LINES, b.z);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    return geometry;
  }, [def]);

  useEffect(() => {
    return () => {
      pathGeometry.dispose();
    };
  }, [pathGeometry]);

  return (
    <group>
      {def.paths && def.paths.length > 0 && (
        <lineSegments geometry={pathGeometry}>
          <lineBasicMaterial color="#e7dec8" transparent opacity={0.42} depthWrite={false} />
        </lineSegments>
      )}

      {def.nodes.map((node) => {
        const isFinishPocket = node.id.startsWith("finish-");
        const isSpecial = node.kind === "start" || node.kind === "goal" || node.kind === "home";
        const radius = isFinishPocket ? 0.34 : isSpecial ? 0.41 : 0.36;
        const fillColor = node.color ?? "#e7dec8";
        return (
          <group key={node.id} position={[node.x, LAYER_Y.GRID_LINES + 0.002, node.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[radius, 24]} />
              <meshBasicMaterial
                color={fillColor}
                transparent
                opacity={node.kind === "home" ? 0.36 : isFinishPocket ? 0.92 : 0.82}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
            <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[radius * 0.84, radius * 1.04, 24]} />
              <meshBasicMaterial
                color={isFinishPocket ? "#fde68a" : node.kind === "track" ? "#6b5e4c" : "#fef3c7"}
                transparent
                opacity={0.85}
                side={THREE.DoubleSide}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
                polygonOffsetUnits={-2}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function HexGridOverlay({ def }: { def: HexGridSnapDef }) {
  const { edgeGeometry, uniqueVertices } = useMemo(() => {
    const coords = def.hexCoords ?? [];
    const R = def.radius;
    const edgeVerts: number[] = [];
    const vertexMap = new Map<string, [number, number]>();

    for (const [q, r] of coords) {
      const [hx, hz] = hexAxialToWorld(q, r, R, def.origin);
      const corners: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        const vx = hx + R * Math.cos(angle);
        const vz = hz + R * Math.sin(angle);
        corners.push([vx, vz]);
        const key = `${Math.round(vx * 20)},${Math.round(vz * 20)}`;
        if (!vertexMap.has(key)) {
          vertexMap.set(key, [vx, vz]);
        }
      }
      for (let i = 0; i < 6; i++) {
        const [ax, az] = corners[i];
        const [bx, bz] = corners[(i + 1) % 6];
        edgeVerts.push(ax, LAYER_Y.GRID_LINES + 0.145, az, bx, LAYER_Y.GRID_LINES + 0.145, bz);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(edgeVerts, 3));
    return {
      edgeGeometry: geometry,
      uniqueVertices: Array.from(vertexMap.values()),
    };
  }, [def]);

  useEffect(() => {
    return () => {
      edgeGeometry.dispose();
    };
  }, [edgeGeometry]);

  if (!def.hexCoords || def.hexCoords.length === 0) return null;

  return (
    <group>
      {/* Subtle coastline / hex edge guides resting cleanly over tile borders */}
      <lineSegments geometry={edgeGeometry}>
        <lineBasicMaterial color="#f5e6c8" transparent opacity={0.35} depthWrite={false} />
      </lineSegments>

      {/* Subtle vertex dots indicating settlement/city snap corners */}
      {uniqueVertices.map(([vx, vz], idx) => (
        <mesh
          key={idx}
          position={[vx, LAYER_Y.GRID_LINES + 0.147, vz]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[0.09, 12]} />
          <meshBasicMaterial
            color="#fef3c7"
            transparent
            opacity={0.42}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Fallback rendered only while the initial board mat texture loads,
 * keeping the desk visible without flashing black.
 */
export function DeskSurfaceFallback() {
  const [tableW, tableD] = useTableStore((s) => s.pkg.tableSize);

  return (
    <group>
      <WoodenDeskFrame tableW={tableW} tableD={tableD} />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, LAYER_Y.BOARD_MAT, 0]}
        receiveShadow
      >
        <planeGeometry args={[tableW, tableD]} />
        <meshStandardMaterial color="#2b4c3f" roughness={0.92} metalness={0.02} />
      </mesh>
    </group>
  );
}

export function DeskSurface() {
  const pkg = useTableStore((s) => s.pkg);
  const snapPreview = useTableStore((s) => s.snapPreview);
  const draggingPieceId = useTableStore((s) => s.draggingPieceId);
  const selectPiece = useTableStore((s) => s.selectPiece);
  const spacePressed = useTableStore((s) => s.modifiers.space);

  const [tableW, tableD] = pkg.tableSize;
  const matPath = assetUrl(pkg.boardTexture ?? "textures/board-mat.svg");
  const matTexture = useTexture(matPath);

  useEffect(() => {
    matTexture.wrapS = THREE.ClampToEdgeWrapping;
    matTexture.wrapT = THREE.ClampToEdgeWrapping;
    matTexture.repeat.set(1, 1);
    matTexture.colorSpace = THREE.SRGBColorSpace;
    matTexture.needsUpdate = true;
  }, [matTexture]);

  const squareGrid = pkg.snapSystems.find((s) => s.type === "square_grid");
  const nodeListSystems = pkg.snapSystems.filter(
    (s): s is NodeListSnapDef => s.type === "node_list",
  );
  const hexGridSystems = pkg.snapSystems.filter(
    (s): s is HexGridSnapDef => s.type === "hex_grid",
  );

  // Build square grid lines ONLY when the active package defines a `square_grid`.
  const gridGeometry = useMemo(() => {
    if (!squareGrid || squareGrid.type !== "square_grid") return null;

    const cellSize = squareGrid.cellSize;
    const [ox, oz] = squareGrid.origin;
    const halfCols = Math.floor((tableW - 2.4) / (2 * cellSize));
    const halfRows = Math.floor((tableD - 2.4) / (2 * cellSize));
    const minX = ox - (halfCols + 0.5) * cellSize;
    const maxX = ox + (halfCols + 0.5) * cellSize;
    const minZ = oz - (halfRows + 0.5) * cellSize;
    const maxZ = oz + (halfRows + 0.5) * cellSize;

    const vertices: number[] = [];
    for (let i = -halfCols; i <= halfCols + 1; i++) {
      const x = ox + (i - 0.5) * cellSize;
      vertices.push(x, LAYER_Y.GRID_LINES, minZ, x, LAYER_Y.GRID_LINES, maxZ);
    }
    for (let j = -halfRows; j <= halfRows + 1; j++) {
      const z = oz + (j - 0.5) * cellSize;
      vertices.push(minX, LAYER_Y.GRID_LINES, z, maxX, LAYER_Y.GRID_LINES, z);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    return geometry;
  }, [squareGrid, tableW, tableD]);

  useEffect(() => {
    return () => {
      gridGeometry?.dispose();
    };
  }, [gridGeometry]);

  const cellSize = squareGrid?.type === "square_grid" ? squareGrid.cellSize : 2.0;
  const hexRadius = hexGridSystems[0]?.radius ?? 2.0;

  return (
    <group>
      <WoodenDeskFrame tableW={tableW} tableD={tableD} />

      {/* Playmat tabletop surface (clearly separated above DESK_SLAB_TOP) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, LAYER_Y.BOARD_MAT, 0]}
        receiveShadow
        onPointerDown={(e) => {
          if (e.button === 0 && !spacePressed && !draggingPieceId) {
            selectPiece(null);
          }
        }}
      >
        <planeGeometry args={[tableW, tableD]} />
        <meshStandardMaterial map={matTexture} roughness={0.92} metalness={0.02} />
      </mesh>

      {/* Square grid helper lines (rendered only when package uses `square_grid`) */}
      {gridGeometry && (
        <lineSegments geometry={gridGeometry}>
          <lineBasicMaterial color="#b7d3c2" transparent opacity={0.22} depthWrite={false} />
        </lineSegments>
      )}

      {/* Node-list board spaces & connecting paths (Ludo) */}
      {nodeListSystems.map((sys) => (
        <NodeListOverlay key={sys.id} def={sys} />
      ))}

      {/* Hex grid border & vertex snap guides (Catan) */}
      {hexGridSystems.map((sys) => (
        <HexGridOverlay key={sys.id} def={sys} />
      ))}

      {/* Magnetic snap preview reticle on the table while dragging */}
      {draggingPieceId && snapPreview && (
        <group position={[snapPreview.x, 0, snapPreview.z]}>
          {snapPreview.snapped && snapPreview.targetKind === "edge" ? (
            <group
              position={[0, LAYER_Y.SNAP_PREVIEW_RING + 0.15, 0]}
              rotation={[0, snapPreview.rotationY ?? 0, 0]}
            >
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.32, 0.34]} />
                <meshBasicMaterial
                  color="#fbbf24"
                  transparent
                  opacity={0.78}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            </group>
          ) : snapPreview.snapped && snapPreview.targetKind === "vertex" ? (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, LAYER_Y.SNAP_PREVIEW_RING + 0.15, 0]}
            >
              <ringGeometry args={[0.26, 0.4, 24]} />
              <meshBasicMaterial
                color="#fbbf24"
                transparent
                opacity={0.95}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          ) : snapPreview.snapped && snapPreview.targetKind === "center" ? (
            <mesh
              rotation={[-Math.PI / 2, 0, Math.PI / 6]}
              position={[0, LAYER_Y.SNAP_PREVIEW_RING + 0.15, 0]}
            >
              <ringGeometry args={[hexRadius * 0.44, hexRadius * 0.54, 6]} />
              <meshBasicMaterial
                color="#fbbf24"
                transparent
                opacity={0.9}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          ) : snapPreview.snapped && snapPreview.targetKind === "node" ? (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, LAYER_Y.SNAP_PREVIEW_RING, 0]}
            >
              <ringGeometry args={[0.42, 0.54, 28]} />
              <meshBasicMaterial
                color="#fbbf24"
                transparent
                opacity={0.92}
                side={THREE.DoubleSide}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
                polygonOffsetUnits={-2}
              />
            </mesh>
          ) : snapPreview.snapped ? (
            <>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, LAYER_Y.SNAP_PREVIEW_FILL, 0]}
              >
                <planeGeometry args={[cellSize * 0.96, cellSize * 0.96]} />
                <meshBasicMaterial
                  color="#fbbf24"
                  transparent
                  opacity={0.14}
                  depthWrite={false}
                  polygonOffset
                  polygonOffsetFactor={-1}
                  polygonOffsetUnits={-1}
                />
              </mesh>
              <mesh
                rotation={[-Math.PI / 2, 0, Math.PI / 4]}
                position={[0, LAYER_Y.SNAP_PREVIEW_RING, 0]}
              >
                <ringGeometry
                  args={[cellSize * Math.SQRT2 * 0.46, cellSize * Math.SQRT2 * 0.5, 4]}
                />
                <meshBasicMaterial
                  color="#fbbf24"
                  transparent
                  opacity={0.85}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                  polygonOffset
                  polygonOffsetFactor={-2}
                  polygonOffsetUnits={-2}
                />
              </mesh>
            </>
          ) : (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, LAYER_Y.SNAP_PREVIEW_RING + 0.15, 0]}
            >
              <ringGeometry args={[0.26, 0.34, 24]} />
              <meshBasicMaterial
                color="#38bdf8"
                transparent
                opacity={0.8}
                side={THREE.DoubleSide}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
                polygonOffsetUnits={-2}
              />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
