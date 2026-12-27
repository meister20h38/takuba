# ARCHITECTURE.md — システム設計・データ構造・同期仕様

## 1. 技術スタック

フロントエンドとバックエンド間でTypeScript型定義を完全共有するため、モノレポ構成を採用する。

- **パッケージ管理**: `pnpm` workspaces（または `npm` workspaces）
- **Frontend (`apps/web`)**:
  - Vite + React 19 + TypeScript
  - 3D描画: `three`, `@react-three/fiber`, `@react-three/drei`
  - 3Dダイス物理（ダイス専用）: `@react-three/rapier`（または `@dimforge/rapier3d-compat`）
  - 状態管理: `zustand`
  - スタイリング: Tailwind CSS
- **Backend (`apps/server`)**:
  - Node.js + TypeScript
  - WebSocket: `ws`（軽量・明示的なイベント設計）
  - HTTP API（ルーム作成・スナップショット保存用）: `hono` または `express`
  - 永続化: ローカルJSONファイル保存（必要に応じてSQLiteへ差し替え可能なリポジトリ層で抽象化）
- **Shared (`packages/shared`)**:
  - ゲームパッケージ定義型、卓上状態型、WebSocketメッセージ型、スナップ計算ユーティリティ（フロント・サーバー共通ロジック）

---

## 2. ディレクトリ構成

```text
virtual-tabletop/
├── package.json
├── pnpm-workspace.yaml
├── docs/
│   ├── SPEC.md
│   ├── ARCHITECTURE.md
│   └── PLAN.md
├── packages/
│   └── shared/
│       └── src/
│           ├── types/
│           │   ├── package.ts     # ゲームパッケージ（カートリッジ）型
│           │   ├── state.ts       # RoomState / PieceState / DeckState
│           │   └── protocol.ts    # WebSocket C2S / S2C イベント型
│           ├── snap/
│           │   └── snapMath.ts    # square_grid / hex_grid / node_list の最寄り計算
│           └── index.ts
├── apps/
│   ├── web/
│   │   └── src/
│   │       ├── game-packages/     # 検証用JSON定義（ludo / carcassonne / catan-like）
│   │       ├── store/             # Zustand（卓上状態・UI状態・ローカル履歴）
│   │       ├── components/
│   │       │   ├── scene/         # 3Dテーブル、カメラ制御、駒・タイル、ダイス、ピン
│   │       │   └── hud/           # 上部バー、2D手元HUD、右サイドパネル、ロビー
│   │       ├── network/           # WebSocketクライアント・スロットリング送信
│   │       └── App.tsx
│   └── server/
│       └── src/
│           ├── room/              # RoomManager、Undo/Redoスタック、秘匿フィルタ
│           ├── storage/           # スナップショット保存・復元
│           └── index.ts
```

---

## 3. コアデータ型定義 (`packages/shared`)

### 3.1 ゲームパッケージ（カートリッジ）型

ルドー・カルカソンヌ・カタンを同一エンジンで読み込むための共通スキーマ。

```ts
export type Vec3 = [number, number, number];

export type SnapSystemDef =
  | {
      id: string;
      type: "square_grid";
      cellSize: number;
      origin: [number, number];
      snapRadius: number;
    }
  | {
      id: string;
      type: "hex_grid";
      radius: number; // 六角形の外接円半径
      origin: [number, number];
      targets: Array<"center" | "vertex" | "edge">;
      snapRadius: number;
    }
  | {
      id: string;
      type: "node_list";
      nodes: Array<{ id: string; x: number; z: number }>;
      snapRadius: number;
    };

export type PieceKind = "piece" | "tile" | "card" | "token";

export interface PieceTemplate {
  id: string;
  kind: PieceKind;
  label?: string;
  mesh: "box" | "cylinder" | "cone" | "hex" | "card";
  size: Vec3; // [width, height, depth]
  color?: string;
  frontTexture?: string;
  backTexture?: string;
  rotateStepDeg: number;          // 例: 90 (カルカソンヌ), 60 (カタン道), 0 (回転不要)
  snapTargets?: Array<"cell" | "center" | "vertex" | "edge" | "node">;
  autoLockOnCommit: boolean;      // trueなら確定時に自動で locked: true
  useGhostOnDraw?: boolean;       // trueなら山札から引いた直後に仮置き状態にする
  allowToggleVisibility?: boolean; // trueなら F キーで faceUp 切替可能
}

export type DeckDisplayMode = "stack" | "blind_tray";

export interface DeckDef {
  id: string;
  label: string;
  position: Vec3;
  cardTemplateIds: string[]; // 山札に含まれるテンプレートID一覧
  drawMode: "to_hand" | "as_ghost";
  displayMode?: DeckDisplayMode; // デフォルト "stack"。"blind_tray" は箱の蓋トレイ表示
  traySize?: [number, number];   // displayMode === "blind_tray" 時のトレイ内寸 [width, depth]
}

export interface SeatDef {
  id: string;       // "red" | "blue" | "green" | "yellow" 等
  name: string;
  color: string;
  handCenter: Vec3; // 3D手元エリアの中心座標
  handRotationY: number;
}

export interface GamePackage {
  id: string;
  name: string;
  tableSize: [number, number]; // [width, depth]
  boardTexture?: string;
  dice: { count: number; sides: number };
  seats: SeatDef[];
  snapSystems: SnapSystemDef[];
  templates: Record<string, PieceTemplate>;
  decks: DeckDef[];
  initialPieces: Array<{
    templateId: string;
    position: Vec3;
    rotationY?: number;
    ownerSeatId?: string | null;
    zone: "board" | "hand" | "supply";
    faceUp?: boolean;
    locked?: boolean;
  }>;
}
```

