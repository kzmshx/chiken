// ホーム（ADR-0031）。インプットから始めるエクスポート（start: sources）は、範囲のまとまりの表紙（まとまりが 1 つでなければライブラリ）、
// ほかは計画・着手・地図・ライブラリの要約を出す。

import { useStore } from '../state';
import { SourceHomeView } from './SourceHomeView';
import { SummaryView } from './SummaryView';

export function HomeView() {
  const { p } = useStore();
  return p.front.home === 'cover' ? <SourceHomeView /> : <SummaryView />;
}
