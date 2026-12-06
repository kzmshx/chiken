---
status: accepted
date: 2026-12-06
components: [domain, operations, markdown-folder, cli, export]
stories: [S09, S02]
---

# Keep where an item came from, and split and merge problems

## Context and problem

Tending one goal end to end, the problem it rested on had sixteen actions directly under it, falling into four separate concerns. Splitting it took a problem add, one action set per action, and one hand edit per problem link to move; nothing recorded that the new problem came from the old one, and the insight links stayed behind with no way to say which went along. Where items had been split or moved before, the trace lived in prose, often in the "why it may work" section ("split from A005 on …"), which is the place for grounds: the check then warned that the item had no grounds, and the prose went stale as soon as the items moved again. Merging two problems had no command at all: `rm --into` moves insight links but stops while actions are under the problem.

## Decision

- Problems, approaches and actions hold `lineage`: a list of `{id, how, date}`, `how` being `split`, `merge`, `fold` or `promote`. The ID may point to an item that no longer exists. Format 16 (only the version is rewritten)
- The commands that make one item out of another write it: `problem split` on the new problem, `problem merge` on the problem that stays, `action split` on the new first step, `action fold` on the action folded into, `action promote` on the new approach
- `problem split <P>` adds a problem in the same area and moves the named actions, approaches and questions to it. It takes the goals of the problem with their reasons (narrowed by `--goals`), the insight links named in `--insight-links` and the problem links named in `--links`. The problem keeps its name and body, so an owner's problem can be split without `--force`
- `problem merge <P> --into <P2>` moves everything that points at the problem (children, also, goals, problem links, insight links, wiki links), appends each section of its body to the same section of the other, and removes it. Either problem being the owner's needs `--force`
- `show` prints the history both ways (where an item came from, and what came from it). Exports keep only lineage that points to items they keep
- Questions hold no lineage: no command makes a question out of another, and a question moves with its parent

## Options considered

- **Problems in a hierarchy (a problem with parts)**: one more level makes the SP roll-up and the frames of the map deeper, and the concerns found were separate, not parts of one. Not taken
- **Keep the trace in the body**: what was in place. It sits where grounds go, drifts as items move, and is not readable by the tools. Not taken
- **Move every insight link of the problem on split**: most of them had no reason, and which belong to which concern is a judgment; they stay on the problem unless named, and the unreasoned ones can be listed with `insight ls --to <P> --unreasoned`
- **Drop the "(folded from A010)" mark of the step heading in fold**: lineage says which actions were folded, not which step came from which; the mark stays

## Consequences

- Splitting a problem that grew by addition is one command, with the trace kept in data
- The screen does not show lineage yet; it is read with `show` and `dump`
- An older chiken stops on a data folder of format 16 and says to upgrade
