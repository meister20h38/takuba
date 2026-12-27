import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { useTableStore } from "../../store/tableStore";
import { dragOffsetRef, intersectTabletopFromClientXY } from "./dragPlane";

/**
 * Listens to window-level pointer events while a piece is being dragged so
 * dragging remains smooth and never drops even when moving quickly across tiles.
 */
export function DragController() {
  const { camera, gl } = useThree();
  const draggingPieceId = useTableStore((s) => s.draggingPieceId);
  const updateDragPosition = useTableStore((s) => s.updateDragPosition);
  const endDrag = useTableStore((s) => s.endDrag);

  useEffect(() => {
    if (!draggingPieceId) return;

    const handlePointerMove = (e: PointerEvent) => {
      const hit = intersectTabletopFromClientXY(
        e.clientX,
        e.clientY,
        gl.domElement,
        camera,
      );
      if (!hit) return;
      updateDragPosition(
        draggingPieceId,
        hit[0] + dragOffsetRef.x,
        hit[1] + dragOffsetRef.z,
      );
    };

    const handlePointerUp = () => {
      endDrag(draggingPieceId);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [draggingPieceId, camera, gl.domElement, updateDragPosition, endDrag]);

  return null;
}
