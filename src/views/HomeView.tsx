// ホーム（ADR-0007）。書き出しの目的で中身を変える。インプットの側から始める書き出しは、範囲のまとまりの表紙（まとまりが 1 つでなければライブラリ）、
// 課題の側から始める書き出しは、課題の地図の概要を出す。

import { useStore } from '../state';
import { SourceHomeView } from './SourceHomeView';
import { ProblemHomeView } from './ProblemHomeView';

export function HomeView() {
  const { p } = useStore();
  return p.sides.start === 'sources' ? <SourceHomeView /> : <ProblemHomeView />;
}
