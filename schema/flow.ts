// マップの図の座標の形。ビルドのときに ELK で決め（node/export/flow.ts）、画面は描くだけにする。
// 図は 3 つある。アクションを領域と課題の枠でまとめたもの、アクションをまとめないもの、課題を領域の枠でまとめたもの。
// まとめない課題の図は、これまでどおり画面で層を付ける（src/model/map.ts の layoutOf）。

export const FLOW = {
  action: { w: 264, h: 116 }, // 中身は バッジの行 22 + 間 6 + 名前 3 行 63 + 上下の余白 20 = 111。少し余らせる
  problem: { w: 224, h: 148 },
  area: { padTop: 44, pad: 16, gap: 16 },
  group: { padTop: 40, pad: 12, gap: 12, layerGap: 40 }, // 課題の枠（アクションの図）と、領域の枠の中の層
  rootGap: 32,
  rootPad: 24,
} as const;

export interface FlowFrame {
  id: string; // 領域か課題の id
  kind: 'area' | 'problem' | 'note'; // note は枠を描かない見出しだけの範囲（まとめない課題の図の「つながらない課題」）
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FlowLayout {
  width: number;
  height: number;
  card: { w: number; h: number };
  frames: FlowFrame[];
  cards: Record<string, { x: number; y: number }>; // カードの id → 左上の座標
  routes: Record<string, { x: number; y: number }[]>; // 同じ枠の中のつながり（`from>to`）の折れ線。ELK がカードを避けて引いたもの
}

export interface Flows {
  actionsGrouped: FlowLayout;
  actionsFlat: FlowLayout;
  problemsGrouped: FlowLayout;
}
