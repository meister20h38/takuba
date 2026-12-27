import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useTableStore } from "../../store/tableStore";
import { LAYER_Y } from "./sceneLayers";

const HAND_MAT_W = 8.0;
const HAND_MAT_D = 2.6;

/**
 * Renders each seat's 3D hand area on the tabletop so players can see
 * every seat's face-up / face-down cards directly in 3D space.
 */
export function HandAreas() {
  const pkg = useTableStore((s) => s.pkg);
  const pieces = useTableStore((s) => s.pieces);
  const viewerSeatId = useTableStore((s) => s.viewerSeatId);

  // Show prominent 3D hand mats when the package uses cards or any card exists in hand
  const hasCardSupport =
    Object.values(pkg.templates).some((t) => t.kind === "card") ||
    Object.values(pieces).some((p) => p.zone === "hand");

  if (!hasCardSupport || pkg.seats.length === 0) {
    return null;
  }

  return (
    <group>
      {pkg.seats.map((seat) => {
        const isViewerSeat = seat.id === viewerSeatId;
        const handCount = Object.values(pieces).filter(
          (p) => p.zone === "hand" && p.ownerSeatId === seat.id && p.ghost === null,
        ).length;

        return (
          <group
            key={seat.id}
            position={[seat.handCenter[0], LAYER_Y.BOARD_MAT + 0.004, seat.handCenter[2]]}
            rotation={[0, seat.handRotationY, 0]}
          >
            {/* Recessed felt hand mat */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[HAND_MAT_W, HAND_MAT_D]} />
              <meshStandardMaterial
                color={isViewerSeat ? "#254035" : "#1f332b"}
                roughness={0.94}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>

            {/* Colored seat accent strip along the outer edge */}
            <mesh
              position={[0, 0.002, HAND_MAT_D / 2 - 0.1]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[HAND_MAT_W - 0.16, 0.18]} />
              <meshBasicMaterial
                color={seat.color}
                transparent
                opacity={isViewerSeat ? 0.95 : 0.72}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
                polygonOffsetUnits={-2}
              />
            </mesh>

            {/* Active viewer golden border highlight */}
            {isViewerSeat && (
              <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[HAND_MAT_W + 0.14, HAND_MAT_D + 0.14]} />
                <meshBasicMaterial
                  color="#fbbf24"
                  transparent
                  opacity={0.14}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* Compact seat nameplate */}
            <Html
              position={[0, 0.12, HAND_MAT_D / 2 + 0.42]}
              center
              distanceFactor={18}
              zIndexRange={[8, 0]}
            >
              <div
                className={`pointer-events-none flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-semibold shadow ${
                  isViewerSeat
                    ? "border-amber-400/80 bg-stone-900/95 text-amber-200"
                    : "border-stone-700/80 bg-stone-900/85 text-stone-300"
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: seat.color }}
                />
                <span>{seat.name}</span>
                <span className="text-[10px] text-stone-400">({handCount}枚)</span>
                {isViewerSeat && (
                  <span className="rounded bg-amber-500/20 px-1 text-[9px] text-amber-300">
                    視点中
                  </span>
                )}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
