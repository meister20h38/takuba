import { useTableStore } from "../../store/tableStore";
import { assetUrl } from "../../lib/assetUrl";

export function TopBar() {
  const pkgName = useTableStore((s) => s.pkg.name);
  const seats = useTableStore((s) => s.pkg.seats);
  const viewerSeatId = useTableStore((s) => s.viewerSeatId);
  const canUndo = useTableStore((s) => s.past.length > 0);
  const canRedo = useTableStore((s) => s.future.length > 0);
  const undoCount = useTableStore((s) => s.past.length);
  const unlockMode = useTableStore((s) => s.unlockMode);
  const altPressed = useTableStore((s) => s.modifiers.alt);
  const diceCount = useTableStore((s) => s.diceCount);
  const diceRolling = useTableStore((s) => s.diceRolling);
  const diceValues = useTableStore((s) => s.diceValues);
  const rightPanelOpen = useTableStore((s) => s.rightPanelOpen);

  const undo = useTableStore((s) => s.undo);
  const redo = useTableStore((s) => s.redo);
  const toggleUnlockMode = useTableStore((s) => s.toggleUnlockMode);
  const requestCameraReset = useTableStore((s) => s.requestCameraReset);
  const setDiceCount = useTableStore((s) => s.setDiceCount);
  const triggerDiceRoll = useTableStore((s) => s.triggerDiceRoll);
  const setGameSwitcherOpen = useTableStore((s) => s.setGameSwitcherOpen);
  const setViewerSeatId = useTableStore((s) => s.setViewerSeatId);
  const toggleRightPanel = useTableStore((s) => s.toggleRightPanel);

  const isUnlockEffective = unlockMode || altPressed;
  const diceSum = diceValues.reduce((acc, v) => acc + v, 0);
  const activeSeat = seats.find((s) => s.id === viewerSeatId) ?? null;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      {/* Left: Brand, Active Game Name, Game Switcher, and Phase 3 Local Viewer Seat Switcher */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-stone-700/70 bg-stone-900/85 px-3 py-1.5 shadow-lg backdrop-blur-md">
        <img
          src={assetUrl("favicon.svg")}
          alt="Takuba"
          className="h-5 w-5 rounded-sm"
        />
        <span className="text-sm font-semibold tracking-wide text-stone-100">
          {pkgName}
        </span>
        <div className="mx-0.5 h-4 w-px bg-stone-700" />
        <button
          type="button"
          onClick={() => setGameSwitcherOpen(true)}
          className="rounded-lg bg-stone-800 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-stone-700"
        >
          ゲーム切替 ▾
        </button>

        {seats.length > 0 && (
          <>
            <div className="mx-0.5 h-4 w-px bg-stone-700" />
            <label className="flex items-center gap-1.5 text-xs text-stone-300">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border border-white/30"
                style={{ backgroundColor: activeSeat?.color ?? "#78716c" }}
              />
              <span className="hidden sm:inline text-[11px] text-stone-400">視点:</span>
              <select
                value={viewerSeatId ?? "__spectator__"}
                onChange={(e) =>
                  setViewerSeatId(e.target.value === "__spectator__" ? null : e.target.value)
                }
                aria-label="視点席切替（ローカル検証用）"
                className="rounded-lg border border-stone-700 bg-stone-800 px-2 py-0.5 text-xs font-medium text-stone-100 outline-none focus:border-amber-400"
              >
                {seats.map((seat) => (
                  <option key={seat.id} value={seat.id}>
                    {seat.name}
                  </option>
                ))}
                <option value="__spectator__">観戦席（非公開確認）</option>
              </select>
            </label>
          </>
        )}
      </div>

      {/* Right: Undo/Redo, Lock Override, Physical Dice Controls, Camera Reset, Right Panel */}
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
          title="確定ロック済みパーツを一時的に移動可能にします（Alt押下中でも有効）"
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            isUnlockEffective
              ? "bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/60"
              : "text-stone-200 hover:bg-stone-700/80"
          }`}
        >
          {isUnlockEffective ? "🔓 ロック解除中" : "🔒 ロック保護"}
        </button>

        <div className="mx-0.5 h-4 w-px bg-stone-700" />

        {/* Physical 3D Dice controls */}
        <div className="flex items-center gap-1 rounded-lg bg-stone-800/80 p-0.5">
          <button
            type="button"
            onClick={() => setDiceCount(1)}
            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
              diceCount === 1
                ? "bg-stone-600 text-white"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            1D6
          </button>
          <button
            type="button"
            onClick={() => setDiceCount(2)}
            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
              diceCount === 2
                ? "bg-stone-600 text-white"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            2D6
          </button>
        </div>

        <button
          type="button"
          onClick={triggerDiceRoll}
          className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-95"
        >
          🎲 {diceRolling ? "振り直し" : "ダイスを振る"}
        </button>

        {(diceRolling || diceValues.length > 0) && (
          <span className="rounded-lg border border-stone-600/80 bg-stone-800/90 px-2.5 py-1 text-xs font-semibold text-amber-300">
            {diceRolling
              ? "回転中..."
              : diceValues.length === 1
                ? `出目: ${diceValues[0]}`
                : `出目: ${diceValues.join(" + ")} = ${diceSum}`}
          </span>
        )}

        <div className="mx-0.5 h-4 w-px bg-stone-700" />

        <button
          type="button"
          onClick={requestCameraReset}
          title="初期俯瞰カメラへ戻す (V)"
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-200 transition hover:bg-stone-700/80"
        >
          ⌖ 視点 (V)
        </button>

        <button
          type="button"
          onClick={toggleRightPanel}
          title="ハウスルール・スコアメモ・ブランク発行パネルを開閉"
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            rightPanelOpen
              ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60"
              : "text-stone-200 hover:bg-stone-700/80"
          }`}
        >
          ☰ パネル
        </button>
      </div>
    </header>
  );
}
