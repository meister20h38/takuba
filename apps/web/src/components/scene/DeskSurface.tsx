import { useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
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

      {/* Raised wooden rim rails: bottom face strictly at LAYER_Y.DESK_SLAB_TOP (no coplanar overlap with slab walls) */}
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
        <meshStandardMaterial
          color="#2b4c3f"
          roughness={0.92}
          metalness={0.02}
        />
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

  // Build crisp subtle square grid lines matching the package's `square_grid` definition.
  const gridGeometry = useMemo(() => {
    const sq = pkg.snapSystems.find((s) => s.type === "square_grid");
    const cellSize = sq?.type === "square_grid" ? sq.cellSize : 2.0;
    const [ox, oz] = sq?.type === "square_grid" ? sq.origin : [0, 0];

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
  }, [pkg.snapSystems, tableW, tableD]);

  useEffect(() => {
    return () => {
      gridGeometry.dispose();
    };
  }, [gridGeometry]);

  const squareGrid = pkg.snapSystems.find((s) => s.type === "square_grid");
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
        <meshStandardMaterial
          map={matTexture}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Subtle square grid helper lines (strictly between BOARD_MAT and PIECE_SURFACE) */}
      <lineSegments geometry={gridGeometry}>
        <lineBasicMaterial color="#b7d3c2" transparent opacity={0.22} depthWrite={false} />
      </lineSegments>

      {/* Magnetic snap preview reticle on the table while dragging */}
      {draggingPieceId && snapPreview && (
        <group position={[snapPreview.x, 0, snapPreview.z]}>
          {snapPreview.snapped ? (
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
