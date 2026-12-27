import { useEffect } from "react";
import { PHASE3_GAME_PACKAGES } from "../../game-packages";
import { useTableStore } from "../../store/tableStore";

export function GameSwitcherModal() {
  const open = useTableStore((s) => s.gameSwitcherOpen);
  const currentPkgId = useTableStore((s) => s.pkg.id);
  const setOpen = useTableStore((s) => s.setGameSwitcherOpen);
  const loadPackage = useTableStore((s) => s.loadPackage);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-stone-700 bg-stone-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-100">ゲーム切替</h2>
            <p className="mt-0.5 text-xs text-stone-400">
              切り替えると現在の卓面と Undo 履歴はリセットされます
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-400 hover:bg-stone-800 hover:text-stone-100"
          >
            ✕ 閉じる
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {PHASE3_GAME_PACKAGES.map(({ pkg, subtitle, description, tags }) => {
            const isCurrent = pkg.id === currentPkgId;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => loadPackage(pkg)}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition ${
                  isCurrent
                    ? "border-emerald-500/80 bg-emerald-950/30 ring-1 ring-emerald-500/40"
                    : "border-stone-700/80 bg-stone-800/60 hover:border-amber-400/60 hover:bg-stone-800"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold text-stone-100">{pkg.name}</span>
                  {isCurrent && (
                    <span className="rounded-full bg-emerald-600/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      プレイ中
                    </span>
                  )}
                </div>
                <span className="mt-1 text-xs font-medium text-amber-300/90">{subtitle}</span>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">{description}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-stone-900/80 px-2 py-0.5 text-[10px] text-stone-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
