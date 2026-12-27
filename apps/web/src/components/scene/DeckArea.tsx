import { Suspense, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { DeckState, DeckTraySlot } from "@takuba/shared";
import { resolvePieceTemplate, useTableStore } from "../../store/tableStore";
import { assetUrl } from "../../lib/assetUrl";
import { LAYER_Y } from "./sceneLayers";

const TRAY_FLOOR_THICK = 0.06;
const TRAY_WALL_THICK = 0.18;
const TRAY_WALL_HEIGHT = 0.28;
const TRAY_TILE_SIZE = 1.66;
const TRAY_TILE_HEIGHT = 0.11;
const SLOT_Y_STEP = 0.0025;

function BlindTrayTile({
  deckId,
  slot,
  backTexture,
  baseFloorY,
}: {
  deckId: string;
  slot: DeckTraySlot;
  backTexture: THREE.Texture;
  baseFloorY: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const spacePressed = useTableStore((s) => s.modifiers.space);
  const isDraggingPiece = useTableStore((s) => s.draggingPieceId !== null);
  const drawFromDeck = useTableStore((s) => s.drawFromDeck);

  // Distinct Y layer per slot prevents Z-fighting between overlapping tiles in the box lid.
  const restingY = baseFloorY + TRAY_TILE_HEIGHT / 2 + slot.order * SLOT_Y_STEP;

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = spacePressed ? "grab" : "pointer";
    return () => {
      document.body.style.cursor = "default";
    };
  }, [hovered, spacePressed]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const targetY = hovered && !spacePressed && !isDraggingPiece ? restingY + 0.16 : restingY;
    const alpha = 1 - Math.exp(-20 * delta);
    group.position.y = THREE.MathUtils.lerp(group.position.y, targetY, alpha);
  });

  return (
    <group
      ref={groupRef}
      position={[slot.x, restingY, slot.z]}
      rotation={[0, slot.rotationY, 0]}
      onPointerOver={(e) => {
        if (spacePressed || isDraggingPiece) return;
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onPointerDown={(e) => {
        if (e.button !== 0 || spacePressed || isDraggingPiece) return;
        e.stopPropagation();
        setHovered(false);
        drawFromDeck(deckId, slot.slotId);
      }}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[TRAY_TILE_SIZE, TRAY_TILE_HEIGHT, TRAY_TILE_SIZE]} />
        <meshStandardMaterial attach="material-0" color="#9d7b52" roughness={0.78} />
        <meshStandardMaterial attach="material-1" color="#9d7b52" roughness={0.78} />
        <meshStandardMaterial
          attach="material-2"
          map={backTexture}
          roughness={0.68}
          emissive={hovered ? "#fbbf24" : "#000000"}
          emissiveIntensity={hovered ? 0.25 : 0}
        />
        <meshStandardMaterial attach="material-3" color="#7d603d" roughness={0.85} />
        <meshStandardMaterial attach="material-4" color="#9d7b52" roughness={0.78} />
        <meshStandardMaterial attach="material-5" color="#9d7b52" roughness={0.78} />
      </mesh>

      {hovered && !spacePressed && !isDraggingPiece && (
        <mesh
          position={[0, TRAY_TILE_HEIGHT / 2 + 0.008, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 4]}
        >
          <ringGeometry
            args={[
              TRAY_TILE_SIZE * Math.SQRT2 * 0.485,
              TRAY_TILE_SIZE * Math.SQRT2 * 0.525,
              4,
            ]}
          />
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
      )}
    </group>
  );
}

