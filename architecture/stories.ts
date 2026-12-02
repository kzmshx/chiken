// ストーリー: 使う人が、いつ、何を決めるために、どの段とつながりを見るか（ADR-0033）。機能と画面の道標にする。
// 1 つのストーリーは、決める作業の 1 つにあたる。決める順に並べる。
//
// 語はドメインモデル（schema/model.ts）から取る。
// - 見るもの・判断の材料などは、ENTITIES の名前（'Problem'）か、その項目（'Action.sp'）で書く。モデルで名前を変えると型の誤りになる
// - 地の文（name・when）のドメインの語は {Problem} の形で埋め込む。文書に書き出すときに、モデルの表示名（課題）に置き換える
// - 地の文に言い換え（SYNONYMS）が出たら、pnpm arch が止める
// 公開のリポジトリなので、一般化して書く。社内の方針や個別の課題は書かない。
//
// tools/arch.ts が検査し、docs/stories.md に書き出す。

import type { z } from 'zod';
import type { ENTITIES } from '../schema/model';
import type { Scene } from '../schema/vocab';

export type Entity = keyof typeof ENTITIES;
type FieldOf<E extends Entity> = keyof z.infer<(typeof ENTITIES)[E]> & string;
// もの（'Problem'）か、その項目（'Action.sp'）
export type Ref = Entity | { [E in Entity]: `${E}.${FieldOf<E>}` }[Entity];

export interface Story {
  id: string; // S と 2 桁の数
  name: string; // 決める作業。地の文
  when: string; // どんなときか。地の文
  sees: Ref[]; // 見るものとつながり
  groupBy: Ref | null; // 何でまとめて見るか
  weighs: Ref[]; // 判断の材料
  needs: string[]; // 前に済んでいるストーリー（ID）
  scene: Scene | null; // 今それを支える場面。空きなら null
  avoid: Ref[]; // この作業で見せないもの
}

// 地の文に書かない言い換え。ドメインの語は {…} で埋め込む
export const SYNONYMS: Partial<Record<Entity, string[]>> = {
  Goal: ['目標'],
  Problem: ['問題', 'イシュー'],
  Action: ['タスク', 'PBI', 'チケット'],
  Source: ['ソース', '情報源'],
};

export const stories: Story[] = [
  {
    id: 'S01',
    name: '{Goal}を立てる',
    when: '上の構想と、強く感じている{Problem}から、次に目指す姿を決めたいとき',
    sees: ['Goal', 'Problem', 'Insight', 'InsightLink', 'GoalLink'],
    groupBy: 'Source',
    weighs: ['Source.role', 'Insight.text', 'InsightLink.reason', 'Problem.concern', 'GoalLink.reason'],
    needs: [],
    scene: 'plan',
    avoid: ['Action', 'ActionLink'],
  },
  {
    id: 'S02',
    name: '{Problem}を{Goal}に束ねる',
    when: '{Goal}を立てたあとに、その障壁になっている{Problem}を集めるとき',
    sees: ['Goal', 'Problem', 'GoalLink', 'ProblemLink'],
    groupBy: 'Goal',
    weighs: ['GoalLink.reason', 'ProblemLink.kind'],
    needs: ['S01'],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S03',
    name: '{Problem}の優先を決める',
    when: '{Problem}どうしの前後を俯瞰して、どれから解くかを決めたいとき',
    sees: ['Problem', 'ProblemLink'],
    groupBy: 'Goal',
    weighs: ['InsightLink.reason', 'Source.role', 'ProblemLink.kind', 'Action.sp'],
    needs: ['S02'],
    scene: 'map',
    avoid: ['ActionLink'],
  },
  {
    id: 'S04',
    name: '{Problem}を解く重さを見積もる',
    when: '優先を決めるのに、{Problem}の中の{Approach}と{Action}の大きさが要るとき',
    sees: ['Problem', 'Approach', 'Action', 'ActionLink'],
    groupBy: 'Problem',
    weighs: ['Action.sp', 'Approach.why'],
    needs: [],
    scene: 'map',
    avoid: [],
  },
  {
    id: 'S05',
    name: '{Action}を{Milestone}に入れる',
    when: '着手する{Goal}が決まったあとに、その中の{Action}を検討して{Milestone}に振るとき',
    sees: ['Goal', 'Action', 'Milestone'],
    groupBy: 'Goal',
    weighs: ['Milestone.capacity', 'Goal.budget', 'Action.sp', 'ActionLink'],
    needs: ['S03', 'S04'],
    scene: 'plan',
    avoid: [],
  },
  {
    id: 'S06',
    name: '{Milestone}を俯瞰する',
    when: '{Milestone}に入れた{Action}が、どの{Goal}にどれだけ振られているかを見るとき',
    sees: ['Milestone', 'Goal', 'Action'],
    groupBy: 'Goal',
    weighs: ['Milestone.capacity', 'Goal.budget', 'Action.sp', 'Action.status'],
    needs: ['S05'],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S07',
    name: '今日やる{Action}を選ぶ',
    when: '前に要る{Action}が済んで、今始められるものから 1 つ選ぶとき',
    sees: ['Action', 'ActionLink'],
    groupBy: 'Goal',
    weighs: ['Action.status', 'ActionLink.kind', 'Action.milestone'],
    needs: ['S05'],
    scene: 'now',
    avoid: [],
  },
  {
    id: 'S08',
    name: '{Goal}の進み具合を見る',
    when: '{Goal}の中の{Problem}・{Approach}・{Action}が、どこまで進んだかを見るとき',
    sees: ['Goal', 'Problem', 'Approach', 'Action'],
    groupBy: 'Goal',
    weighs: ['Action.status', 'Action.sp', 'Action.hours', 'Problem.status'],
    needs: ['S05'],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S09',
    name: '{Problem}をレビューする',
    when: '{Problem}が上の構想に照らして大事か、どの{Insight}を手がかりにしているかを確かめるとき',
    sees: ['Problem', 'Insight', 'InsightLink', 'Source', 'GoalLink'],
    groupBy: 'Goal',
    weighs: ['GoalLink.reason', 'Problem.why', 'Problem.status', 'InsightLink.reason', 'InsightLink.by', 'Insight.scope'],
    needs: ['S02'],
    scene: 'map',
    avoid: ['Action'],
  },
  {
    id: 'S10',
    name: '{Insight}を読み返す',
    when: '取り込んだ{Source}から拾った{Insight}を、{Problem}を考える手がかりとして読み返すとき',
    sees: ['Source', 'Insight', 'SourceLink'],
    groupBy: 'Source.collection',
    weighs: ['Insight.kind', 'Insight.author', 'Source.taken'],
    needs: [],
    scene: 'library',
    avoid: [],
  },
];
