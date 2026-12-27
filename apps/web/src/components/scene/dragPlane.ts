import * as THREE from "three";

/**
 * Shared transient drag offset (XZ) between the pointer hit on the tabletop plane
 * and the grabbed piece's center so grabbing a piece never causes a sudden jump.
 */
export const dragOffsetRef: { x: number; z: number } = { x: 0, z: 0 };

const tabletopPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hitPoint = new THREE.Vector3();

export function intersectTabletopFromClientXY(
  clientX: number,
  clientY: number,
  domElement: HTMLElement,
  camera: THREE.Camera,
): [number, number] | null {
  const rect = domElement.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.ray.intersectPlane(tabletopPlane, hitPoint);
  if (!hit) return null;
  return [hit.x, hit.z];
}
