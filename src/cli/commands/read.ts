// Commands that read items: show one, search, dump them all, and shape a milestone.

import { ChikenError } from '../../runtime/errors';
import { usage } from '../args';
import { relOf, type Cmd } from '../command';
import { buildTree } from '../../domain/levels';
import { goalGaps } from '../../domain/gaps';
import { indexInsightLinks, refOf } from '../../domain/insight-links';
import { dump, dumpLines } from '../../domain/dump';
import { shapeLines, shapeOf } from '../../domain/shape';
import { SECTION_KEYS, VALUE_NAMES, contentKey } from '../../domain/fixed-values';
import type { Lineage } from '../../domain/types';
import { headingsOf } from '../../store/markdown-folder/read';

export const READ: Record<string, Cmd> = {
  show: {
    usage: '<ID> [--text] [--insights] [--gaps]',
    about: 'Show one item and its links in both directions. --gaps on a goal lists what is missing around it instead: open problems with no action to do, actions to do with no insight behind them (marking those that have a why it may work), without SP or without a milestone, done actions with nothing after them while their problem is still open (a next step may be missing), open questions under it, and the end conditions nothing moves, or that the goal has none (ADR-0085, ADR-0088). Given the key of a ticket of another tool (such as INF-5768), shows the actions that hold it (ADR-0069). --text also prints the sections of the body of a goal, problem, approach or action under their headings; a question always prints its criteria and answer (ADR-0083). --insights also prints the start of each insight of a problem or source (the first 60 characters; in JSON, insightList holds the full text)',
    flags: ['text', 'insights', 'gaps'],
    examples: ['chiken show A012 --text', 'chiken show P01 --insights', 'chiken show INF-5768', 'chiken show G04 --gaps'],
    max: 1,
    run: (a, c) => {
      const id = a.arg(0, 'ID');
      const v = c.v();
      const m = v.map;
      const link = (l: { up: string; down: string; kind: string; reason: string }) => ({ from: l.up, to: l.down, kind: l.kind, reason: l.reason });
      // --insights: one insight per line (first 60 characters of the text). In JSON, insightList holds the full text
      const withIns = a.has('insights');
      const head = (t: string) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);
      const L = indexInsightLinks(m.insightLinks);
      const toOf = (iid: string) => L.from(iid).map((l) => ({ id: refOf(l), reason: l.reason, by: l.by })).map(({ id, reason, by }) => ({ id, ...(reason ? { reason } : {}), ...(by ? { by } : {}) }));
      const insLines = (is: typeof m.insights) => (withIns ? is.map((x) => `  ${x.id}  ${x.kind}/${x.author}  [${L.from(x.id).map(refOf).join(',')}]  ${head(x.text)}`) : []);
      const insList = (is: typeof m.insights) => (withIns ? { insightList: is.map((x) => ({ id: x.id, kind: x.kind, author: x.author, to: toOf(x.id), text: x.text })) } : {});
      // Insights that support the item (ADR-0034)
      const behind = (target: string) => L.to(target).map(({ insight, reason, by }) => ({ id: insight, ...(reason ? { reason } : {}), ...(by ? { by } : {}) }));
      const behindLine = (target: string) => `insights ${L.insights(target).join(' ') || '-'}`;
      // The sections of the body under their headings (ADR-0083). A whole body kept as details (an action with steps) is printed as it is
      const H = headingsOf(v.config);
      const textLines = (kind: keyof typeof SECTION_KEYS, item: object, on = a.has('text')): string[] => {
        if (!on) return [];
        const f = item as Record<string, unknown>;
        if (typeof f.doc === 'string' && f.doc.trim()) return ['', f.doc.trim()];
        return (SECTION_KEYS[kind] as readonly string[]).flatMap((k) => {
          const raw = f[k];
          const text = Array.isArray(raw) ? raw.map((x) => `- ${String(x)}`).join('\n') : typeof raw === 'string' ? raw.trim() : '';
          // The content of an action takes the heading of its kind (ADR-0086)
          const hk = kind === 'action' && k === 'verify' ? contentKey(String(f.kind)) : k;
          return text ? ['', `## ${(H[kind] as Record<string, string>)[hk]}`, '', text] : [];
        });
      };
      // Where an item came from, and what came from it (ADR-0084). The other ID may no longer exist
      const sprung = [...m.problems, ...m.approaches, ...m.actions];
      const historyLines = (x: { id: string; lineage?: Lineage }): string[] => {
        const back = (x.lineage ?? []).map((l) => `${VALUE_NAMES.lineageHow[l.how].toLowerCase()} ${l.id} (${l.date})`);
        const fwd = sprung.flatMap((y) => (y.lineage ?? []).filter((l) => l.id === x.id).map((l) => `${y.id} ${VALUE_NAMES.lineageHow[l.how].toLowerCase()} it (${l.date})`));
        return back.length || fwd.length ? [`history ${[...back, ...fwd].join('; ')}`] : [];
      };
      // End conditions with what moves each (ADR-0085), and what an action or approach moves
      const movers = (ref: string) => m.serveLinks.filter((l) => l.to === ref).map((l) => l.from);
      // and the insights behind each condition (ADR-0093)
      const grounds = (owner: string, n: number) => m.insightLinks.filter((l) => l.to === owner && l.end === n).map((l) => l.insight);
      const endLines = (x: { id: string; ends?: { n: number; text: string }[] }) => (x.ends?.length ? ['ends', ...x.ends.map((c) => `  ${x.id}#${c.n}  ${c.text}  ← ${movers(`${x.id}#${c.n}`).join(' ') || '-'}${grounds(x.id, c.n).length ? `  insights ${grounds(x.id, c.n).join(' ')}` : ''}`)] : []);
      const servesLine = (from: string) => { const xs = m.serveLinks.filter((l) => l.from === from); return xs.length ? [`moves ${xs.map((l) => l.to).join(' ')}`] : []; };
      const t = buildTree(m);
      const g = m.goals.find((x) => x.id === id);
      if (g) {
        if (a.has('gaps')) {
          const gaps = goalGaps(m, t, L, g);
          const nm = (x: string) => [...m.problems, ...m.actions, ...m.questions].find((y) => y.id === x)?.name ?? g.ends?.find((c) => `${id}#${c.n}` === x)?.text ?? '';
          const withWhy = new Set(gaps.noGroundsWithWhy);
          const sec = (title: string, xs: string[]) => [`## ${title} (${xs.length})`, ...(xs.length ? xs.map((x) => `${x}  ${nm(x)}${withWhy.has(x) ? '  (has why it may work)' : ''}`) : ['-']), ''];
          const ends = gaps.noEnds ? ['## no end conditions', `- write them: chiken goal set ${id} until "1. …"`, ''] : [...sec('end conditions nothing moves', gaps.endsUnmoved), ...sec('actions to do that move no end condition', gaps.noEndMoved)];
          return c.out([`# ${g.id} ${g.name}`, '', ...sec('open problems with no action to do', gaps.noAction), ...sec('actions to do with no insight behind them', gaps.noGrounds), ...sec('actions to do without SP', gaps.noSp), ...sec('actions to do without a milestone', gaps.noMilestone), ...sec('done with nothing after, problem still open', gaps.deadEnds), ...sec('open questions', gaps.openQuestions), ...ends].join('\n').trimEnd(), { type: 'goal', id, gaps });
        }
        const problems = m.goalLinks.filter((l) => l.goal === id).map(({ problem, reason, main }) => ({ id: problem, reason, main }));
        const data = { type: 'goal', ...g, problems, actions: t.actionsUnder(id).map((a) => a.id), questions: t.questionsOf(id).map((q) => q.id), sp: t.spOf(id), file: relOf(v, id) };
        const budget = Object.entries(g.budget ?? {}).map(([ms, n]) => `${ms} ${t.spOf(id, ms)}/${n}`).join('  ');
        return c.out([`${g.id} ${g.name}\nkind ${g.kind}  status ${g.status}  origin ${g.origin}\nbudget (SP/budget) ${budget || '-'}\nproblems ${problems.map((x) => `${x.id}${x.main ? '' : '(also)'}`).join(' ') || '-'}\nactions ${data.actions.length}  SP ${data.sp}\nquestions ${data.questions.join(' ') || '-'}\n${data.file}`, ...endLines(g), ...textLines('goal', g)].join('\n'), data);
      }
      const p = m.problems.find((x) => x.id === id);
      if (p) {
        const pis = m.insights.filter((i) => L.targets(i.id).includes(id));
        const goals = m.goalLinks.filter((l) => l.problem === id).map(({ goal, reason, main }) => ({ id: goal, reason, main }));
        const data = { type: 'problem', ...p, goals, before: m.problemLinks.filter((l) => l.down === id).map(link), after: m.problemLinks.filter((l) => l.up === id).map(link), approaches: m.approaches.filter((x) => x.problem === id || x.also?.includes(id)).map((x) => x.id), actions: m.actions.filter((x) => t.problemOf(x) === id || x.also?.includes(id)).map((x) => x.id), questions: t.questionsOf(id).map((q) => q.id), insights: pis.map((i) => i.id), ...insList(pis), file: relOf(v, id) };
        return c.out([`${p.id} ${p.name}\narea ${p.area}  origin ${p.origin}  status ${p.status}\ngoals ${goals.map((x) => `${x.id}${x.main ? '' : '(also)'}`).join(' ') || '-'}\nbefore ${data.before.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\nafter ${data.after.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\napproaches ${data.approaches.join(' ') || '-'}\nactions ${data.actions.join(' ') || '-'}\nquestions ${data.questions.join(' ') || '-'}\ninsights ${data.insights.length}`, ...insLines(pis), data.file, ...historyLines(p), ...textLines('problem', p)].join('\n'), data);
      }
      const ap = m.approaches.find((x) => x.id === id);
      if (ap) {
        // before also lists the questions it waits for (ADR-0081)
        const data = { type: 'approach', ...ap, insights: behind(id), status: t.approachStatus(id), actions: t.childrenOf(id), questions: t.questionsOf(id).map((q) => q.id), optionState: t.optionState(id), sp: t.spOf(id), before: [...m.approachLinks, ...m.questionWaits].filter((l) => l.to === id), after: m.approachLinks.filter((l) => l.from === id), file: relOf(v, id) };
        return c.out([`${ap.id} ${ap.name}\nproblem ${ap.problem}  also ${ap.also?.join(' ') || '-'}  status ${data.status} (from its actions)\nactions ${data.actions.join(' ') || '-'}  SP ${data.sp}\n${ap.option ? `option of ${ap.option} (${data.optionState ?? 'dropped'})\n` : ''}questions ${data.questions.join(' ') || '-'}\nbefore ${data.before.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\nafter ${data.after.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\n${behindLine(id)}\n${data.file}`, ...historyLines(ap), ...servesLine(ap.id), ...endLines(ap), ...textLines('approach', ap)].join('\n'), data);
      }
      const x = m.actions.find((y) => y.id === id);
      if (x) {
        const { doc: _d, ...rest } = x;
        // before also lists the questions it waits for (ADR-0081)
        const data = { type: 'action', ...rest, optionState: t.optionState(id), insights: behind(id), before: [...m.actionLinks, ...m.questionWaits].filter((l) => l.to === id), after: m.actionLinks.filter((l) => l.from === id), results: m.sources.filter((s) => s.action === id).map((s) => s.id), detailed: !!x.doc, file: relOf(v, id) };
        const parent = x.approach ? `approach ${x.approach}` : x.goal ? `goal ${x.goal}` : `problem ${x.problem ?? '-'}`;
        return c.out([`${x.id} ${x.name}\nkind ${x.kind}  status ${x.status}  ${parent}  also ${x.also?.join(' ') || '-'}\nSP ${x.sp ?? '-'}  milestone ${x.milestone ?? '-'}  tickets ${x.tickets?.join(' ') || '-'}\n${x.option ? `option of ${x.option} (${data.optionState ?? 'dropped'})\n` : ''}before ${data.before.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\nafter ${data.after.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\n${behindLine(id)}\nresults ${data.results.join(' ') || '-'}\n${data.file}`, ...historyLines(x), ...servesLine(x.id), ...textLines('action', x)].join('\n'), data);
      }
      const q = m.questions.find((y) => y.id === id);
      if (q) {
        const parent = q.approach ? `approach ${q.approach}` : q.goal ? `goal ${q.goal}` : `problem ${q.problem ?? '-'}`;
        const data = { type: 'question', ...q, options: t.optionsOf(id).map((o) => ({ id: o, state: t.optionState(o) })), needs: m.questionLinks.filter((l) => l.to === id), waiting: m.questionWaits.filter((l) => l.from === id), insights: behind(id), file: relOf(v, id) };
        return c.out([`${q.id} ${q.name}\nstatus ${q.status}  ${parent}  origin ${q.origin}\noptions ${data.options.map((o) => `${o.id}${o.state === 'chosen' ? '(chosen)' : o.state === 'notChosen' ? '(not chosen)' : ''}`).join(' ') || '-'}${q.statusQuo ? `\nstatus quo ${q.statusQuo}` : ''}\nneeds ${data.needs.map((l) => l.from).join(' ') || '-'}\nwaiting ${data.waiting.map((l) => l.to).join(' ') || '-'}\n${behindLine(id)}\n${data.file}`, ...textLines('question', q, true)].join('\n'), data);
      }
      const i = m.insights.find((y) => y.id === id);
      if (i) {
        const to = toOf(id);
        return c.out([`${i.id}  ${i.kind}/${i.author}`, i.text, ...(i.verify ? [`verify: ${i.verify}`] : []), ...(i.scope ? [`scope: ${i.scope}`] : []), ...(i.cite ? [`cite: ${i.cite}`] : []), `to ${to.length ? '' : '-'}`, ...to.map((t) => `  ${t.id}${t.reason ? `  ${t.reason}` : ''}`)].join('\n'), { type: 'insight', ...i, to });
      }
      const s = m.sources.find((y) => y.id === id);
      if (s) {
        const ins = m.insights.filter((y) => y.source === id);
        return c.out([`${id}  ${relOf(v, id)}\n${[s.medium, s.at, s.session ? 'session' : null].filter(Boolean).join('  ')}\ninsights ${ins.length}`, ...insLines(ins)].join('\n'), { type: 'source', ...s, file: relOf(v, id), insights: ins });
      }
      // A ticket of another tool (ADR-0069): the actions that hold it, the way in from that tool to the map
      const held = m.actions.filter((y) => y.tickets?.includes(id));
      if (held.length) {
        const actions = held.map((y) => ({ id: y.id, name: y.name, status: y.status, ...(y.sp !== undefined ? { sp: y.sp } : {}), ...(y.milestone ? { milestone: y.milestone } : {}), file: relOf(v, y.id) }));
        return c.out([`${id}  ticket held by ${held.length === 1 ? 'action' : 'actions'}`, ...actions.map((y) => `  ${y.id}  ${y.status}  SP ${y.sp ?? '-'}  milestone ${y.milestone ?? '-'}  ${y.name}`)].join('\n'), { type: 'ticket', id, actions });
      }
      const inCollection = !id.includes('/') ? [...v.sourceOf.keys()].filter((k) => k.endsWith(`/${id}`)) : [];
      throw new ChikenError('not_found', `not found: ${id}${inCollection.length ? ` (a source inside a collection is ${inCollection.join(', ')})` : ''}`, id);
    },
  },
  search: {
    usage: '<words>',
    about: 'Search the names and text of goals, problems, approaches, actions, questions and insights, and the titles of sources',
    max: Infinity,
    run: (a, c) => {
      const q = (a.rest(0) || usage('words to search for are required')).toLowerCase();
      const m = c.v().map;
      const hit = (t?: string) => !!t && t.toLowerCase().includes(q);
      const res = [
        ...m.goals.filter((g) => hit(g.name) || hit(g.state)).map((g) => ({ type: 'goal', id: g.id, text: g.name })),
        ...m.questions.filter((x) => hit(x.name) || hit(x.criteria) || hit(x.answer)).map((x) => ({ type: 'question', id: x.id, text: x.name })),
        ...m.approaches.filter((x) => hit(x.name) || hit(x.why)).map((x) => ({ type: 'approach', id: x.id, text: x.name })),
        ...m.problems.filter((p) => hit(p.name) || p.now.some(hit) || hit(p.why)).map((p) => ({ type: 'problem', id: p.id, text: p.name })),
        ...m.actions.filter((x) => hit(x.name) || hit(x.verify) || hit(x.why)).map((x) => ({ type: 'action', id: x.id, text: x.name })),
        ...m.insights.filter((i) => hit(i.text)).map((i) => ({ type: 'insight', id: i.id, text: i.text })),
        // Sources by their title and name (a talk, an article), so a source can be found to add insights to it
        // (the title of a talk is on its session)
        ...m.sources.map((x) => ({ x, title: x.title ?? m.sessions.find((y) => y.id === x.id)?.title })).filter(({ x, title }) => hit(title) || hit(x.label)).map(({ x, title }) => ({ type: 'source', id: x.id, text: title ?? x.label })),
      ];
      c.out(res.map((r) => `${r.type.padEnd(8)} ${r.id.padEnd(24)} ${r.text.slice(0, 70)}`).join('\n') || 'nothing found', res);
    },
  },
  dump: {
    usage: '[--goal <goal>[,<goal>…]] [--insights] [--text]',
    about: 'Print every item and every link at once, to grasp the whole map (ADR-0067). With --json: items (goals, problems, approaches, actions and questions, with the fields of show --json), links (one per link, {type, from, to, kind, reason, main}, in the direction of link --from --to; type wait is a question an action or approach waits for, from the question to the action or approach, ADR-0081), milestones (each with its ledger, the same as milestone ls --json), areas and contexts. --insights adds sessions, sources and insights to items, and the insight links (from the insight to what it supports, with the reason) and source links to links. A question also has its parent (as parent {type, id} only), options (with where each stands), inputs and the actions and approaches waiting for it (waiting); an approach has the status that its actions make. The main parent, also, option and chosen stay fields of the item. Texts of the body (state, now, why, verify, until, criteria, answer, the detail of an action, the summary and body of a source) are left out unless --text. Without --json, one line per item as a tree: goal, problem, approach, action, with questions under their parent. --goal narrows everything to what is under the given goals, to read one goal with all its texts at once: the goals, the problems bound to them (main or also), the approaches of those problems, the actions under those problems and approaches and those right under the goals, the questions whose parent is any of these, and the links whose both ends are among them; with --insights, the insight links to them with the insights and sources they come from. Milestones and areas stay whole',
    flags: ['goal', 'insights', 'text'],
    examples: ['chiken dump --json', 'chiken dump --json --insights', 'chiken dump --json --text', 'chiken dump --goal G01 --json --text'],
    max: 0,
    run: (a, c) => {
      const m = c.v().map;
      const goals = a.flag('goal')?.split(',').map((x) => x.trim()).filter(Boolean);
      const missing = (goals ?? []).filter((g) => !m.goals.some((x) => x.id === g));
      if (missing.length) throw new ChikenError('not_found', `no goal ${missing.join(', ')} (${m.goals.map((x) => x.id).join(', ') || 'none'})`, missing[0]);
      c.out(dumpLines(m, goals).join('\n') || 'no items', dump(m, { text: a.has('text'), insights: a.has('insights'), goals }));
    },
  },
  shape: {
    usage: '[--milestone <milestone>]',
    about: 'Answer the questions asked when planning a milestone, at once (ADR-0070): goals over their budget (overBudget), ideas held back and by what (held: a pre action not done, an approach needed first not done, an open question it is an option of or it or its approach waits for, no SP), actions without SP (unsized), open problems bound to no goal (noGoal), actions of 3 SP to split (big), for each action the prerequisites not done followed through, with the depth of the longest chain and how many have no SP (chains, deepest first), and pre links another chain already makes (redundant). budgetOverSp lists the goals budgeted more than the SP of their actions in the milestone (the budget is left unused), and openQuestions the open questions with no input (no options, nothing needed first) under goals that have SP in the milestone. With --milestone, the actions put in it and the budgets in it, whether it is a draft (draft), and the actions left in milestones that start before it, not done or dropped (carryOver, ADR-0071); without, every action not done or dropped. Options not chosen are left out',
    flags: ['milestone'],
    examples: ['chiken shape --milestone 2027Q1 --json', 'chiken shape'],
    max: 0,
    run: (a, c) => {
      const m = c.v().map;
      const ms = a.flag('milestone');
      if (ms && !m.milestones.some((x) => x.id === ms)) throw new ChikenError('not_found', `no milestone ${ms} (${m.milestones.map((x) => x.id).join(', ') || 'none'})`, ms);
      const s = shapeOf(m, ms);
      c.out(shapeLines(m, s).join('\n').trimEnd(), s);
    },
  },
};