function BlindTrayDeckMesh({ deck }: { deck: DeckState }) {
  const shuffleDeck = useTableStore((s) => s.shuffleDeck);
  const backPath = assetUrl(deck.backTexture ?? "textures/tile-back.svg");
  const backTexture = useTexture(backPath);

  useEffect(() => {
    backTexture.colorSpace = THREE.SRGBColorSpace;
    backTexture.anisotropy = 4;
    backTexture.needsUpdate = true;
  }, [backTexture]);

  const [tw, td] = deck.traySize ?? [4.4, 10.6];
  const outerW = tw + TRAY_WALL_THICK * 2;
  const wallX = tw / 2 + TRAY_WALL_THICK / 2;
  const wallZ = td / 2 + TRAY_WALL_THICK / 2;
  const remaining = deck.cardTemplateIds.length;
  const slots = deck.traySlots ?? [];

  return (
    <group position={[deck.position[0], LAYER_Y.BOARD_MAT, deck.position[2]]}>
      {/* Shallow wooden box-lid tray floor */}
      <mesh position={[0, TRAY_FLOOR_THICK / 2, 0]} receiveShadow>
        <boxGeometry args={[tw, TRAY_FLOOR_THICK, td]} />
        <meshStandardMaterial color="#3c2f27" roughness={0.9} />
      </mesh>

      {/* Low wooden rim walls (box lid look) */}
      <mesh position={[0, TRAY_WALL_HEIGHT / 2, -wallZ]} castShadow receiveShadow>
        <boxGeometry args={[outerW, TRAY_WALL_HEIGHT, TRAY_WALL_THICK]} />
        <meshStandardMaterial color="#8c5f3c" roughness={0.74} />
      </mesh>
      <mesh position={[0, TRAY_WALL_HEIGHT / 2, wallZ]} castShadow receiveShadow>
        <boxGeometry args={[outerW, TRAY_WALL_HEIGHT, TRAY_WALL_THICK]} />
        <meshStandardMaterial color="#8c5f3c" roughness={0.74} />
      </mesh>
      <mesh position={[-wallX, TRAY_WALL_HEIGHT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TRAY_WALL_THICK, TRAY_WALL_HEIGHT, td]} />
        <meshStandardMaterial color="#8c5f3c" roughness={0.74} />
      </mesh>
      <mesh position={[wallX, TRAY_WALL_HEIGHT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TRAY_WALL_THICK, TRAY_WALL_HEIGHT, td]} />
        <meshStandardMaterial color="#8c5f3c" roughness={0.74} />
      </mesh>

      {/* Scattered face-down tiles */}
      {slots.map((slot) => (
        <BlindTrayTile
          key={slot.slotId}
          deckId={deck.id}
          slot={slot}
          backTexture={backTexture}
          baseFloorY={TRAY_FLOOR_THICK + 0.004}
        />
      ))}

      {/* Tray header badge & Shuffle button positioned cleanly outside the near rim */}
      <Html
        position={[0, 0.36, wallZ + 0.65]}
        center
        distanceFactor={15}
        zIndexRange={[10, 0]}
      >
        <div className="flex items-center gap-2 whitespace-nowrap rounded-xl border border-stone-600/80 bg-stone-900/90 px-2.5 py-1 text-xs text-stone-100 shadow-lg backdrop-blur-sm">
          <span className="font-semibold text-amber-200">{deck.label}</span>
          <span className="rounded-md bg-stone-800 px-1.5 py-0.5 text-[11px] font-medium text-stone-200">
            残り {remaining} 枚
          </span>
          <button
            type="button"
            disabled={remaining === 0}
            onClick={(e) => {
              e.stopPropagation();
              shuffleDeck(deck.id);
            }}
            className="rounded-md bg-amber-600/90 px-2 py-0.5 text-[11px] font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            🔀 混ぜる
          </button>
        </div>
      </Html>
    </group>
  );
}

