// Commands on sources: add, list, set, write the points and the body, move, remove, and keep the cover and the images.

import { operations } from '../../operations';
import { usage } from '../args';
import { takeCover, type CoverImage } from '../cover';
import { notFound } from '../../runtime/errors';
import { ofKind, relOf, writeCmd, type Cmd } from '../command';
import { setCmd, rmCmd, made, textOf } from './item-verbs';

export const SOURCES: Record<string, Cmd> = {
  'source add': writeCmd({
    usage: '<medium> --id <short name> --title … --taken live|watched|read|skimmed [--collection <collection>] [--at <date or datetime>] [--taken-at <date>] [--type <note type>] [--action <action>] [--url …] [--org …] [--who …] [--file <file name>]',
    about: 'Create a source note. Dates are 2026-11-26 or 2026-11-26T10:40+09:00 with an offset. A note needs no --taken. A source inside an event with a time becomes a session. Record what you learned from an action with note --type record --action <action>. Write the summary (sum), takeaway (take) and key points (points) in the frontmatter of the note',
    flags: ['id', 'title', 'taken', 'collection', 'type', 'at', 'taken-at', 'action', 'url', 'org', 'who', 'file'],
    max: 1,
    examples: [
      'chiken source add talk --collection conf --id talk3 --title "Third talk" --taken live --at 2026-01-09T13:00+09:00',
      'chiken source add article --id online-ddl --title "Online schema changes" --taken read --at 2026-01-05 --url https://example.com/a',
      'chiken source add note --id try1 --title "Result of moving one screen" --type record --action A001 --at 2026-01-20',
    ],
    write: (a) => {
      const x = { medium: a.arg(0, 'medium (talk, article, video, podcast, book, paper, doc, note, interview, meeting, or one added in vocab)'), title: a.need('title', 'title'), id: a.need('id', 'short name of lowercase letters, digits and hyphens'), collection: a.flag('collection'), type: a.flag('type'), taken: a.flag('taken'), at: a.flag('at'), takenAt: a.flag('taken-at'), file: a.flag('file'), url: a.flag('url'), org: a.flag('org'), who: a.flag('who'), action: a.flag('action') };
      return { op: (e, s) => operations.addSource(e, s, x), human: made };
    },
  }),
  'source ls': {
    usage: '[--collection <collection>] [--medium <medium>]',
    about: 'List sources',
    flags: ['collection', 'medium'],
    run: (a, c) => {
      const v = c.v();
      const xs = v.map.sources.filter((s) => (!a.flag('collection') || s.collection === a.flag('collection')) && (!a.flag('medium') || s.medium === a.flag('medium')))
        .map((s) => ({ id: s.id, collection: s.collection ?? null, medium: s.medium ?? null, at: s.at ?? null, session: !!s.session, insights: v.map.insights.filter((i) => i.source === s.id).length, file: relOf(v, s.id) }));
      c.out(['# source  insights  file', ...xs.map((s) => `${s.id.padEnd(32)} ${String(s.insights).padStart(3)}  ${s.file}`)].join('\n'), xs);
    },
  },
  'source set': setCmd('source', ['chiken source set conf/talk1 takenAt 2026-02-01']),
  'source points': writeCmd({
    usage: '<source> --file <path>|-',
    about: 'Replace the key points of a source (points in the frontmatter) with the lines of a file, one point a line (a leading "- " is dropped; blank lines are skipped). - reads standard input. An empty file removes them',
    flags: ['file'],
    max: 1,
    examples: ['chiken source points conf/talk1 --file /tmp/points.txt'],
    write: (a) => {
      const id = a.arg(0, 'source');
      const lines = textOf(a.need('file', 'path, or - for standard input')).split(/\r?\n/);
      return { op: (e, s) => operations.setSourcePoints(e, s, id, lines), human: (r) => `${r.id}.points = ${r.points.length} points` };
    },
  }),
  'source body': writeCmd({
    usage: '<source> --file <path>|-',
    about: 'Replace the body of a source (the Markdown under the frontmatter) with a file. The frontmatter and its insights stay as they are. - reads standard input. Read the body first (chiken show <source> --text, or the file) and keep what should stay: this rewrites all of it',
    flags: ['file'],
    max: 1,
    examples: ['chiken source body conf/talk1 --file /tmp/body.md'],
    write: (a) => {
      const id = a.arg(0, 'source');
      const body = textOf(a.need('file', 'path, or - for standard input'));
      return { op: (e, s) => operations.setSourceBody(e, s, id, body), human: (r) => `${r.id}: body rewritten (${r.chars} characters)` };
    },
  }),
  'source mv': writeCmd({
    usage: '<source> <new ID>',
    about: 'Change the ID of a source. <collection>/<short name> moves it into that collection\'s folder, a short name alone moves it to items/<year>/. What points at its insights is updated too',
    max: 2,
    examples: ['chiken source mv fowler-talk conf/keynote'],
    write: (a) => {
      const id = a.arg(0, 'source ID');
      const to = a.arg(1, 'new ID');
      return { op: (e, s) => operations.mvSource(e, s, ofKind(s, id, 'source'), to), human: (r) => `${r.id} → ${r.to}  ${r.file}${r.touched.length ? ` (updated: ${r.touched.join(' ')})` : ''}` };
    },
  }),
  'source rm': rmCmd('source'),
  'source cover': {
    usage: '<source> [--image <file or URL>] [--dry-run]',
    about: 'Take the picture of a source and keep it in sources/covers/ (ADR-0050). Without --image, reads the og:image (else twitter:image) of the page at the url of the source. The cards of the library show it, as a session shows its first venue photo. Run it when ingesting an article, a video or a document that has a url',
    flags: ['image', 'dry-run'],
    max: 1,
    examples: ['chiken source cover example-blog', 'chiken source cover example-blog --image ~/Downloads/cover.png'],
    run: async (a, c) => {
      const id = a.arg(0, 'source ID');
      const root = c.root(a.has('dry-run') ? 'read' : 'write');
      const src = c.v().map.sources.find((x) => x.id === id) ?? notFound(`no such source: ${id}`, id);
      const image = await takeCover(a.flag('image'), src.url);
      const x = c.execute(root, [{ key: 'source cover', op: { op: (e, s) => operations.setCover(e, s, id, image), human: () => '' } }], { dryRun: a.has('dry-run') });
      const r = x.results[0] as { cover: string; from: string } | undefined;
      c.report(root, x, r ? `${id}.cover = ${r.cover}  (from ${r.from})` : '', r ?? null);
    },
  },
  'source image': {
    usage: '<source> <file or URL>… [--dry-run] | <source> --remove <number or path> [--dry-run]',
    about: 'Keep images of the material of a source (slides, pages of a document) in sources/images/, in order (ADR-0054). The detail panel shows them, and a card without a cover shows the first. --remove drops one by its number in the list (1 for the first) or its path. Run it when ingesting material that came as pictures',
    flags: ['remove', 'dry-run'],
    max: Infinity,
    examples: ['chiken source image add-policy ~/Desktop/slide1.png ~/Desktop/slide2.png', 'chiken source image add-policy --remove 2'],
    run: async (a, c) => {
      const id = a.arg(0, 'source ID');
      const root = c.root(a.has('dry-run') ? 'read' : 'write');
      c.v().map.sources.find((x) => x.id === id) ?? notFound(`no such source: ${id}`, id);
      if (a.has('remove')) {
        const which = a.arg(1, 'the number or path of the image to remove');
        if (a.args.length > 2) usage('--remove drops one image at a time');
        const x = c.execute(root, [{ key: 'source image', op: { op: (e, s) => operations.rmImage(e, s, id, which), human: () => '' } }], { dryRun: a.has('dry-run') });
        const r = x.results[0] as { removed: string; images: string[] } | undefined;
        return c.report(root, x, r ? `${id}: removed ${r.removed} (${r.images.length} left)` : '', r ?? null);
      }
      const files = a.args.slice(1);
      if (!files.length) usage('pass the images to keep: chiken source image <source> <file or URL>…');
      const images: CoverImage[] = [];
      for (const f of files) images.push(await takeCover(f, undefined));
      const x = c.execute(root, [{ key: 'source image', op: { op: (e, s) => operations.addImages(e, s, id, images), human: () => '' } }], { dryRun: a.has('dry-run') });
      const r = x.results[0] as { added: string[]; images: string[] } | undefined;
      c.report(root, x, r ? `${id}.images += ${r.added.join(' ')}  (${r.images.length} in all)` : '', r ?? null);
    },
  },
};
