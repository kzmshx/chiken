---
status: accepted
date: 2026-12-06
components: [domain, operations, markdown-folder, cli, export, screen]
stories: [S01, S08]
---

# Title the content of an action by its kind

## Context and problem

The user asked how the body of an action should be laid out so that its grounds, its role, its content and its done condition read clearly. Grounds have `grounds`, the role became `serves` (ADR-0085) and the done condition has "done when". The content was "what to verify" for every kind. For a study or a try action that is the question it answers. A change action has no question: it changes something. Counted in the data folder the tools were tended on, every change action still wrote its content as a question ("can it ...?"), because the heading asked for one, and the thing to change had no place.

## Decision

- The content of an action stays one section, `verify`, and its heading follows the kind: "What to change" for a change action, "What to verify" for a study or a try action
- `action add --verify` and `action set <A> verify|change <text>` write the section under the heading of the kind; both keys name the same section
- `action set <A> kind <kind>` renames the heading when the kind moves between change and the others
- The reader takes the heading of the kind and also the other one. Content under the other heading is read and told by the check (`content_heading`, a warning)
- Format 17 renames "What to verify" to "What to change" on change actions; the text is kept

## Options considered

- **A separate `change` section next to `verify`**: an action would have two places for its content, and moving a kind would leave one of them stale. Not taken
- **Sections for each of who, what, when, where, why and how**: who is the user, when is the milestone, why is the grounds and the role, and where is the problem or approach above. Only what and how are left, and how is the steps. Not taken
- **Keep one heading and say in the guide that a change action writes what it changes**: the heading was what made every change action ask a question. Not taken

## Consequences

- The content of a change action says what is changed, and a study or try action keeps its question
- Old data under "What to verify" on change actions is renamed by the migration; data written by hand under the wrong heading is still read, with a warning
- Tools that read the body by its heading need to know both headings of `verify`
