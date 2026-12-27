import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { GamePackage } from "@takuba/shared";
import { useTableStore } from "../../store/tableStore";
import { PHASE1_SANDBOX_PACKAGE } from "../../game-packages/phase1Sandbox";
import { assetUrl } from "../../lib/assetUrl";
import { CameraRig, DEFAULT_CAMERA_POSITION } from "./CameraRig";
import { DeskSurface, DeskSurfaceFallback } from "./DeskSurface";
import { DragController } from "./DragController";
import { TablePiece } from "./TablePiece";

function collectPackageTextureUrls(pkg: GamePackage): string[] {
  const urls = new Set<string>();
  if (pkg.boardTexture) {
    urls.add(assetUrl(pkg.boardTexture));
  }
  for (const template of Object.values(pkg.templates)) {
    if (template.frontTexture) {
      urls.add(assetUrl(template.frontTexture));
    }
    if (template.backTexture) {
      urls.add(assetUrl(template.backTexture));
    }
  }
  return Array.from(urls);
}

function preloadPackageTextures(pkg: GamePackage) {
  for (const url of collectPackageTextureUrls(pkg)) {
    useTexture.preload(url);
  }
}

// Kick off preloading immediately on module evaluation so newly spawned tiles
// never trigger an unexpected texture suspension flash.
preloadPackageTextures(PHASE1_SANDBOX_PACKAGE);

function SceneContents() {
  const pkg = useTableStore((s) => s.pkg);
  const pieces = useTableStore((s) => s.pieces);

  useEffect(() => {
    preloadPackageTextures(pkg);
  }, [pkg]);

  return (
    <>
      <color attach="background" args={["#1c1917"]} />
      <fog attach="fog" args={["#1c1917", 26, 48]} />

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
        shadow-camera-far={42}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      <CameraRig />
      <DragController />

      {/* Localized Suspense boundaries so loading one texture never blanks out the scene */}
      <Suspense fallback={<DeskSurfaceFallback />}>
        <DeskSurface />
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
