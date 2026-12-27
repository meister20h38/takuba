import type { GamePackage } from "@takuba/shared";
import { CARCASSONNE_PACKAGE } from "./carcassonne";
import { LUDO_PACKAGE } from "./ludo";

export interface GamePackageMeta {
  pkg: GamePackage;
  subtitle: string;
  description: string;
  tags: string[];
}

export const PHASE2_GAME_PACKAGES: GamePackageMeta[] = [
  {
    pkg: CARCASSONNE_PACKAGE,
    subtitle: "正方形グリッド + 箱の蓋トレイ",
    description:
      "箱の蓋トレイに散らばった裏向きタイルから好きな1枚を仮置きで引き、90°回転して配置・確定ロック。ミープルは Shift+左ドラッグでタイル上の任意位置に配置できます。",
    tags: ["正方形スナップ", "箱の蓋トレイ (24枚)", "自動ロック", "4色ミープル"],
  },
  {
    pkg: LUDO_PACKAGE,
    subtitle: "ノード列スナップ + 1D6ダイス",
    description:
      "十字経路・4色スタート待機・ゴールレーンの各マスへ吸着するルドー系ボード。物理3Dダイス（1D6/2D6切替可）と4色×4駒で遊べます。",
    tags: ["ノード列スナップ", "1D6 物理ダイス", "4色×4駒"],
  },
];

export const DEFAULT_GAME_PACKAGE = CARCASSONNE_PACKAGE;
