import { useState } from "react";
import { resolvePieceTemplate, useTableStore } from "../../store/tableStore";

export function BottomHud() {
  const [helpOpen, setHelpOpen] = useState(false);
  const [handOpen, setHandOpen] = useState(true);

  const pkg = useTableStore((s) => s.pkg);
  const pieces = useTableStore((s) => s.pieces);
  const selectedPieceId = useTableStore((s) => s.selectedPieceId);
  const viewerSeatId = useTableStore((s) => s.viewerSeatId);
  const modifiers = useTableStore((s) => s.modifiers);
  const unlockMode = useTableStore((s) => s.unlockMode);
  const statusMessage = useTableStore((s) => s.statusMessage);

  const selectPiece = useTableStore((s) => s.selectPiece);
  const rotatePiece = useTableStore((s) => s.rotatePiece);
  const commitGhost = useTableStore((s) => s.commitGhost);
  const cancelGhost = useTableStore((s) => s.cancelGhost);
  const toggleGhostShare = useTableStore((s) => s.toggleGhostShare);
  const toggleCardFace = useTableStore((s) => s.toggleCardFace);

  const viewerActor = viewerSeatId ?? "spectator";
  const isVisibleGhost = (p: (typeof pieces)[string] | undefined) =>
    Boolean(p?.ghost && (p.ghost.shared || p.ghost.byPlayerId === viewerActor));

  const activeGhost =
    (selectedPieceId && isVisibleGhost(pieces[selectedPieceId])
      ? pieces[selectedPieceId]
      : null) ??
    Object.values(pieces).find((p) => isVisibleGhost(p)) ??
    null;

  const ghostTemplate = activeGhost
    ? resolvePieceTemplate(pkg, activeGhost.templateId)
    : null;

  const selectedPiece = selectedPieceId ? pieces[selectedPieceId] : null;
  const selectedTemplate = selectedPiece
    ? resolvePieceTemplate(pkg, selectedPiece.templateId)
    : null;
  const selectedSupportsFlip = Boolean(
    selectedTemplate &&
      (selectedTemplate.allowToggleVisibility || selectedTemplate.kind === "card"),
  );

  const activeSeat = pkg.seats.find((s) => s.id === viewerSeatId) ?? null;
  const viewerHandCards = viewerSeatId
    ? Object.values(pieces).filter(
        (p) => p.zone === "hand" && p.ownerSeatId === viewerSeatId && p.ghost === null,
      )
    : [];

  const hasAnyCardFeature =
    Object.values(pkg.templates).some((t) => t.kind === "card") ||
    Object.values(pieces).some(
      (p) => resolvePieceTemplate(pkg, p.templateId)?.kind === "card",
    );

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
              ? "Alt押下中: ロック済みパーツを一時移動可（離すと再ロック）"
              : "ロック解除モード ON"}
          </span>
        )}
        {statusMessage && !modifiers.shift && !modifiers.space && (
          <span className="rounded-full border border-stone-700/70 bg-stone-900/80 px-3 py-0.5 text-xs text-stone-300 backdrop-blur-sm">
            {statusMessage}
          </span>
        )}
      </div>

      {/* Active Ghost Confirmation & Share Toggle Bar */}
      {activeGhost && activeGhost.ghost && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-sky-400/50 bg-stone-900/92 px-4 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2 pr-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" />
            <span className="text-xs font-semibold text-sky-200">仮置き中</span>
            <span className="text-sm font-medium text-stone-100">
              {activeGhost.customLabel || ghostTemplate?.label || "タイル"}
            </span>
          </div>

          <div className="h-5 w-px bg-stone-700" />

          <button
            type="button"
            onClick={() => rotatePiece("ccw", activeGhost.id)}
            title="反時計回りに回転 (Q)"
            className="rounded-lg border border-stone-600/80 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-100 transition hover:bg-stone-700"
          >
            ↺ 左回転 (Q)
          </button>
          <button
            type="button"
            onClick={() => rotatePiece("cw", activeGhost.id)}
            title="時計回りに回転 (R / E)"
            className="rounded-lg border border-stone-600/80 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-100 transition hover:bg-stone-700"
          >
            ↻ 右回転 (R)
          </button>

          <div className="h-5 w-px bg-stone-700" />

          <button
            type="button"
            onClick={() => toggleGhostShare(activeGhost.id)}
            title="他プレイヤーの画面にこの仮置きを表示するか切り替えます"
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              activeGhost.ghost.shared
                ? "border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                : "border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
            }`}
          >
            {activeGhost.ghost.shared ? "👁 全員に共有中" : "🙈 自分のみ表示"}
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
            戻す (Esc)
          </button>
        </div>
      )}

      {/* Selected non-ghost piece quick action bar */}
      {!activeGhost && selectedPiece && selectedTemplate && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-stone-900/88 px-3 py-1.5 text-xs text-stone-200 shadow-lg backdrop-blur-md">
          <span className="font-medium text-amber-300">
            選択中: {selectedPiece.customLabel || selectedTemplate.label || selectedPiece.templateId}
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
          {selectedSupportsFlip && (
            <button
              type="button"
              onClick={() => toggleCardFace(selectedPiece.id)}
              className={`rounded px-2.5 py-0.5 font-semibold transition ${
                selectedPiece.faceUp
                  ? "bg-emerald-600/30 text-emerald-200 ring-1 ring-emerald-500/60 hover:bg-emerald-600/40"
                  : "bg-amber-600/30 text-amber-200 ring-1 ring-amber-500/60 hover:bg-amber-600/40"
              }`}
            >
              {selectedPiece.faceUp ? "公開中（表）→ 裏にする (F)" : "🔒 非公開（裏）→ 表にする (F)"}
            </button>
          )}
        </div>
      )}

      {/* 2D Hand Assist HUD (collapsible) */}
      {hasAnyCardFeature && (
        <div className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-stone-700/75 bg-stone-900/88 px-3 py-2 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setHandOpen((v) => !v)}
              className="flex items-center gap-2 text-xs font-semibold text-stone-200 hover:text-white"
            >
              <span>{handOpen ? "▾" : "▸"}</span>
              {activeSeat ? (
                <>
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activeSeat.color }}
                  />
                  <span>{activeSeat.name} の手札</span>
                  <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300">
                    {viewerHandCards.length} 枚
                  </span>
                </>
              ) : (
                <span className="text-stone-400">観戦席視点（他席の伏せカードは裏面のみ表示）</span>
              )}
            </button>
            <span className="text-[11px] text-stone-400">
              カード選択中に <strong className="text-stone-200">F</strong> キーで表／裏切替
            </span>
          </div>

          {handOpen && activeSeat && (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {viewerHandCards.length === 0 ? (
                <div className="w-full py-2 text-center text-xs text-stone-400">
                  手札はありません（盤面上部の資源サプライ・発展カード山札をクリックして引けます）
                </div>
              ) : (
                viewerHandCards.map((card) => {
                  const tpl = resolvePieceTemplate(pkg, card.templateId);
                  const label = card.customLabel || tpl?.label || card.templateId;
                  const color = card.customColor || tpl?.color || "#57534e";
                  const isSelected = selectedPieceId === card.id;

                  return (
                    <div
                      key={card.id}
                      onClick={() => selectPiece(card.id)}
                      className={`flex min-w-[120px] cursor-pointer flex-col justify-between rounded-xl border p-2 transition ${
                        isSelected
                          ? "border-amber-400 bg-stone-800 ring-1 ring-amber-400/50"
                          : "border-stone-700/80 bg-stone-800/70 hover:border-stone-500"
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-3 w-3 shrink-0 rounded-full border border-white/25"
                          style={{ backgroundColor: color }}
                        />
                        <span className="truncate text-xs font-semibold text-stone-100">
                          {label}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            card.faceUp
                              ? "bg-emerald-950/90 text-emerald-300"
                              : "bg-amber-950/90 text-amber-300"
                          }`}
                        >
                          {card.faceUp ? "公開(表)" : "🔒 非公開"}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCardFace(card.id);
                          }}
                          className="rounded bg-stone-700 px-1.5 py-0.5 text-[10px] font-semibold text-stone-100 transition hover:bg-stone-600"
                        >
                          表/裏
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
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
              <strong className="text-stone-100">左ドラッグ</strong>: 移動
            </span>
            <span>
              <strong className="text-stone-100">Shift+左</strong>: 自由配置
            </span>
            <span>
              <strong className="text-stone-100">Alt+左</strong>: ロック解除移動
            </span>
            <span>
              <strong className="text-stone-100">R/E・Q</strong>: 回転
            </span>
            <span>
              <strong className="text-stone-100">F</strong>: カード表裏
            </span>
            <span>
              <strong className="text-stone-100">山札/トレイクリック</strong>: 1枚引く
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
