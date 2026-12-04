---
status: accepted
date: 2026-12-05
components:
  - domain
  - cli
stories:
  - S05
  - S06
  - S07
---

# Answer the questions of planning a milestone at once

## Context and problem

- Planning a milestone asks the same questions every time: which goals are over their budget, which actions are held back and by what (a prerequisite not done, an open question, no SP), which actions have no SP
- The CLI answered none of them at once. `goal ls --milestone` gives SP and budget per goal without picking out the ones over it. The now scene lists the actions held back in the current milestone, without saying by what, and only for the current one. Chains of prerequisites appeared nowhere
- An AI tool planning with a data folder counted them from `chiken dump` (ADR-0067) or its own scripts every time. Following the prerequisites through showed an idea five steps deep whose links were only an order of preference; nothing needed to hold it back. A pre link that another chain already makes (A → B → C, and A → C) was invisible

## Decision

- `chiken shape [--milestone <ID>]` reads the answers at once. With a milestone, the actions put in it and the budgets in it; without, every action not done or dropped. Options not chosen are left out, as they take no capacity (ADR-0053)
    - `overBudget`: goals whose SP in a milestone is over their budget
    - `held`: ideas held back, each with its reasons: a pre action not done, an approach needed first not done, an open question it or its approach is an option of, no SP
    - `unsized`, `noGoal` (open problems bound to no goal) and `big` (actions of 3 SP, the ones to split)
    - `chains`: for each action, its prerequisites not done followed through, the depth of the longest chain and how many have no SP, deepest first
    - `redundant`: pre links another chain already makes
- What holds an action back is one function (`heldBy`), used by the now scene and by `shape`, so they cannot disagree. The prerequisites are one graph (`prerequisites`): the pre links between actions, and every action under an approach its approach needs first
- The check gains one warning, `pre_outside_milestone`: an action in a milestone has a prerequisite not done in no milestone or in one that starts later, so it cannot start within its milestone
- Deep chains and redundant links are not check warnings. They are material to review, not mistakes, and warnings are listed again after every write that adds one

## Options considered

- **Add query flags to `dump`** : not taken. `dump` promises the whole map as it is; mixing answers into it would make its shape depend on the flags
- **One command per question** : not taken. Planning looks at all of them together
- **Warn of deep chains and redundant links in the check** : not taken, as above
- **An order between actions that does not hold one back** (like ease between problems) : left for later. It changes the model

## Consequences

- An AI tool reads the state of a plan in one call and shows the user what to decide, instead of counting from the files
- The now scene and `shape` agree on what is held back
