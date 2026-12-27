import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useTableStore } from "../../store/tableStore";

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

export function computeDefaultCameraPose(tableSize: [number, number]): {
  position: THREE.Vector3;
  target: THREE.Vector3;
  maxDistance: number;
} {
  const span = Math.max(tableSize[0], tableSize[1] * 1.25);
  const scale = Math.max(1, span / 24);
  return {
    position: new THREE.Vector3(0, 14.5 * scale, 11.5 * scale),
    target: new THREE.Vector3(0, 0, 0.5),
    maxDistance: Math.max(30, span * 1.48),
  };
}

export const DEFAULT_CAMERA_POSITION = computeDefaultCameraPose([38, 28]).position;

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const isResettingRef = useRef(false);
  const prevResetTickRef = useRef(0);

  const { camera } = useThree();
  const spacePressed = useTableStore((s) => s.modifiers.space);
  const isDraggingPiece = useTableStore((s) => s.draggingPieceId !== null);
  const cameraResetTick = useTableStore((s) => s.cameraResetTick);
  const tableSize = useTableStore((s) => s.pkg.tableSize);

  const defaultPose = useMemo(
    () => computeDefaultCameraPose(tableSize),
    [tableSize],
  );

  // Enforce strict camera/piece input separation:
  // - Right drag: Orbit
  // - Middle drag OR Space + Left drag: Pan
  // - Normal Left drag: disabled on OrbitControls (reserved for pieces)
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.mouseButtons = {
      LEFT: spacePressed ? THREE.MOUSE.PAN : (null as unknown as THREE.MOUSE),
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
  }, [spacePressed]);

  // Trigger smooth camera reset when V key, reset button, or package switch occurs.
  useEffect(() => {
    if (cameraResetTick !== prevResetTickRef.current) {
      prevResetTickRef.current = cameraResetTick;
      isResettingRef.current = true;
    }
  }, [cameraResetTick]);

  // Stop smooth reset immediately if the user manually orbits/pans/zooms.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const handleStart = () => {
      isResettingRef.current = false;
    };
    controls.addEventListener("start", handleStart);
    return () => {
      controls.removeEventListener("start", handleStart);
    };
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (isResettingRef.current) {
      const t = 1 - Math.exp(-10 * delta);
      camera.position.lerp(defaultPose.position, t);
      controls.target.lerp(defaultPose.target, t);
      if (
        camera.position.distanceTo(defaultPose.position) < 0.04 &&
        controls.target.distanceTo(defaultPose.target) < 0.04
      ) {
        camera.position.copy(defaultPose.position);
        controls.target.copy(defaultPose.target);
        isResettingRef.current = false;
      }
      controls.update();
      return;
    }

    // Clamp pan target to stay near the tabletop bounds.
    const maxX = tableSize[0] * 0.5;
    const maxZ = tableSize[1] * 0.5;
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -maxX, maxX);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -maxZ, maxZ);
    controls.target.y = 0;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isDraggingPiece}
      target={[defaultPose.target.x, defaultPose.target.y, defaultPose.target.z]}
      enableDamping
      dampingFactor={0.08}
      screenSpacePanning={false}
      minDistance={6}
      maxDistance={defaultPose.maxDistance}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.25}
      panSpeed={1.0}
      rotateSpeed={0.75}
      zoomSpeed={1.05}
      mouseButtons={{
        LEFT: spacePressed ? THREE.MOUSE.PAN : (null as unknown as THREE.MOUSE),
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.ROTATE,
      }}
    />
  );
}
