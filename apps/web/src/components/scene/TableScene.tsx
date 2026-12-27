import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { resolvePieceTemplate, useTableStore } from "../../store/tableStore";
import { PHASE3_GAME_PACKAGES } from "../../game-packages";
import { preloadPackageTextures } from "../../lib/preloadTextures";
import { assetUrl } from "../../lib/assetUrl";
import { CameraRig, DEFAULT_CAMERA_POSITION } from "./CameraRig";
import { DeskSurface, DeskSurfaceFallback } from "./DeskSurface";
import { DragController } from "./DragController";
import { TablePiece } from "./TablePiece";
import { DeckArea } from "./DeckArea";
import { DiceTray, DiceTrayFallback } from "./DiceTray";
import { HandAreas } from "./HandAreas";

// Preload all package textures and universal card back immediately so neither
// spawning pieces/cards nor switching games triggers a Suspense black-flash.
for (const entry of PHASE3_GAME_PACKAGES) {
  preloadPackageTextures(entry.pkg);
}
useTexture.preload(assetUrl("textures/card-back.svg"));

function SceneContents() {
  const pkg = useTableStore((s) => s.pkg);
  const pieces = useTableStore((s) => s.pieces);

  useEffect(() => {
    preloadPackageTextures(pkg);
  }, [pkg]);

  const span = Math.max(pkg.tableSize[0], pkg.tableSize[1]);
  const shadowHalf = Math.max(16, span * 0.62);
  const fogNear = Math.max(36, span * 1.45);
  const fogFar = Math.max(72, span * 2.5);

  return (
    <>
      <color attach="background" args={["#1c1917"]} />
      <fog attach="fog" args={["#1c1917", fogNear, fogFar]} />

      {/* Warm clubroom lighting with soft shadows scaled to table size */}
      <ambientLight intensity={0.48} color="#fff7ed" />
      <hemisphereLight args={["#fef3c7", "#292524", 0.55]} />
      <directionalLight
        position={[12, 24, 14]}
        intensity={1.35}
        color="#fffbeb"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={64}
        shadow-camera-left={-shadowHalf}
        shadow-camera-right={shadowHalf}
        shadow-camera-top={shadowHalf}
        shadow-camera-bottom={-shadowHalf}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      <CameraRig />
      <DragController />

      {/* Localized Suspense boundaries so loading one texture or Rapier WASM never blanks out the scene */}
      <Suspense fallback={<DeskSurfaceFallback />}>
        <DeskSurface />
      </Suspense>

      <HandAreas />
      <DeckArea />

      <Suspense fallback={<DiceTrayFallback />}>
        <DiceTray />
      </Suspense>

      {Object.values(pieces).map((piece) => {
        const template = resolvePieceTemplate(pkg, piece.templateId);
        if (!template) return null;
        return <TablePiece key={piece.id} piece={piece} template={template} />;
      })}
    </>
  );
}

export function TableScene() {
  const spacePressed = useTableStore((s) => s.modifiers.space);
  const isDragging = useTableStore((s) => s.draggingPieceId !== null);

  return (
    <div
      className={`h-full w-full ${
        isDragging ? "cursor-grabbing" : spacePressed ? "cursor-grab" : "cursor-default"
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={[1, 2]}
        camera={{
          position: [
            DEFAULT_CAMERA_POSITION.x,
            DEFAULT_CAMERA_POSITION.y,
            DEFAULT_CAMERA_POSITION.z,
          ],
          fov: 42,
          near: 0.5,
          far: 160,
        }}
      >
        <SceneContents />
      </Canvas>
    </div>
  );
}
