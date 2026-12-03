// Home (ADR-0031). An export starting from sources (start: sources) shows the cover of its collection in range (the library if not exactly one collection);
// others show the summary of plan, now, map and library.

import { useStore } from '../state/state';
import { SourceHomeView } from '../library/SourceHomeView';
import { SummaryView } from './SummaryView';

export function HomeView() {
  const { p } = useStore();
  return p.front.home === 'cover' ? <SourceHomeView /> : <SummaryView />;
}
