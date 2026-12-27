import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { useTableStore } from "../../store/tableStore";
import { PHASE2_GAME_PACKAGES } from "../../game-packages";
import { preloadPackageTextures } from "../../lib/preloadTextures";
import { CameraRig, DEFAULT_CAMERA_POSITION } from "./CameraRig";
import { DeskSurface, DeskSurfaceFallback } from "./DeskSurface";
import { DragController } from "./DragController";
import { TablePiece } from "./TablePiece";
import { DeckArea } from "./DeckArea";
import { DiceTray, DiceTrayFallback } from "./DiceTray";

// Preload all available package textures immediately so neither spawning tiles
// nor switching games causes a Suspense black-flash.
for (const entry of PHASE2_GAME_PACKAGES) {
  preloadPackageTextures(entry.pkg);
}

function SceneContents() {
  const pkg = useTableStore((s) => s.pkg);
  const pieces = useTableStore((s) => s.pieces);

  useEffect(() => {
    preloadPackageTextures(pkg);
  }, [pkg]);

  return (
    <>
      <color attach="background" args={["#1c1917"]} />
      <fog attach="fog" args={["#1c1917", 28, 52]} />

      {/* Warm clubroom lighting with soft shadows */}
      <ambientLight intensity={0.48} color="#fff7ed" />
      <hemisphereLight args={["#fef3c7", "#292524", 0.55]} />
      <directionalLight
        position={[9, 18, 10]}
        intensity={1.35}
        color="#fffbeb"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={44}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      <CameraRig />
      <DragController />

      {/* Localized Suspense boundaries so loading one texture or Rapier WASM never blanks out the scene */}
      <Suspense fallback={<DeskSurfaceFallback />}>
        <DeskSurface />
      </Suspense>

      <DeckArea />

      <Suspense fallback={<DiceTrayFallback />}>
        <DiceTray />
      </Suspense>

      {Object.values(pieces).map((piece) => {
        const template = pkg.templates[piece.templateId];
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
          far: 100,
        }}
      >
        <SceneContents />
      </Canvas>
    </div>
  );
}
