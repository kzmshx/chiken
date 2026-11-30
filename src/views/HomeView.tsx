// ホーム（ADR-0007）。エクスポートの目的で中身を変える。インプットの側から始めるエクスポートは、範囲のまとまりの表紙（まとまりが 1 つでなければライブラリ）、
// 課題の側から始めるエクスポートは、課題の地図の概要を出す。

import { useStore } from '../state';
import { SourceHomeView } from './SourceHomeView';
import { ProblemHomeView } from './ProblemHomeView';

export function HomeView() {
  const { p } = useStore();
  return p.sides.start === 'sources' ? <SourceHomeView /> : <ProblemHomeView />;
}
