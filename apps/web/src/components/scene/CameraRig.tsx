import { useEffect, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useTableStore } from "../../store/tableStore";

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

export const DEFAULT_CAMERA_POSITION = new THREE.Vector3(0, 14.5, 11.5);
export const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0, 0.5);

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const isResettingRef = useRef(false);
  const prevResetTickRef = useRef(0);

  const { camera } = useThree();
  const spacePressed = useTableStore((s) => s.modifiers.space);
  const isDraggingPiece = useTableStore((s) => s.draggingPieceId !== null);
  const cameraResetTick = useTableStore((s) => s.cameraResetTick);
  const tableSize = useTableStore((s) => s.pkg.tableSize);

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

  // Trigger smooth camera reset when V key or reset button is used.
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
      camera.position.lerp(DEFAULT_CAMERA_POSITION, t);
      controls.target.lerp(DEFAULT_CAMERA_TARGET, t);
      if (
        camera.position.distanceTo(DEFAULT_CAMERA_POSITION) < 0.03 &&
        controls.target.distanceTo(DEFAULT_CAMERA_TARGET) < 0.03
      ) {
        camera.position.copy(DEFAULT_CAMERA_POSITION);
        controls.target.copy(DEFAULT_CAMERA_TARGET);
        isResettingRef.current = false;
      }
      controls.update();
      return;
    }

    // Clamp pan target to stay near the tabletop bounds.
    const maxX = tableSize[0] * 0.48;
    const maxZ = tableSize[1] * 0.48;
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -maxX, maxX);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -maxZ, maxZ);
    controls.target.y = 0;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isDraggingPiece}
      target={[DEFAULT_CAMERA_TARGET.x, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_TARGET.z]}
      enableDamping
      dampingFactor={0.08}
      screenSpacePanning={false}
      minDistance={6}
      maxDistance={28}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.25}
      panSpeed={0.95}
      rotateSpeed={0.75}
      zoomSpeed={1.0}
      mouseButtons={{
        LEFT: spacePressed ? THREE.MOUSE.PAN : (null as unknown as THREE.MOUSE),
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.ROTATE,
      }}
    />
  );
}
