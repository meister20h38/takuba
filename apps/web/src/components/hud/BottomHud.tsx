import { useState } from "react";
import { useTableStore } from "../../store/tableStore";

export function BottomHud() {
  const [helpOpen, setHelpOpen] = useState(true);

  const pkg = useTableStore((s) => s.pkg);
  const pieces = useTableStore((s) => s.pieces);
  const selectedPieceId = useTableStore((s) => s.selectedPieceId);
  const modifiers = useTableStore((s) => s.modifiers);
  const unlockMode = useTableStore((s) => s.unlockMode);
  const statusMessage = useTableStore((s) => s.statusMessage);
  const rotatePiece = useTableStore((s) => s.rotatePiece);
  const commitGhost = useTableStore((s) => s.commitGhost);
  const cancelGhost = useTableStore((s) => s.cancelGhost);

  const activeGhost =
    (selectedPieceId && pieces[selectedPieceId]?.ghost ? pieces[selectedPieceId] : null) ??
    Object.values(pieces).find((p) => p.ghost !== null) ??
    null;

  const ghostTemplate = activeGhost ? pkg.templates[activeGhost.templateId] : null;
  const selectedPiece = selectedPieceId ? pieces[selectedPieceId] : null;
  const selectedTemplate = selectedPiece ? pkg.templates[selectedPiece.templateId] : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-3 pb-3">
      {/* Live modifier / feedback pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {modifiers.shift && (
          <span className="rounded-full border border-sky-400/60 bg-sky-950/90 px-2.5 py-0.5 text-xs font-medium text-sky-200 shadow">
            Shift: 自由配置（スナップ無効）
          </span>
        )}
        {modifiers.space && (
          <span className="rounded-full border border-indigo-400/60 bg-indigo-950/90 px-2.5 py-0.5 text-xs font-medium text-indigo-200 shadow">
            Space: 左ドラッグでカメラパン
          </span>
        )}
        {(modifiers.alt || unlockMode) && (
          <span className="rounded-full border border-amber-400/60 bg-amber-950/90 px-2.5 py-0.5 text-xs font-medium text-amber-200 shadow">
            {modifiers.alt
              ? "Alt押下中: ロック済みタイルを一時移動可（離すと再ロック）"
              : "ロック解除モード ON"}
          </span>
        )}
        {statusMessage && !modifiers.shift && !modifiers.space && (
          <span className="rounded-full border border-stone-700/70 bg-stone-900/80 px-3 py-0.5 text-xs text-stone-300 backdrop-blur-sm">
            {statusMessage}
          </span>
        )}
      </div>

      {/* Active Ghost Confirmation Bar */}
      {activeGhost && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-sky-400/50 bg-stone-900/92 px-4 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2 pr-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
            <span className="text-xs font-semibold text-sky-200">仮置き中</span>
            <span className="text-sm font-medium text-stone-100">
              {ghostTemplate?.label ?? "タイル"}
            </span>
          </div>

          <div className="h-5 w-px bg-stone-700" />

          <button
            type="button"
            onClick={() => rotatePiece("ccw", activeGhost.id)}
            title="反時計回りに90度回転 (Q)"
            className="rounded-lg border border-stone-600/80 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-100 transition hover:bg-stone-700"
          >
            ↺ 左回転 (Q)
          </button>
          <button
            type="button"
            onClick={() => rotatePiece("cw", activeGhost.id)}
            title="時計回りに90度回転 (R / E)"
            className="rounded-lg border border-stone-600/80 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-100 transition hover:bg-stone-700"
          >
            ↻ 右回転 (R)
          </button>

          <div className="h-5 w-px bg-stone-700" />

          <button
            type="button"
            onClick={() => commitGhost(activeGhost.id)}
            className="rounded-lg bg-emerald-600 px-3.5 py-1 text-xs font-semibold text-white shadow transition hover:bg-emerald-500 active:scale-95"
          >
            確定 (Enter)
          </button>
          <button
            type="button"
            onClick={() => cancelGhost(activeGhost.id)}
            className="rounded-lg border border-stone-600 bg-stone-800 px-3 py-1 text-xs font-medium text-stone-200 transition hover:bg-stone-700"
          >
            キャンセル (Esc)
          </button>
        </div>
      )}

      {/* Selected non-ghost piece quick info */}
      {!activeGhost && selectedPiece && selectedTemplate && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-500/40 bg-stone-900/85 px-3 py-1.5 text-xs text-stone-200 shadow-lg backdrop-blur-md">
          <span className="font-medium text-amber-300">
            選択中: {selectedTemplate.label ?? selectedPiece.templateId}
          </span>
          {selectedTemplate.rotateStepDeg > 0 && (
            <>
              <button
                type="button"
                onClick={() => rotatePiece("ccw", selectedPiece.id)}
                className="rounded bg-stone-800 px-2 py-0.5 hover:bg-stone-700"
              >
                ↺ Q
              </button>
              <button
                type="button"
                onClick={() => rotatePiece("cw", selectedPiece.id)}
                className="rounded bg-stone-800 px-2 py-0.5 hover:bg-stone-700"
              >
                ↻ R
              </button>
            </>
          )}
        </div>
      )}

      {/* Compact collapsible control guide */}
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-stone-700/60 bg-stone-900/78 px-3 py-1.5 text-[11px] text-stone-300 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setHelpOpen((v) => !v)}
          className="font-semibold text-stone-200 hover:text-white"
        >
          {helpOpen ? "▾ 操作ガイド" : "▸ 操作ガイド"}
        </button>
        {helpOpen && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-stone-300">
            <span>
              <strong className="text-stone-100">右ドラッグ</strong>: 回転
            </span>
            <span>
              <strong className="text-stone-100">中 / Space+左</strong>: パン
            </span>
            <span>
              <strong className="text-stone-100">ホイール</strong>: ズーム
            </span>
            <span>
              <strong className="text-stone-100">左ドラッグ</strong>: 移動
            </span>
            <span>
              <strong className="text-stone-100">Shift+左</strong>: 自由配置
            </span>
            <span>
              <strong className="text-stone-100">Alt+左</strong>: ロック解除移動
            </span>
            <span>
              <strong className="text-stone-100">R/E・Q</strong>: 90°回転
            </span>
            <span>
              <strong className="text-stone-100">トレイ／山札クリック</strong>: 1枚引く
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
