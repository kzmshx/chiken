// Icons of the value lists (medium, collection kind). Names are ICONS in src/domain/fixed-values.ts. Shown with the display name, never told apart by color alone (ADR-0016)

import {
  Book, Calendar, CircleHelp, Code, FileText, Files, FlaskConical, Globe, GraduationCap, Image, Layers, Library, Lightbulb,
  Mail, MessagesSquare, Mic, MonitorPlay, Newspaper, NotebookPen, Podcast, Presentation, ScrollText, Users, Video, Wrench, type LucideIcon,
} from 'lucide-react';
import type { Icon } from '../data/source';
import type { VocabEntry } from '../../domain/types';

const ICON: Record<Icon, LucideIcon> = {
  presentation: Presentation, 'file-text': FileText, video: Video, podcast: Podcast, book: Book, 'graduation-cap': GraduationCap,
  files: Files, 'notebook-pen': NotebookPen, 'messages-square': MessagesSquare, users: Users, mic: Mic, 'monitor-play': MonitorPlay,
  newspaper: Newspaper, 'scroll-text': ScrollText, calendar: Calendar, library: Library, layers: Layers, wrench: Wrench,
  'flask-conical': FlaskConical, lightbulb: Lightbulb, globe: Globe, mail: Mail, image: Image, code: Code, 'circle-help': CircleHelp,
};

export function VocabIcon({ e, size = 14 }: { e: VocabEntry; size?: number }) {
  const C = ICON[(e.icon ?? 'circle-help') as Icon] ?? CircleHelp;
  return <C size={size} strokeWidth={1.75} aria-hidden className="shrink-0" />;
}

// Icon and display name
export function VocabTag({ e, className = '' }: { e: VocabEntry; className?: string }) {
  return <span className={`inline-flex min-w-0 items-center gap-1 ${className}`}><VocabIcon e={e} size={13} /><span className="truncate">{e.label}</span></span>;
}