### 3.2 ランタイム状態型（同期対象）

```ts
export interface GhostState {
  byPlayerId: string;
  shared: boolean; // true: 全員へ半透明表示 / false: 本人のみ表示
  originZone: "board" | "hand" | "supply" | "deck";
  originDeckId?: string;
  originPosition: Vec3;
}

export interface PieceState {
  id: string;
  templateId: string;
  customLabel?: string; // 白紙パーツ用
  customColor?: string; // 白紙パーツ用
  position: Vec3;
  rotationY: number;    // ラジアン
  zone: "board" | "hand" | "supply";
  ownerSeatId: string | null;
  faceUp: boolean;      // false の場合、ownerSeatId 以外のクライアントへは中身を秘匿
  locked: boolean;      // true の場合、通常左ドラッグ不可
  grabbedBy: string | null;
  ghost: GhostState | null;
}

export interface DeckTraySlot {
  slotId: string;
  x: number;         // トレイ中心からの相対X座標
  z: number;         // トレイ中心からの相対Z座標
  rotationY: number; // 微角度ブレ（ラジアン）
  order: number;     // Z-fighting防止用の微小段差順
}

export interface DeckState {
  id: string;
  label: string;
  position: Vec3;
  drawMode: "to_hand" | "as_ghost";
  displayMode: DeckDisplayMode;
  traySize?: [number, number];
  traySlots?: DeckTraySlot[]; // displayMode === "blind_tray" 時の公開用見た目スロット（中身 templateId は含めない）
  cardTemplateIds: string[];  // サーバー側で実体を保持（クライアントには配信しない）
}

export interface PlayerSession {
  playerId: string;
  displayName: string;
  seatId: string | null; // null は観戦席
  connected: boolean;
}

export interface ScoreEntry {
  id: string;
  label: string;
  color?: string;
  value: number;
}

export interface RoomState {
  roomId: string;
  packageId: string;
  version: number; // 楽観的順序制御用インクリメント番号
  players: Record<string, PlayerSession>;
  pieces: Record<string, PieceState>;
  decks: Record<string, Omit<DeckState, "cardTemplateIds"> & { remainingCount: number }>;
  scores: ScoreEntry[];
  diceValues: number[];
}
```

---

## 4. 3ゲーム分のスナップ計算方針 (`snapMath.ts`)

1. **`square_grid`（カルカソンヌ）**:
   - `x`, `z` を `cellSize` で丸めた格子中心との距離が `snapRadius` 以内なら吸着。
2. **`hex_grid`（カタン）**:
   - Axial座標 `(q, r)` を用いて周辺ヘックスの **中心 (`center`)**・**6頂点 (`vertex`)**・**6辺の中点 (`edge`)** を候補生成。
   - 対象ピースの `snapTargets` に合致する候補のうち距離最小かつ `snapRadius` 以内の点へ吸着。
   - `edge` に吸着時は、その辺の角度（0°, 60°, 120°）に最も近い角度へ自動スナップすると道の配置が極めて快適になる。
3. **`node_list`（ルドー）**:
   - 定義された座標配列からユークリッド距離最小かつ `snapRadius` 以内のノードへ吸着。
4. **`Shift` 押下時**:
   - スナップ計算をバイパスし、レイキャスト交点の平面座標をそのまま返す。

---

## 5. WebSocket同期・秘匿制御・Undo設計

### 5.1 イベント一覧

