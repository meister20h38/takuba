import { useEffect } from "react";
import { useTableStore } from "../store/tableStore";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;

      const store = useTableStore.getState();

      if (e.key === "Shift") {
        store.setModifier("shift", true);
        return;
      }
      if (e.key === "Alt") {
        store.setModifier("alt", true);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        store.setModifier("space", true);
        return;
      }

      // Undo / Redo (Ctrl or Cmd)
      if (e.ctrlKey || e.metaKey) {
        const lower = e.key.toLowerCase();
        if (lower === "z") {
          e.preventDefault();
          if (e.shiftKey) {
            store.redo();
          } else {
            store.undo();
          }
          return;
        }
        if (lower === "y") {
          e.preventDefault();
          store.redo();
          return;
        }
        return;
      }

      if (e.repeat) return;

      const key = e.key.toLowerCase();

      if (key === "r" || key === "e") {
        e.preventDefault();
        store.rotatePiece("cw");
        return;
      }

      if (key === "q") {
        e.preventDefault();
        store.rotatePiece("ccw");
        return;
      }

      if (key === "v") {
        e.preventDefault();
        store.requestCameraReset();
        return;
      }

      if (key === "f") {
        e.preventDefault();
        store.toggleCardFace();
        return;
      }

      if (e.key === "Enter") {
        const ghostId = store.getActiveGhostId();
        if (ghostId) {
          // Avoid double-triggering if a button already has focus.
          if (document.activeElement instanceof HTMLButtonElement) {
            document.activeElement.blur();
          }
          e.preventDefault();
          store.commitGhost(ghostId);
        }
        return;
      }

      if (e.key === "Escape") {
        const ghostId = store.getActiveGhostId();
        if (ghostId) {
          e.preventDefault();
          store.cancelGhost(ghostId);
        } else {
          store.selectPiece(null);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const store = useTableStore.getState();
      if (e.key === "Shift") {
        store.setModifier("shift", false);
      } else if (e.key === "Alt") {
        store.setModifier("alt", false);
      } else if (e.code === "Space") {
        store.setModifier("space", false);
      }
    };

    const handleBlur = () => {
      const store = useTableStore.getState();
      store.setModifier("shift", false);
      store.setModifier("alt", false);
      store.setModifier("space", false);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);
}
