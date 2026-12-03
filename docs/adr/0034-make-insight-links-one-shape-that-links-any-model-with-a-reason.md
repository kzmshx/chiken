---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - export
  - cli
  - panels
  - blocks
  - data
stories:
  - S01
  - S09
---

# Make insight links one shape that can link any model with a reason

Amends the part of [ADR-0029](0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md) where approaches and actions hold basis insights (`basis`).

## Context and problem

Format 4 placed four models from Goal to Action, but what an insight supports had not been decided again. Links by which an insight supports something were split into two shapes, and each reached only some models.

| Link | Where it lives | Direction | Models it reaches | Reason |
| :- | :- | :- | :- | :- |
| Problems it helps (`problems` of an insight) | Source note | Insight → problem | Problem | None |
| Basis insights (`basis`) | Approach and action notes | Approach or action → insight | Approach, Action | None |

- Goals could not hold insights. There was no place to put the strategy above (an organization's policy, for example) as a reason to aim for that goal (story S01)
- The content was the same, "an insight supports this item", but the shape, direction and place differed by target
- Goal links, links between problems and links between actions have reasons, but only insight links had none. The same insight has a different reason depending on what it supports, so a review cannot check "why does this insight support this item" (story S09)
- An insight was a one-line summary and could not hold the premises it applies under or its position in the source. Someone reading it as a basis cannot check whether it applies to their case or whether it drifted from the original

## Decision

- Put one "insight link" (`InsightLink`) in the domain model. Its fields are
    - `insight`: the insight (`<source ID>#<n>`)
    - `to`: the target (ID of a goal, problem, approach or action)
    - `toEntity`: the model of the target (`Goal` / `Problem` / `Approach` / `Action`)
    - `reason` (optional): why this insight supports the target
- `toEntity` is decided when loading, by which model the target ID belongs to. The screen, the report and exports read `toEntity`, not the shape of the ID (its first letters). Changing the shape of IDs does not change the meaning of links
- The meaning of a link is set by the model of the target, and the screen and the report name it differently per model
    - Goal: insights behind the goal
    - Problem: insights that help
    - Approach and Action: basis insights
- The link lives in `to` of an insight, in the source note. It is written as an ID only or as `{id, reason}` with a reason (the same way as `goals` of a problem). Ingesting is a flow of reading, writing insights and linking them on the spot, so the link is written from this side
- `problems` of insights and `basis` of approaches and actions are removed
- The reason is optional. The check reports the number of links without a reason as a warning (`link_without_reason`)
- Add `scope` (the premises: the situation in which the insight held) and `cite` (the position: where in the source) to insights. Both optional
- Make it format 5. `chiken migrate` renames `problems` of insights to `to`, and moves `basis` to `to` of the insights it points to (without a reason). The number of links does not change
- The CLI is as follows
    - `chiken tag <insight> <target…> [--reason …]` links to any model. If no reason is given, the reason already written stays
    - `chiken untag` removes any target
    - `insight add` takes `--to`, `--scope` and `--cite`
    - The basis of `approach add` and `action add` is `--grounds <insight>,…` (because `--insights` clashes with the name of a boolean flag)
    - Removing, merging, raising or folding a target also removes or moves its links
- Exports handed to others narrow it as follows
    - Links to removed targets are not shown
    - Insights whose targets are all removed are removed. Insights linked to nothing stay, like other insights
    - Approaches and actions supported only by insights of sources out of range are removed (the same treatment as on the problem side, whatever the model)
    - A reason that contains a word to drop is removed, and only the reason
- On the screen, the detail panels of goals, problems, approaches and actions show the insights that support the item, with reasons and premises. On the insight side, the targets are shown per model. In edit mode, any target can be removed, but only problems can be added (others are linked with the CLI)

## Options considered

- **Keep the two shapes, add `basis` to goals and give `basis` a reason** : not taken. Links with the same content stay as two, with shape and place differing by target
- **Make a separate link per target model (`InsightGoalLink` and so on)** : not taken. For now the fields are the same, and splitting makes readers bundle the four again. Split when the fields start to differ by model
- **Read the target model from the shape of the ID** : not taken. The shape of the ID is a file naming rule, not a meaning of the domain. If the shape of IDs changes where data is taken (another store or another tool), the meaning of links is lost
- **Put the link on the target side (`basis` in each note)** : not taken. Opening the item's note would show its basis, but every ingest would rewrite many notes
- **Make the reason required** : not taken. A reason would have to be added to every existing link. Show the count in the check and add them during review
- **Use the whole source as the basis** : not taken. It cannot tell which claim is relied on. A talk may leave no text, and the insight becomes the only record of that source. The whole source is linked only in two places, as now: the source where a problem was noticed (`found` of a problem) and the note of a result (`action` of a note)

## Consequences

- What an insight supports can be read and written in one shape, and the strategy above can be linked to a goal as a reason to aim for it
- A review can check the reason of a link and the premises and position of an insight
- A data folder cannot be exported until `chiken migrate` moves it to format 5
- To see basis insights, look at the source note, the screen or `chiken show`, not the target's note
