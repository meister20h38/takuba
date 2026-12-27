import { Suspense, useEffect, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { PieceState, PieceTemplate } from "@takuba/shared";
import { useTableStore } from "../../store/tableStore";
import { assetUrl } from "../../lib/assetUrl";
import { dragOffsetRef, intersectTabletopFromClientXY } from "./dragPlane";
import { LAYER_Y } from "./sceneLayers";

interface TablePieceProps {
  piece: PieceState;
  template: PieceTemplate;
}

function TileBlockFallback({
  template,
  isGhost,
}: {
  template: PieceTemplate;
  isGhost: boolean;
}) {
  const [w, h, d] = template.size;
  return (
    <mesh castShadow receiveShadow={!isGhost}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial
        color={template.color ?? "#c4a478"}
        roughness={0.78}
        transparent={isGhost}
        opacity={isGhost ? 0.72 : 1}
      />
    </mesh>
  );
}

function TileBlockMesh({
  template,
  isGhost,
  isHovered,
  isSelected,
  showUnlockHighlight,
}: {
  template: PieceTemplate;
  isGhost: boolean;
  isHovered: boolean;
  isSelected: boolean;
  showUnlockHighlight: boolean;
}) {
  const [w, h, d] = template.size;
  const texturePath = assetUrl(template.frontTexture ?? "textures/tile-road-straight.svg");
  const topTexture = useTexture(texturePath);

  useEffect(() => {
    topTexture.colorSpace = THREE.SRGBColorSpace;
    topTexture.anisotropy = 4;
    topTexture.needsUpdate = true;
  }, [topTexture]);

  const opacity = isGhost ? 0.72 : 1;
  const sideColor = isGhost ? "#93c5fd" : "#b8905e";
  const emissive = isGhost
    ? "#38bdf8"
    : isSelected
      ? "#f59e0b"
      : showUnlockHighlight
        ? "#f97316"
        : isHovered
          ? "#fde68a"
          : "#000000";
  const emissiveIntensity = isGhost
    ? 0.18
    : isSelected
      ? 0.22
      : showUnlockHighlight
        ? 0.14
        : isHovered
          ? 0.12
          : 0;

  return (
    <group>
      <mesh castShadow receiveShadow={!isGhost}>
        <boxGeometry args={[w, h, d]} />
        {/* BoxGeometry material order: +x, -x, +y (top), -y (bottom), +z, -z */}
        <meshStandardMaterial
          attach="material-0"
          color={sideColor}
          roughness={0.78}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-1"
          color={sideColor}
          roughness={0.78}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-2"
          map={topTexture}
          roughness={0.72}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-3"
          color="#9b7748"
          roughness={0.85}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-4"
          color={sideColor}
          roughness={0.78}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-5"
          color={sideColor}
          roughness={0.78}
          transparent={isGhost}
          opacity={opacity}
        />
      </mesh>

      {/* Subtle glowing frame cleanly above the tile top face */}
      {(isGhost || isSelected || showUnlockHighlight) && (
        <mesh position={[0, h / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
          <ringGeometry args={[w * Math.SQRT2 * 0.485, w * Math.SQRT2 * 0.525, 4]} />
          <meshBasicMaterial
            color={isGhost ? "#38bdf8" : showUnlockHighlight ? "#fb923c" : "#fbbf24"}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
      )}
    </group>
  );
}

function WoodenPieceMesh({
  template,
  isGhost,
  isHovered,
  isSelected,
}: {
  template: PieceTemplate;
  isGhost: boolean;
  isHovered: boolean;
  isSelected: boolean;
}) {
  const [w, h] = template.size;
  const color = template.color ?? "#d97706";
  const opacity = isGhost ? 0.68 : 1;
  const emissive = isSelected ? "#fbbf24" : isHovered ? "#ffffff" : "#000000";
  const emissiveIntensity = isSelected ? 0.25 : isHovered ? 0.12 : 0;

  if (template.mesh === "cylinder") {
    return (
      <group>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[w * 0.46, w * 0.52, h, 20]} />
          <meshStandardMaterial
            color={color}
            roughness={0.55}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={isGhost}
            opacity={opacity}
          />
        </mesh>
        {isSelected && (
          <mesh position={[0, -h / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[w * 0.58, w * 0.68, 24]} />
            <meshBasicMaterial
              color="#fbbf24"
              side={THREE.DoubleSide}
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-2}
              polygonOffsetUnits={-2}
            />
          </mesh>
        )}
      </group>
    );
  }

  // Low-poly wooden pawn silhouette (base + tapered body + spherical head)
  return (
    <group>
      <mesh position={[0, -h * 0.38, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[w * 0.48, w * 0.54, h * 0.22, 18]} />
        <meshStandardMaterial
          color={color}
          roughness={0.52}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, -h * 0.02, 0]} castShadow receiveShadow>
        <coneGeometry args={[w * 0.42, h * 0.58, 18]} />
        <meshStandardMaterial
          color={color}
          roughness={0.52}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, h * 0.32, 0]} castShadow receiveShadow>
        <sphereGeometry args={[w * 0.3, 16, 14]} />
        <meshStandardMaterial
          color={color}
          roughness={0.48}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
      </mesh>
      {isSelected && (
        <mesh position={[0, -h / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[w * 0.58, w * 0.68, 24]} />
          <meshBasicMaterial
            color="#fbbf24"
            side={THREE.DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
      )}
    </group>
  );
}

export function TablePiece({ piece, template }: TablePieceProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const { camera, gl } = useThree();
  const draggingPieceId = useTableStore((s) => s.draggingPieceId);
  const selectedPieceId = useTableStore((s) => s.selectedPieceId);
  const unlockMode = useTableStore((s) => s.unlockMode);
  const altPressed = useTableStore((s) => s.modifiers.alt);
  const spacePressed = useTableStore((s) => s.modifiers.space);
  const startDrag = useTableStore((s) => s.startDrag);

  const isGhost = piece.ghost !== null;
  const isDragging = draggingPieceId === piece.id;
  const isSelected = selectedPieceId === piece.id;
  const isUnlockActive = unlockMode || altPressed;
  const canInteract = !piece.locked || isUnlockActive;
  const showUnlockHighlight = piece.locked && isUnlockActive;

  useEffect(() => {
    if (!hovered) return;
    if (spacePressed) {
      document.body.style.cursor = "grab";
    } else if (isDragging) {
      document.body.style.cursor = "grabbing";
    } else if (canInteract) {
      document.body.style.cursor = "grab";
    } else {
      document.body.style.cursor = "default";
    }
    return () => {
      document.body.style.cursor = "default";
    };
  }, [hovered, canInteract, isDragging, spacePressed]);

  // Smooth magnetic snap & lift/rotation animation (no rigid-body physics).
  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // Pure visual surface elevation: if a pawn/meeple rests over a committed tile,
    // stand cleanly on top of the tile's top surface instead of clipping into it.
    let supportSurfaceOffset = 0;
    if (template.kind !== "tile") {
      const { pieces: allPieces, pkg } = useTableStore.getState();
      for (const other of Object.values(allPieces)) {
        if (other.id === piece.id || other.ghost !== null) continue;
        const otherTpl = pkg.templates[other.templateId];
        if (!otherTpl || otherTpl.kind !== "tile") continue;
        const halfW = otherTpl.size[0] / 2;
        const halfD = otherTpl.size[2] / 2;
        if (
          Math.abs(piece.position[0] - other.position[0]) <= halfW &&
          Math.abs(piece.position[2] - other.position[2]) <= halfD
        ) {
          supportSurfaceOffset = Math.max(supportSurfaceOffset, otherTpl.size[1]);
        }
      }
    }

    const baseY = LAYER_Y.PIECE_SURFACE + supportSurfaceOffset + template.size[1] / 2;
    const targetY = isDragging
      ? baseY + LAYER_Y.DRAG_LIFT_OFFSET
      : isGhost
        ? baseY + LAYER_Y.GHOST_FLOAT_OFFSET
        : baseY;

    const posAlpha = 1 - Math.exp(-24 * delta);
    const rotAlpha = 1 - Math.exp(-20 * delta);

    group.position.x = THREE.MathUtils.lerp(group.position.x, piece.position[0], posAlpha);
    group.position.y = THREE.MathUtils.lerp(group.position.y, targetY, posAlpha);
    group.position.z = THREE.MathUtils.lerp(group.position.z, piece.position[2], posAlpha);
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, piece.rotationY, rotAlpha);
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    // Only respond to left mouse button, and never interfere with Space+Left pan or right-drag orbit.
    if (e.button !== 0 || spacePressed) return;
    // Locked pieces are completely transparent to normal left-click/drag raycasts.
    if (!canInteract) return;

    e.stopPropagation();

    const hit = intersectTabletopFromClientXY(
      e.nativeEvent.clientX,
      e.nativeEvent.clientY,
      gl.domElement,
      camera,
    );
    if (hit) {
      dragOffsetRef.x = piece.position[0] - hit[0];
      dragOffsetRef.z = piece.position[2] - hit[1];
    } else {
      dragOffsetRef.x = 0;
      dragOffsetRef.z = 0;
    }

    startDrag(piece.id);
  };

  return (
    <group
      ref={groupRef}
      position={[piece.position[0], piece.position[1], piece.position[2]]}
      rotation={[0, piece.rotationY, 0]}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        if (!canInteract) return;
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => {
        setHovered(false);
      }}
    >
      {template.kind === "tile" ? (
        <Suspense fallback={<TileBlockFallback template={template} isGhost={isGhost} />}>
          <TileBlockMesh
            template={template}
            isGhost={isGhost}
            isHovered={hovered && canInteract}
            isSelected={isSelected}
            showUnlockHighlight={showUnlockHighlight}
          />
        </Suspense>
      ) : (
        <WoodenPieceMesh
          template={template}
          isGhost={isGhost}
          isHovered={hovered && canInteract}
          isSelected={isSelected}
        />
      )}
    </group>
  );
}
