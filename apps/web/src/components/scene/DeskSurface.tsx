import { useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { NodeListSnapDef } from "@takuba/shared";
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
      {/* Connecting track guide lines */}
      {def.paths && def.paths.length > 0 && (
        <lineSegments geometry={pathGeometry}>
          <lineBasicMaterial color="#e7dec8" transparent opacity={0.42} depthWrite={false} />
        </lineSegments>
      )}

      {/* Circular color-coded node spaces */}
      {def.nodes.map((node) => {
        const isSpecial = node.kind === "start" || node.kind === "goal" || node.kind === "home";
        const radius = node.kind === "goal" && node.id === "goal-center" ? 0.56 : isSpecial ? 0.42 : 0.36;
        const fillColor = node.color ?? "#e7dec8";
        return (
          <group key={node.id} position={[node.x, LAYER_Y.GRID_LINES + 0.002, node.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[radius, 24]} />
              <meshBasicMaterial
                color={fillColor}
                transparent
                opacity={node.kind === "home" ? 0.35 : 0.82}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
            <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[radius * 0.86, radius * 1.04, 24]} />
              <meshBasicMaterial
                color={node.kind === "track" ? "#6b5e4c" : "#fef3c7"}
                transparent
                opacity={0.8}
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

      {/* Node-list board spaces & connecting paths (rendered for Ludo, etc.) */}
      {nodeListSystems.map((sys) => (
        <NodeListOverlay key={sys.id} def={sys} />
      ))}

      {/* Magnetic snap preview reticle on the table while dragging */}
      {draggingPieceId && snapPreview && (
        <group position={[snapPreview.x, 0, snapPreview.z]}>
          {snapPreview.snapped && snapPreview.targetKind === "node" ? (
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
              position={[0, LAYER_Y.SNAP_PREVIEW_RING, 0]}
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
