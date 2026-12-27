import type { GamePackage } from "@takuba/shared";
import { CARCASSONNE_PACKAGE } from "./carcassonne";
import { LUDO_PACKAGE } from "./ludo";
import { CATAN_STANDARD_PACKAGE } from "./catan-standard";
import { CATAN_EXTENDED_PACKAGE } from "./catan-extended";

export interface GamePackageMeta {
  pkg: GamePackage;
  subtitle: string;
  description: string;
  tags: string[];
}

export const PHASE3_GAME_PACKAGES: GamePackageMeta[] = [
  {
    pkg: CARCASSONNE_PACKAGE,
    subtitle: "正方形グリッド + 箱の蓋トレイ",
    description:
      "広めの卓面でタイルを並べるカルカソンヌ系。箱の蓋トレイから好きな裏向きタイルを引いて90°回転・確定ロック、ミープルは Shift+左ドラッグで自由配置できます。",
    tags: ["正方形スナップ", "箱の蓋トレイ (24枚)", "自動ロック", "4色ミープル"],
  },
  {
    pkg: LUDO_PACKAGE,
    subtitle: "ノード列スナップ + 色別上がりポケット",
    description:
      "十字経路・4色スタート待機・各色4スロットの専用上がりポケットを備えたルドー系ボード。物理3Dダイスと4色×4駒で遊べます。",
    tags: ["ノード列スナップ", "色別上がりポケット", "1D6 物理ダイス"],
  },
  {
    pkg: CATAN_STANDARD_PACKAGE,
    subtitle: "六角グリッド (19ヘックス / 4席) + 2D6",
    description:
      "19ヘックスの標準盤面。開拓地・都市は頂点へ、道は辺へ60°自動向き合わせで吸着・自動ロック。手元資源カードの表裏公開制御と発展カード山札を備えます。",
    tags: ["六角スナップ", "頂点・辺・中心", "2D6", "手元カード公開制御"],
  },
  {
    pkg: CATAN_EXTENDED_PACKAGE,
    subtitle: "六角グリッド (30ヘックス / 6席拡張) + 2D6",
    description:
      "5〜6人拡張サイズの30ヘックス盤面と6席分の手元エリア・駒サプライ。2席を空席のまま4人でもそのまま自由に遊べます。",
    tags: ["30ヘックス拡張", "6席（空席運用可）", "2D6", "手元カード公開制御"],
  },
];

export const DEFAULT_GAME_PACKAGE = CATAN_STANDARD_PACKAGE;
