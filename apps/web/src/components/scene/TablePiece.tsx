import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { PieceState, PieceTemplate } from "@takuba/shared";
import { resolvePieceTemplate, useTableStore } from "../../store/tableStore";
import { assetUrl } from "../../lib/assetUrl";
import { dragOffsetRef, intersectTabletopFromClientXY } from "./dragPlane";
import { LAYER_Y } from "./sceneLayers";

interface TablePieceProps {
  piece: PieceState;
  template: PieceTemplate;
}

function createCardFaceTexture(
  label: string,
  color: string,
  ownerPrivateHint: boolean,
): THREE.CanvasTexture {
  const w = 256;
  const h = 356;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Card background
    ctx.fillStyle = ownerPrivateHint ? "#292524" : "#fafaf9";
    ctx.fillRect(0, 0, w, h);

    // Colored header/frame
    ctx.fillStyle = color;
    ctx.fillRect(14, 14, w - 28, h - 28);

    // Inner readable panel
    ctx.fillStyle = ownerPrivateHint ? "rgba(28, 25, 23, 0.84)" : "rgba(255, 255, 255, 0.92)";
    ctx.fillRect(26, 54, w - 52, h - 108);

    // Accent badge
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(w / 2, 128, 34, 0, Math.PI * 2);
    ctx.fill();

    // Label text (auto-wrapped / scaled cleanly)
    ctx.fillStyle = ownerPrivateHint ? "#fef3c7" : "#1c1917";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = label.length > 7 ? 24 : 32;
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(label.slice(0, 14), w / 2, 212, w - 72);

    // Bottom status banner
    ctx.fillStyle = ownerPrivateHint ? "#f59e0b" : "rgba(255,255,255,0.85)";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText(ownerPrivateHint ? "🔒 非公開（自分のみ）" : "公開（表）", w / 2, h - 32);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createTokenTexture(label: string, bgColor: string, isHotNumber: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = isHotNumber ? "#dc2626" : "#57534e";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 108, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isHotNumber ? "#dc2626" : "#1c1917";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = label.length <= 2 ? 104 : label.length <= 5 ? 52 : 34;
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(label.slice(0, 10), size / 2, size / 2 + 4, 180);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function TileBlockFallback({
  template,
  isGhost,
}: {
  template: PieceTemplate;
  isGhost: boolean;
}) {
  const [w, h, d] = template.size;
  if (template.mesh === "hex") {
    const r = w / 2;
    return (
      <mesh castShadow receiveShadow={!isGhost}>
        <cylinderGeometry args={[r * 0.97, r * 0.97, h, 6]} />
        <meshStandardMaterial
          color={template.color ?? "#c4a478"}
          roughness={0.78}
          transparent={isGhost}
          opacity={isGhost ? 0.72 : 1}
        />
      </mesh>
    );
  }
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

function HexTileMesh({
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
  const [w, h] = template.size;
  const radius = (w / 2) * 0.97;
  const texturePath = assetUrl(template.frontTexture ?? "textures/hex-desert.svg");
  const topTexture = useTexture(texturePath);

  useEffect(() => {
    topTexture.colorSpace = THREE.SRGBColorSpace;
    topTexture.anisotropy = 4;
    topTexture.needsUpdate = true;
  }, [topTexture]);

  const opacity = isGhost ? 0.72 : 1;
  const sideColor = isGhost ? "#93c5fd" : "#9c7c54";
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
      {/* CylinderGeometry material indices: 0 = side, 1 = top cap, 2 = bottom cap */}
      <mesh castShadow receiveShadow={!isGhost}>
        <cylinderGeometry args={[radius, radius, h, 6]} />
        <meshStandardMaterial
          attach="material-0"
          color={sideColor}
          roughness={0.8}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-1"
          map={topTexture}
          roughness={0.76}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial
          attach="material-2"
          color="#7d603d"
          roughness={0.85}
          transparent={isGhost}
          opacity={opacity}
        />
      </mesh>

      {(isGhost || isSelected || showUnlockHighlight) && (
        <mesh position={[0, h / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 6]}>
          <ringGeometry args={[radius * 0.92, radius * 1.0, 6]} />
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

function CardMesh({
  piece,
  template,
  isGhost,
  isHovered,
  isSelected,
  viewerSeatId,
}: {
  piece: PieceState;
  template: PieceTemplate;
  isGhost: boolean;
  isHovered: boolean;
  isSelected: boolean;
  viewerSeatId: string | null;
}) {
  const [w, h, d] = template.size;
  const backPath = assetUrl(template.backTexture ?? "textures/card-back.svg");
  const backTexture = useTexture(backPath);

  useEffect(() => {
    backTexture.colorSpace = THREE.SRGBColorSpace;
    backTexture.anisotropy = 4;
    backTexture.needsUpdate = true;
  }, [backTexture]);

  const isOwner = viewerSeatId !== null && piece.ownerSeatId === viewerSeatId;
  // Face-down cards are hidden from everyone except their owner
  const showBackOnly = !piece.faceUp && !isOwner;
  const ownerPrivateHint = !piece.faceUp && isOwner;

  const displayLabel = piece.customLabel || template.label || "カード";
  const displayColor = piece.customColor || template.color || "#52525b";

  const frontTexture = useMemo(
    () => createCardFaceTexture(displayLabel, displayColor, ownerPrivateHint),
    [displayLabel, displayColor, ownerPrivateHint],
  );

  useEffect(() => {
    return () => {
      frontTexture.dispose();
    };
  }, [frontTexture]);

  const topMap = showBackOnly ? backTexture : frontTexture;
  const opacity = isGhost ? 0.72 : 1;
  const emissive = isSelected
    ? "#f59e0b"
    : ownerPrivateHint
      ? "#38bdf8"
      : isHovered
        ? "#fde68a"
        : "#000000";
  const emissiveIntensity = isSelected
    ? 0.28
    : ownerPrivateHint
      ? 0.14
      : isHovered
        ? 0.14
        : 0;

  return (
    <group>
      <mesh castShadow receiveShadow={!isGhost}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial attach="material-0" color="#e7e5e4" roughness={0.65} transparent={isGhost} opacity={opacity} />
        <meshStandardMaterial attach="material-1" color="#e7e5e4" roughness={0.65} transparent={isGhost} opacity={opacity} />
        <meshStandardMaterial
          attach="material-2"
          map={topMap}
          roughness={0.58}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial attach="material-3" map={backTexture} roughness={0.65} transparent={isGhost} opacity={opacity} />
        <meshStandardMaterial attach="material-4" color="#e7e5e4" roughness={0.65} transparent={isGhost} opacity={opacity} />
        <meshStandardMaterial attach="material-5" color="#e7e5e4" roughness={0.65} transparent={isGhost} opacity={opacity} />
      </mesh>

      {isSelected && (
        <mesh position={[0, h / 2 + 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w + 0.14, d + 0.14]} />
          <meshBasicMaterial
            color="#fbbf24"
            transparent
            opacity={0.32}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

function TokenDiskMesh({
  piece,
  template,
  isGhost,
  isHovered,
  isSelected,
  showUnlockHighlight,
}: {
  piece: PieceState;
  template: PieceTemplate;
  isGhost: boolean;
  isHovered: boolean;
  isSelected: boolean;
  showUnlockHighlight: boolean;
}) {
  const [w, h] = template.size;
  const label = piece.customLabel || template.label || "";
  const color = piece.customColor || template.color || "#f5ebd6";
  const isHotNumber = template.id === "chit-6" || template.id === "chit-8";

  const topTexture = useMemo(
    () => createTokenTexture(label, color, isHotNumber),
    [label, color, isHotNumber],
  );

  useEffect(() => {
    return () => {
      topTexture.dispose();
    };
  }, [topTexture]);

  const opacity = isGhost ? 0.7 : 1;
  const emissive = isSelected
    ? "#fbbf24"
    : showUnlockHighlight
      ? "#f97316"
      : isHovered
        ? "#ffffff"
        : "#000000";
  const emissiveIntensity = isSelected ? 0.25 : showUnlockHighlight ? 0.16 : isHovered ? 0.12 : 0;

  return (
    <group>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[w * 0.5, w * 0.52, h, 24]} />
        <meshStandardMaterial attach="material-0" color={color} roughness={0.62} transparent={isGhost} opacity={opacity} />
        <meshStandardMaterial
          attach="material-1"
          map={topTexture}
          roughness={0.58}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          transparent={isGhost}
          opacity={opacity}
        />
        <meshStandardMaterial attach="material-2" color={color} roughness={0.7} transparent={isGhost} opacity={opacity} />
      </mesh>
      {isSelected && (
        <mesh position={[0, h / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[w * 0.52, w * 0.62, 24]} />
          <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function WoodenPieceMesh({
  piece,
  template,
  isGhost,
  isHovered,
  isSelected,
  showUnlockHighlight,
}: {
  piece: PieceState;
  template: PieceTemplate;
  isGhost: boolean;
  isHovered: boolean;
  isSelected: boolean;
  showUnlockHighlight: boolean;
}) {
  const [w, h, d] = template.size;
  const color = piece.customColor || template.color || "#d97706";
  const opacity = isGhost ? 0.68 : 1;
  const emissive = isSelected
    ? "#fbbf24"
    : showUnlockHighlight
      ? "#f97316"
      : isHovered
        ? "#ffffff"
        : "#000000";
  const emissiveIntensity = isSelected ? 0.25 : showUnlockHighlight ? 0.18 : isHovered ? 0.12 : 0;

  // Catan road bar (elongated box along local +X so edge angle snap aligns it cleanly)
  if (template.mesh === "box" && template.id.startsWith("road-")) {
    return (
      <group>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={color}
            roughness={0.52}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={isGhost}
            opacity={opacity}
          />
        </mesh>
        {isSelected && (
          <mesh position={[0, h / 2 + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[w + 0.14, d + 0.14]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.45} depthWrite={false} />
          </mesh>
        )}
      </group>
    );
  }

  // Catan settlement (low-poly wooden house silhouette)
  if (template.mesh === "box" && template.id.startsWith("settlement-")) {
    return (
      <group>
        <mesh position={[0, -h * 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h * 0.68, d]} />
          <meshStandardMaterial
            color={color}
            roughness={0.52}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={isGhost}
            opacity={opacity}
          />
        </mesh>
        <mesh position={[0, h * 0.34, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
          <coneGeometry args={[w * 0.72, h * 0.44, 4]} />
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
            <ringGeometry args={[w * 0.68, w * 0.82, 24]} />
            <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        )}
      </group>
    );
  }

  // Catan city (stepped wooden tower) or generic cylinder piece
  if (template.mesh === "cylinder") {
    return (
      <group>
        <mesh position={[0, -h * 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[w * 1.05, h * 0.56, w * 0.8]} />
          <meshStandardMaterial
            color={color}
            roughness={0.52}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={isGhost}
            opacity={opacity}
          />
        </mesh>
        <mesh position={[w * 0.2, h * 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[w * 0.52, h * 0.56, w * 0.74]} />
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
            <ringGeometry args={[w * 0.65, w * 0.78, 24]} />
            <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} depthWrite={false} />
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
      {piece.customLabel && (
        <Html position={[0, h * 0.72, 0]} center distanceFactor={16} zIndexRange={[8, 0]}>
          <span className="pointer-events-none whitespace-nowrap rounded bg-stone-900/90 px-1.5 py-0.5 text-[10px] font-semibold text-stone-100 shadow">
            {piece.customLabel}
          </span>
        </Html>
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
  const viewerSeatId = useTableStore((s) => s.viewerSeatId);
  const startDrag = useTableStore((s) => s.startDrag);

  const isGhost = piece.ghost !== null;
  const viewerActor = viewerSeatId ?? "spectator";
  const isHiddenPrivateGhost =
    isGhost && piece.ghost !== null && !piece.ghost.shared && piece.ghost.byPlayerId !== viewerActor;

  const isDragging = draggingPieceId === piece.id;
  const isSelected = selectedPieceId === piece.id;
  const isUnlockActive = unlockMode || altPressed;
  const canInteract = !isHiddenPrivateGhost && (!piece.locked || isUnlockActive);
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

    // Pure visual surface elevation: non-tile pieces/tokens resting over a committed tile
    // stand cleanly on top of the tile surface instead of clipping into it.
    let supportSurfaceOffset = 0;
    if (template.kind !== "tile" && piece.zone !== "hand") {
      const { pieces: allPieces, pkg } = useTableStore.getState();
      for (const other of Object.values(allPieces)) {
        if (other.id === piece.id || other.ghost !== null) continue;
        const otherTpl = resolvePieceTemplate(pkg, other.templateId);
        if (!otherTpl || otherTpl.kind !== "tile") continue;
        const halfW = otherTpl.size[0] / 2 + 0.15;
        const halfD = otherTpl.size[2] / 2 + 0.15;
        if (
          Math.abs(piece.position[0] - other.position[0]) <= halfW &&
          Math.abs(piece.position[2] - other.position[2]) <= halfD
        ) {
          supportSurfaceOffset = Math.max(supportSurfaceOffset, otherTpl.size[1]);
        }
      }
    }

    const baseY =
      piece.zone === "hand"
        ? piece.position[1]
        : LAYER_Y.PIECE_SURFACE + supportSurfaceOffset + template.size[1] / 2;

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

  if (isHiddenPrivateGhost) {
    return null;
  }

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || spacePressed) return;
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
          {template.mesh === "hex" ? (
            <HexTileMesh
              template={template}
              isGhost={isGhost}
              isHovered={hovered && canInteract}
              isSelected={isSelected}
              showUnlockHighlight={showUnlockHighlight}
            />
          ) : (
            <TileBlockMesh
              template={template}
              isGhost={isGhost}
              isHovered={hovered && canInteract}
              isSelected={isSelected}
              showUnlockHighlight={showUnlockHighlight}
            />
          )}
        </Suspense>
      ) : template.kind === "card" ? (
        <Suspense fallback={<TileBlockFallback template={template} isGhost={isGhost} />}>
          <CardMesh
            piece={piece}
            template={template}
            isGhost={isGhost}
            isHovered={hovered && canInteract}
            isSelected={isSelected}
            viewerSeatId={viewerSeatId}
          />
        </Suspense>
      ) : template.kind === "token" ? (
        <TokenDiskMesh
          piece={piece}
          template={template}
          isGhost={isGhost}
          isHovered={hovered && canInteract}
          isSelected={isSelected}
          showUnlockHighlight={showUnlockHighlight}
        />
      ) : (
        <WoodenPieceMesh
          piece={piece}
          template={template}
          isGhost={isGhost}
          isHovered={hovered && canInteract}
          isSelected={isSelected}
          showUnlockHighlight={showUnlockHighlight}
        />
      )}
    </group>
  );
}