function StackDeckMesh({ deck }: { deck: DeckState }) {
  const [hovered, setHovered] = useState(false);
  const topCapRef = useRef<THREE.Mesh>(null);

  const pkg = useTableStore((s) => s.pkg);
  const spacePressed = useTableStore((s) => s.modifiers.space);
  const isDraggingPiece = useTableStore((s) => s.draggingPieceId !== null);
  const drawFromDeck = useTableStore((s) => s.drawFromDeck);
  const shuffleDeck = useTableStore((s) => s.shuffleDeck);

  const sampleTemplate =
    deck.cardTemplateIds.length > 0
      ? resolvePieceTemplate(pkg, deck.cardTemplateIds[0])
      : undefined;
  const isCardDeck = sampleTemplate?.kind === "card" || deck.drawMode === "to_hand";
  const isOpenResourceSupply = isCardDeck && deck.id.startsWith("supply-");

  const backPath = assetUrl(
    deck.backTexture ?? (isCardDeck ? "textures/card-back.svg" : "textures/tile-back.svg"),
  );
  const backTexture = useTexture(backPath);

  useEffect(() => {
    backTexture.colorSpace = THREE.SRGBColorSpace;
    backTexture.anisotropy = 4;
    backTexture.needsUpdate = true;
  }, [backTexture]);

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = spacePressed ? "grab" : "pointer";
    return () => {
      document.body.style.cursor = "default";
    };
  }, [hovered, spacePressed]);

  const remaining = deck.cardTemplateIds.length;
  const stackHeight = remaining > 0 ? Math.min(remaining, 28) * 0.028 + 0.08 : 0.04;
  const tileW = sampleTemplate ? sampleTemplate.size[0] * 1.06 : isCardDeck ? 1.24 : 1.92;
  const tileD = sampleTemplate ? sampleTemplate.size[2] * 1.06 : isCardDeck ? 1.7 : 1.92;
  const accentColor = sampleTemplate?.color ?? "#b38e62";

  useFrame((_, delta) => {
    const cap = topCapRef.current;
    if (!cap) return;
    const restY = stackHeight + 0.025;
    const targetY =
      hovered && remaining > 0 && !spacePressed && !isDraggingPiece ? restY + 0.12 : restY;
    cap.position.y = THREE.MathUtils.lerp(cap.position.y, targetY, 1 - Math.exp(-20 * delta));
  });

  return (
    <group position={[deck.position[0], LAYER_Y.PIECE_SURFACE, deck.position[2]]}>
      {remaining > 0 ? (
        <group
          onPointerOver={(e) => {
            if (spacePressed || isDraggingPiece) return;
            e.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
          onPointerDown={(e) => {
            if (e.button !== 0 || spacePressed || isDraggingPiece) return;
            e.stopPropagation();
            drawFromDeck(deck.id);
          }}
        >
          {/* Main stacked pile body */}
          <mesh position={[0, stackHeight / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[tileW, stackHeight, tileD]} />
            <meshStandardMaterial
              color={isOpenResourceSupply ? accentColor : "#b38e62"}
              roughness={0.82}
            />
          </mesh>

          {/* Top tile/card cap that subtly lifts on hover */}
          <mesh ref={topCapRef} position={[0, stackHeight + 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[tileW, 0.05, tileD]} />
            <meshStandardMaterial attach="material-0" color="#9d7b52" roughness={0.78} />
            <meshStandardMaterial attach="material-1" color="#9d7b52" roughness={0.78} />
            <meshStandardMaterial
              attach="material-2"
              map={isOpenResourceSupply ? undefined : backTexture}
              color={isOpenResourceSupply ? accentColor : "#ffffff"}
              roughness={0.68}
              emissive={hovered ? "#fbbf24" : "#000000"}
              emissiveIntensity={hovered ? 0.25 : 0}
            />
            <meshStandardMaterial attach="material-3" color="#7d603d" roughness={0.85} />
            <meshStandardMaterial attach="material-4" color="#9d7b52" roughness={0.78} />
            <meshStandardMaterial attach="material-5" color="#9d7b52" roughness={0.78} />
          </mesh>
        </group>
      ) : (
        /* Empty deck outline */
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
          <ringGeometry
            args={[Math.min(tileW, tileD) * Math.SQRT2 * 0.42, Math.min(tileW, tileD) * Math.SQRT2 * 0.48, 4]}
          />
          <meshBasicMaterial
            color="#a8a29e"
            transparent
            opacity={0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      <Html
        position={[0, stackHeight + 0.36, tileD / 2 + 0.55]}
        center
        distanceFactor={17}
        zIndexRange={[10, 0]}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-600/80 bg-stone-900/90 px-2 py-0.5 text-[11px] text-stone-100 shadow-lg backdrop-blur-sm">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <span className="font-semibold text-amber-200">{deck.label}</span>
          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-medium text-stone-200">
            {remaining}枚
          </span>
          {!isOpenResourceSupply && (
            <button
              type="button"
              disabled={remaining === 0}
              onClick={(e) => {
                e.stopPropagation();
                shuffleDeck(deck.id);
              }}
              className="rounded bg-amber-600/90 px-1.5 py-0.5 text-[10px] font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              🔀
            </button>
          )}
        </div>
      </Html>
    </group>
  );
}

function DeckFallback({ deck }: { deck: DeckState }) {
  const [tw, td] = deck.traySize ?? [2.0, 2.0];
  return (
    <mesh position={[deck.position[0], LAYER_Y.BOARD_MAT + 0.03, deck.position[2]]}>
      <boxGeometry args={[tw, 0.06, td]} />
      <meshStandardMaterial color="#3c2f27" roughness={0.9} />
    </mesh>
  );
}

export function DeckArea() {
  const decks = useTableStore((s) => s.decks);

  return (
    <>
      {Object.values(decks).map((deck) => (
        <Suspense key={deck.id} fallback={<DeckFallback deck={deck} />}>
          {deck.displayMode === "blind_tray" ? (
            <BlindTrayDeckMesh deck={deck} />
          ) : (
            <StackDeckMesh deck={deck} />
          )}
        </Suspense>
      ))}
    </>
  );
}
