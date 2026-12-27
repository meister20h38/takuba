import { useTableStore } from "../../store/tableStore";
import { assetUrl } from "../../lib/assetUrl";

export function TopBar() {
  const pkgName = useTableStore((s) => s.pkg.name);
  const canUndo = useTableStore((s) => s.past.length > 0);
  const canRedo = useTableStore((s) => s.future.length > 0);
  const undoCount = useTableStore((s) => s.past.length);
  const unlockMode = useTableStore((s) => s.unlockMode);
  const altPressed = useTableStore((s) => s.modifiers.alt);
  const undo = useTableStore((s) => s.undo);
  const redo = useTableStore((s) => s.redo);
  const toggleUnlockMode = useTableStore((s) => s.toggleUnlockMode);
  const requestCameraReset = useTableStore((s) => s.requestCameraReset);
  const spawnGhostTile = useTableStore((s) => s.spawnGhostTile);

  const isUnlockEffective = unlockMode || altPressed;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-3 py-2.5">
      {/* Left: Brand & Table Title */}
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-stone-700/70 bg-stone-900/85 px-3 py-1.5 shadow-lg backdrop-blur-md">
        <img
          src={assetUrl("favicon.svg")}
          alt="Takuba"
          className="h-5 w-5 rounded-sm"
        />
        <span className="text-sm font-semibold tracking-wide text-stone-100">
          {pkgName}
        </span>
      </div>

      {/* Center / Right: Core Phase 1 Actions */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-700/70 bg-stone-900/85 p-1.5 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="元に戻す (Ctrl+Z)"
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-200 transition hover:bg-stone-700/80 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ↶ Undo{undoCount > 0 ? ` (${undoCount})` : ""}
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="やり直す (Ctrl+Y)"
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-200 transition hover:bg-stone-700/80 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ↷ Redo
        </button>

        <div className="mx-0.5 h-4 w-px bg-stone-700" />

        <button
          type="button"
          onClick={toggleUnlockMode}
          title="確定ロック済みタイルを一時的に移動可能にします（Alt押下中でも有効）"
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            isUnlockEffective
              ? "bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/60"
              : "text-stone-200 hover:bg-stone-700/80"
          }`}
        >
          {isUnlockEffective ? "🔓 ロック解除中" : "🔒 ロック保護"}
        </button>

        <button
          type="button"
          onClick={requestCameraReset}
          title="初期俯瞰カメラへ戻す (V)"
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-200 transition hover:bg-stone-700/80"
        >
          ⌖ 視点リセット (V)
        </button>

        <div className="mx-0.5 h-4 w-px bg-stone-700" />

        <button
          type="button"
          onClick={() => spawnGhostTile()}
          title="新しいタイルを仮置き（ゴースト）状態で生成します"
          className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-95"
        >
          ＋ 新規タイルを仮置き
        </button>
      </div>
    </header>
  );
}