#### Client → Server (`C2SMessage`)
| `type` | 主なペイロード | 説明 |
| :--- | :--- | :--- |
| `room:join` | `{ displayName, seatId }` | 入室・着席／観戦選択 |
| `room:select_seat` | `{ seatId }` | 席替え・観戦切替 |
| `room:load_package` | `{ packageId }` | 卓上のゲーム切替（リセット展開） |
| `piece:grab` | `{ pieceId, bypassLock }` | 掴み権（`grabbedBy`）の取得 |
| `piece:move` | `{ pieceId, position, rotationY }` | ドラッグ中座標更新（クライアント側で 30〜50ms スロットリング） |
| `piece:drop` | `{ pieceId, position, rotationY, zone, ownerSeatId }` | ドロップ確定（履歴記録対象） |
| `piece:commit` | `{ pieceId }` | 仮置きを実体化（`ghost = null`, 必要に応じ `locked = true`） |
| `piece:cancel_ghost` | `{ pieceId }` | 仮置きを破棄して元の場所／山札へ戻す |
| `piece:toggle_ghost_share` | `{ pieceId, shared }` | 仮置きの全員共有／自分のみ表示を切替 |
| `piece:spawn_blank` | `{ kind, label, color, position }` | ハウスルール用ブランクパーツ生成 |
| `card:toggle_face` | `{ pieceId }` | `faceUp` の公開／非公開切替 |
| `deck:draw` | `{ deckId, slotId? }` | 山札から1枚引く（`to_hand` または `as_ghost`）。`blind_tray` 時はホバー選択した `slotId` を指定 |
| `deck:shuffle` | `{ deckId }` | 山札シャッフル（`blind_tray` 時は「混ぜる」として中身と `traySlots` の位置・角度を再生成） |
| `score:update` | `{ scoreId, delta }` / `{ label }` | 自由スコアメモの追加・増減 |
| `dice:roll_start` | `{ count, sides }` | ダイス振り開始通知 |
| `dice:roll_sync` | `{ transforms, settled, values? }` | ロール実行クライアントのRapier結果同期 |
| `cursor:move` | `{ position }` | 3Dカーソル座標共有（50msスロットリング、履歴対象外） |
| `table:pin` | `{ position }` | 指差しピン発光イベント |
| `history:undo` / `history:redo` | `{}` | 卓状態の巻き戻し・やり直し |

#### Server → Client (`S2CMessage`)
| `type` | 説明 |
| :--- | :--- |
| `room:snapshot` | 入室時・Undo時・ゲーム切替時に、**受信者向けに秘匿マスク済みの全状態**を送信 |
| `room:patch` | 個別操作の差分更新（秘匿マスク適用後） |
| `cursor:update` | 他プレイヤーの3Dカーソル位置（軽量・非永続） |
| `table:pin` | 指差しピンの位置・色・プレイヤー名 |
| `dice:roll_sync` | ダイスの位置・クォータニオン・確定出目のブロードキャスト |

### 5.2 サーバー側秘匿フィルタリング (`sanitizeStateForPlayer`)
サーバーは全カードの実体と山札配列を保持するが、送信前に各プレイヤーごとに以下を変換する。

1. **伏せカード (`faceUp === false`)**:
   - 受信者の `seatId !== piece.ownerSeatId` の場合、`templateId` を `"__HIDDEN_CARD__"` に置換して送信（クライアントは裏面のみ描画）。
2. **非公開仮置き (`piece.ghost !== null && piece.ghost.shared === false`)**:
   - 受信者の `playerId !== piece.ghost.byPlayerId` の場合、その `piece` 自体を配信対象から除外する。
3. **山札・箱の蓋トレイ (`decks`)**:
   - 中身の `cardTemplateIds` 配列は一切クライアントへ送信せず、`remainingCount` のみ送る。
   - `displayMode === "blind_tray"` の場合は、各裏向きタイルの見た目配置を表す `traySlots`（`slotId`, `x`, `z`, `rotationY`, `order`）のみを配信し、対応する `templateId` はサーバー側でのみ保持する。プレイヤーが任意の `slotId` を引いた瞬間にのみサーバー側で中身を確定・紐づけて生成する（非公開仮置きの場合は本人以外へさらに除外）。

### 5.3 ダイス物理の同期方針（MVP）
身内プレイ前提のため、サーバー側WASM負荷を避けつつ全画面で同じ転がり方を見せる方式を採用する。
- ダイスを振ったクライアントがローカルのRapierで物理シミュレーションを実行する。
- 実行中は30ms間隔で各ダイスの位置・クォータニオンを `dice:roll_sync` でブロードキャストし、他クライアントは補間描画する。
- 停止時に確定出目 (`values`) を確定送信し、ルーム状態へ反映する。

### 5.4 Undo / Redo 履歴設計
- サーバー側（Phase 1〜3のフロント単体時はZustandストア内）に、確定イベントごとのスナップショットをリングバッファ（最大50件）で保持する。
- **履歴に積まないもの**: `piece:move`（ドラッグ途中）、`cursor:move`、`table:pin`、`dice:roll_sync`（途中フレーム）。
- **履歴に積むもの**: `piece:drop`, `piece:commit`, `card:toggle_face`, `deck:draw`, `piece:spawn_blank`, `score:update`。