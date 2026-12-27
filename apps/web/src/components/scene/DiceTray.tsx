import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CuboidCollider,
  Physics,
  RigidBody,
  type RapierRigidBody,
} from "@react-three/rapier";
import * as THREE from "three";
import { useTableStore } from "../../store/tableStore";
import { LAYER_Y } from "./sceneLayers";

const DIE_SIZE = 0.66;
const HALF_DIE = DIE_SIZE / 2;
const TRAY_INNER = 3.2;
const TRAY_WALL_THICK = 0.22;
const TRAY_FLOOR_THICK = 0.08;
const TRAY_WALL_VIS_H = 0.34;
const TRAY_WALL_PHYS_H = 5.2;

const MIN_ROLL_SECONDS = 0.45;
const SETTLE_HOLD_SECONDS = 0.22;
const MAX_ROLL_SECONDS = 4.5;
const LINVEL_EPS = 0.07;
const ANGVEL_EPS = 0.14;

/**
 * BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
 * Opposite faces always sum to 7:
 *  +X = 3, -X = 4 (3 + 4 = 7)
 *  +Y = 1, -Y = 6 (1 + 6 = 7)
 *  +Z = 2, -Z = 5 (2 + 5 = 7)
 */
const FACE_VALUES_BY_MATERIAL = [3, 4, 1, 6, 2, 5] as const;

const DIE_FACE_NORMALS: Array<{ normal: THREE.Vector3; value: number }> = [
  { normal: new THREE.Vector3(1, 0, 0), value: 3 },
  { normal: new THREE.Vector3(-1, 0, 0), value: 4 },
  { normal: new THREE.Vector3(0, 1, 0), value: 1 },
  { normal: new THREE.Vector3(0, -1, 0), value: 6 },
  { normal: new THREE.Vector3(0, 0, 1), value: 2 },
  { normal: new THREE.Vector3(0, 0, -1), value: 5 },
];

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.28, 0.24],
    [0.72, 0.24],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.76],
    [0.72, 0.76],
  ],
};

function createDieFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Warm ivory wood die base
    ctx.fillStyle = "#faf3e0";
    ctx.fillRect(0, 0, size, size);

    // Subtle bevel border
    ctx.strokeStyle = "#d9c6a3";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, size - 14, size - 14);

    // Pips (classic red 1, deep charcoal 2-6)
    ctx.fillStyle = value === 1 ? "#dc2626" : "#1c1917";
    const radius = value === 1 ? 29 : 22;
    for (const [px, py] of PIP_LAYOUTS[value] ?? []) {
      ctx.beginPath();
      ctx.arc(px * size, py * size, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function readTopFaceValue(quat: { x: number; y: number; z: number; w: number }): number {
  const q = new THREE.Quaternion(quat.x, quat.y, quat.z, quat.w);
  const rotated = new THREE.Vector3();
  let bestVal = 1;
  let bestDot = -Infinity;

  for (const face of DIE_FACE_NORMALS) {
    rotated.copy(face.normal).applyQuaternion(q);
    if (rotated.y > bestDot) {
      bestDot = rotated.y;
      bestVal = face.value;
    }
  }
  return bestVal;
}

function getTrayOrigin(tableSize: [number, number]): [number, number, number] {
  const [tableW, tableD] = tableSize;
  const x = -(tableW / 2 - 2.35);
  const z = tableD / 2 - 2.25;
  return [x, LAYER_Y.BOARD_MAT, z];
}

function TrayVisualShell({
  origin,
  onClickRoll,
}: {
  origin: [number, number, number];
  onClickRoll?: () => void;
}) {
  const [ox, oy, oz] = origin;
  const outer = TRAY_INNER + TRAY_WALL_THICK * 2;
  const wallOffset = TRAY_INNER / 2 + TRAY_WALL_THICK / 2;

  return (
    <group
      position={[ox, oy, oz]}
      onPointerDown={(e) => {
        if (!onClickRoll) return;
        if (e.button !== 0) return;
        const { modifiers, draggingPieceId } = useTableStore.getState();
        if (modifiers.space || draggingPieceId) return;
        e.stopPropagation();
        onClickRoll();
      }}
    >
      {/* Felt dice tray base */}
      <mesh position={[0, TRAY_FLOOR_THICK / 2, 0]} receiveShadow>
        <boxGeometry args={[TRAY_INNER, TRAY_FLOOR_THICK, TRAY_INNER]} />
        <meshStandardMaterial color="#1f3b2e" roughness={0.94} />
      </mesh>

      {/* Low wooden walls around the dice tray */}
      <mesh position={[0, TRAY_WALL_VIS_H / 2, -wallOffset]} castShadow receiveShadow>
        <boxGeometry args={[outer, TRAY_WALL_VIS_H, TRAY_WALL_THICK]} />
        <meshStandardMaterial color="#7a4e2d" roughness={0.72} />
      </mesh>
      <mesh position={[0, TRAY_WALL_VIS_H / 2, wallOffset]} castShadow receiveShadow>
        <boxGeometry args={[outer, TRAY_WALL_VIS_H, TRAY_WALL_THICK]} />
        <meshStandardMaterial color="#7a4e2d" roughness={0.72} />
      </mesh>
      <mesh position={[-wallOffset, TRAY_WALL_VIS_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TRAY_WALL_THICK, TRAY_WALL_VIS_H, TRAY_INNER]} />
        <meshStandardMaterial color="#7a4e2d" roughness={0.72} />
      </mesh>
      <mesh position={[wallOffset, TRAY_WALL_VIS_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TRAY_WALL_THICK, TRAY_WALL_VIS_H, TRAY_INNER]} />
        <meshStandardMaterial color="#7a4e2d" roughness={0.72} />
      </mesh>
    </group>
  );
}

/**
 * Shown only while Rapier WASM is loading so the tabletop never flashes black.
 */
export function DiceTrayFallback() {
  const tableSize = useTableStore((s) => s.pkg.tableSize);
  const origin = getTrayOrigin(tableSize);
  return <TrayVisualShell origin={origin} />;
}

function DicePhysicsSimulation({ origin }: { origin: [number, number, number] }) {
  const [ox, oy, oz] = origin;
  const diceCount = useTableStore((s) => s.diceCount);
  const diceRollTick = useTableStore((s) => s.diceRollTick);
  const finishDiceRoll = useTableStore((s) => s.finishDiceRoll);
  const triggerDiceRoll = useTableStore((s) => s.triggerDiceRoll);

  const dieRefs = useRef<Array<RapierRigidBody | null>>([null, null]);
  const prevRollTickRef = useRef(0);
  const activeRollRef = useRef<{
    rolling: boolean;
    elapsed: number;
    settledFor: number;
  }>({
    rolling: false,
    elapsed: 0,
    settledFor: 0,
  });

  const faceTextures = useMemo(
    () => FACE_VALUES_BY_MATERIAL.map((v) => createDieFaceTexture(v)),
    [],
  );

  useEffect(() => {
    return () => {
      faceTextures.forEach((tex) => tex.dispose());
    };
  }, [faceTextures]);

  // Trigger a fresh physical toss whenever diceRollTick increments.
  useEffect(() => {
    if (diceRollTick === 0 || diceRollTick === prevRollTickRef.current) return;
    prevRollTickRef.current = diceRollTick;

    const euler = new THREE.Euler();
    const quat = new THREE.Quaternion();

    for (let i = 0; i < diceCount; i++) {
      const body = dieRefs.current[i];
      if (!body) continue;

      const spreadX = diceCount === 1 ? 0 : i === 0 ? -0.58 : 0.58;
      const startX = ox + spreadX + (Math.random() - 0.5) * 0.4;
      const startY = oy + TRAY_FLOOR_THICK + 2.3 + i * 0.55;
      const startZ = oz + (Math.random() - 0.5) * 0.6;

      euler.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
      );
      quat.setFromEuler(euler);

      body.setTranslation({ x: startX, y: startY, z: startZ }, true);
      body.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true);
      body.setLinvel(
        {
          x: (Math.random() - 0.5) * 4.8,
          y: -2.2 - Math.random() * 1.4,
          z: (Math.random() - 0.5) * 4.8,
        },
        true,
      );
      body.setAngvel(
        {
          x: (Math.random() - 0.5) * 24,
          y: (Math.random() - 0.5) * 24,
          z: (Math.random() - 0.5) * 24,
        },
        true,
      );
    }

    activeRollRef.current = {
      rolling: true,
      elapsed: 0,
      settledFor: 0,
    };
  }, [diceRollTick, diceCount, ox, oy, oz]);

  // Detect settling via velocity thresholds + max timeout safety valve.
  useFrame((_, delta) => {
    const roll = activeRollRef.current;
    if (!roll.rolling) return;

    roll.elapsed += delta;
    if (roll.elapsed < MIN_ROLL_SECONDS) return;

    let allSlow = true;
    const values: number[] = [];

    for (let i = 0; i < diceCount; i++) {
      const body = dieRefs.current[i];
      if (!body) {
        allSlow = false;
        continue;
      }
      const lv = body.linvel();
      const av = body.angvel();
      const linSpeed = Math.hypot(lv.x, lv.y, lv.z);
      const angSpeed = Math.hypot(av.x, av.y, av.z);
      if (linSpeed > LINVEL_EPS || angSpeed > ANGVEL_EPS) {
        allSlow = false;
      }
      values.push(readTopFaceValue(body.rotation()));
    }

    if (allSlow) {
      roll.settledFor += delta;
    } else {
      roll.settledFor = 0;
    }

    if (
      (roll.settledFor >= SETTLE_HOLD_SECONDS || roll.elapsed >= MAX_ROLL_SECONDS) &&
      values.length === diceCount
    ) {
      roll.rolling = false;
      finishDiceRoll(values);
    }
  });

  const wallOffset = TRAY_INNER / 2 + TRAY_WALL_THICK / 2;

  return (
    <>
      <TrayVisualShell origin={origin} onClickRoll={triggerDiceRoll} />

      {/* Dice-only Rapier Physics world: board pieces & tiles have NO rigid bodies */}
      <Physics gravity={[0, -24, 0]}>
        {/* Invisible tray floor + high retaining walls + ceiling cap */}
        <RigidBody type="fixed" position={[ox, oy, oz]} restitution={0.35} friction={0.65}>
          {/* Tray floor collider */}
          <CuboidCollider
            args={[TRAY_INNER / 2 + TRAY_WALL_THICK, TRAY_FLOOR_THICK / 2, TRAY_INNER / 2 + TRAY_WALL_THICK]}
            position={[0, TRAY_FLOOR_THICK / 2, 0]}
          />
          {/* 4 high invisible walls so dice never escape onto the game board */}
          <CuboidCollider
            args={[TRAY_INNER / 2 + TRAY_WALL_THICK, TRAY_WALL_PHYS_H / 2, TRAY_WALL_THICK / 2]}
            position={[0, TRAY_WALL_PHYS_H / 2, -wallOffset]}
          />
          <CuboidCollider
            args={[TRAY_INNER / 2 + TRAY_WALL_THICK, TRAY_WALL_PHYS_H / 2, TRAY_WALL_THICK / 2]}
            position={[0, TRAY_WALL_PHYS_H / 2, wallOffset]}
          />
          <CuboidCollider
            args={[TRAY_WALL_THICK / 2, TRAY_WALL_PHYS_H / 2, TRAY_INNER / 2]}
            position={[-wallOffset, TRAY_WALL_PHYS_H / 2, 0]}
          />
          <CuboidCollider
            args={[TRAY_WALL_THICK / 2, TRAY_WALL_PHYS_H / 2, TRAY_INNER / 2]}
            position={[wallOffset, TRAY_WALL_PHYS_H / 2, 0]}
          />
          {/* Invisible top ceiling */}
          <CuboidCollider
            args={[TRAY_INNER / 2 + TRAY_WALL_THICK, 0.1, TRAY_INNER / 2 + TRAY_WALL_THICK]}
            position={[0, TRAY_WALL_PHYS_H, 0]}
          />
        </RigidBody>

        {Array.from({ length: diceCount }).map((_, idx) => {
          const restX = ox + (diceCount === 1 ? 0 : idx === 0 ? -0.58 : 0.58);
          const restY = oy + TRAY_FLOOR_THICK + HALF_DIE + 0.02;
          const restZ = oz;
          return (
            <RigidBody
              key={`die-${idx}-${diceCount}`}
              ref={(el) => {
                dieRefs.current[idx] = el;
              }}
              colliders="cuboid"
              position={[restX, restY, restZ]}
              restitution={0.42}
              friction={0.55}
              linearDamping={0.25}
              angularDamping={0.22}
              ccd
            >
              <mesh
                castShadow
                receiveShadow
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  const { modifiers, draggingPieceId } = useTableStore.getState();
                  if (modifiers.space || draggingPieceId) return;
                  e.stopPropagation();
                  triggerDiceRoll();
                }}
              >
                <boxGeometry args={[DIE_SIZE, DIE_SIZE, DIE_SIZE]} />
                {faceTextures.map((tex, faceIdx) => (
                  <meshStandardMaterial
                    key={faceIdx}
                    attach={`material-${faceIdx}`}
                    map={tex}
                    roughness={0.45}
                    metalness={0.04}
                  />
                ))}
              </mesh>
            </RigidBody>
          );
        })}
      </Physics>
    </>
  );
}

export function DiceTray() {
  const tableSize = useTableStore((s) => s.pkg.tableSize);
  const origin = getTrayOrigin(tableSize);
  return <DicePhysicsSimulation origin={origin} />;
}
