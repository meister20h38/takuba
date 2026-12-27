import { useState, type FormEvent } from "react";
import { useTableStore, type BlankPieceShape } from "../../store/tableStore";

const COLOR_SWATCHES = [
  "#d94f3d",
  "#3b82f6",
  "#eab308",
  "#10b981",
  "#a855f7",
  "#ec4899",
  "#f59e0b",
  "#e7e5e4",
];

export function RightSidePanel() {
  const open = useTableStore((s) => s.rightPanelOpen);
  const seats = useTableStore((s) => s.pkg.seats);
  const pieces = useTableStore((s) => s.pieces);
  const viewerSeatId = useTableStore((s) => s.viewerSeatId);
  const scores = useTableStore((s) => s.scores);
  const actionLog = useTableStore((s) => s.actionLog);

  const toggleRightPanel = useTableStore((s) => s.toggleRightPanel);
  const setViewerSeatId = useTableStore((s) => s.setViewerSeatId);
  const spawnBlankPiece = useTableStore((s) => s.spawnBlankPiece);
  const addScoreEntry = useTableStore((s) => s.addScoreEntry);
  const adjustScore = useTableStore((s) => s.adjustScore);
  const setScoreValue = useTableStore((s) => s.setScoreValue);
  const removeScoreEntry = useTableStore((s) => s.removeScoreEntry);
  const resetScores = useTableStore((s) => s.resetScores);

  // Blank piece form state
  const [shape, setShape] = useState<BlankPieceShape>("card");
  const [color, setColor] = useState("#f59e0b");
  const [blankLabel, setBlankLabel] = useState("");

  // New score entry input
  const [newScoreLabel, setNewScoreLabel] = useState("");

  if (!open) return null;

  const handleSpawnBlank = (e: FormEvent) => {
    e.preventDefault();
    spawnBlankPiece({ shape, color, label: blankLabel });
    setBlankLabel("");
  };

  const handleAddScore = (e: FormEvent) => {
    e.preventDefault();
    if (!newScoreLabel.trim()) return;
    addScoreEntry(newScoreLabel);
    setNewScoreLabel("");
  };

  return (
    <aside className="fixed bottom-3 right-3 top-16 z-30 flex w-80 flex-col overflow-hidden rounded-2xl border border-stone-700/80 bg-stone-900/92 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-stone-800 px-4 py-2.5">
        <span className="text-sm font-bold text-stone-100">卓サイドパネル</span>
        <button
          type="button"
          onClick={toggleRightPanel}
          className="rounded-lg px-2 py-0.5 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-100"
        >
          ✕ 閉じる
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3.5 text-xs">
        {/* Section 1: Seats / Local Perspective Switcher */}
        <section>
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            座席・視点一覧（空席のまま進行可）
          </h3>
          <div className="space-y-1">
            {seats.map((seat) => {
              const isActive = viewerSeatId === seat.id;
              const handCount = Object.values(pieces).filter(
                (p) => p.zone === "hand" && p.ownerSeatId === seat.id && p.ghost === null,
              ).length;
              return (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => setViewerSeatId(seat.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                    isActive
                      ? "border-amber-400/70 bg-amber-500/15 text-amber-200"
                      : "border-stone-800 bg-stone-800/50 text-stone-200 hover:bg-stone-800"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white/25"
                      style={{ backgroundColor: seat.color }}
                    />
                    {seat.name}
                  </span>
                  <span className="text-[11px] text-stone-400">
                    手札 {handCount}枚 {isActive ? "• 視点中" : ""}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setViewerSeatId(null)}
              className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                viewerSeatId === null
                  ? "border-amber-400/70 bg-amber-500/15 text-amber-200"
                  : "border-stone-800 bg-stone-800/50 text-stone-300 hover:bg-stone-800"
              }`}
            >
              <span className="font-medium">👁 観戦席</span>
              <span className="text-[11px] text-stone-400">
                {viewerSeatId === null ? "視点中（秘匿確認）" : "伏せ札非表示"}
              </span>
            </button>
          </div>
        </section>

        {/* Section 2: Free Score Memo */}
        <section className="border-t border-stone-800 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              自由スコアメモ
            </h3>
            <button
              type="button"
              onClick={resetScores}
              className="rounded px-1.5 py-0.5 text-[10px] text-stone-400 hover:bg-stone-800 hover:text-stone-200"
            >
              全リセット
            </button>
          </div>

          <div className="space-y-1.5">
            {scores.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-1.5 rounded-lg border border-stone-800 bg-stone-800/60 px-2 py-1.5"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color ?? "#a8a29e" }}
                  />
                  <span className="truncate font-medium text-stone-100">{entry.label}</span>
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => adjustScore(entry.id, -1)}
                    className="h-6 w-6 rounded bg-stone-700 font-bold text-stone-100 hover:bg-stone-600"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    value={entry.value}
                    onChange={(e) => setScoreValue(entry.id, Number(e.target.value))}
                    aria-label={`${entry.label}のスコア`}
                    className="w-12 rounded border border-stone-700 bg-stone-900 py-0.5 text-center font-semibold text-amber-300 outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => adjustScore(entry.id, 1)}
                    className="h-6 w-6 rounded bg-stone-700 font-bold text-stone-100 hover:bg-stone-600"
                  >
                    ＋
                  </button>
                  <button
                    type="button"
                    onClick={() => removeScoreEntry(entry.id)}
                    title="項目を削除"
                    className="ml-0.5 px-1 text-stone-500 hover:text-red-400"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddScore} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={newScoreLabel}
              onChange={(e) => setNewScoreLabel(e.target.value)}
              placeholder="任意項目を追加（例: 最長交易路）"
              className="flex-1 rounded-lg border border-stone-700 bg-stone-950/80 px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="rounded-lg bg-stone-700 px-2.5 py-1.5 font-semibold text-stone-100 transition hover:bg-stone-600"
            >
              追加
            </button>
          </form>
        </section>

        {/* Section 3: Universal Blank Piece Spawner */}
        <section className="border-t border-stone-800 pt-4">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            汎用ブランクパーツ発行
          </h3>
          <form onSubmit={handleSpawnBlank} className="space-y-2.5">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-800 p-1">
              {(
                [
                  { id: "card", label: "カード" },
                  { id: "token", label: "チップ" },
                  { id: "piece", label: "駒" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setShape(item.id)}
                  className={`rounded-md py-1 text-xs font-semibold transition ${
                    shape === item.id
                      ? "bg-amber-600 text-white"
                      : "text-stone-300 hover:bg-stone-700"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`色 ${swatch}`}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    color === swatch ? "scale-110 border-white" : "border-stone-700"
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                title="任意の色を選択"
                className="h-6 w-7 cursor-pointer rounded border border-stone-700 bg-transparent"
              />
            </div>

            <input
              type="text"
              value={blankLabel}
              onChange={(e) => setBlankLabel(e.target.value)}
              placeholder="表面ラベル（例: 特別ルール / 港2:1）"
              className="w-full rounded-lg border border-stone-700 bg-stone-950/80 px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-400"
            />

            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-emerald-500 active:scale-[0.99]"
            >
              ＋ 卓上へブランクパーツを発行
            </button>
          </form>
        </section>

        {/* Section 4: Lightweight Local Action Log */}
        <section className="border-t border-stone-800 pt-4">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
            簡易操作ログ
          </h3>
          <ul className="max-h-40 space-y-1 overflow-y-auto pr-1 text-[11px] text-stone-300">
            {actionLog.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-2 rounded bg-stone-800/40 px-2 py-1"
              >
                <span className="leading-snug">{item.text}</span>
                <span className="shrink-0 font-mono text-[10px] text-stone-500">
                  {item.time}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
