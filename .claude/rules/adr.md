---
paths:
  - "docs/adr/**"
  - "src/**"
  - "tools/**"
  - "architecture/**"
---

# Decision Records (ADR)

Record decisions in `docs/adr/NNNN-<title>.md`, one decision per file. How they connect to the code: [ADR-0001](../../docs/adr/0001-record-decisions-as-adrs-and-tie-them-to-the-structure-model.md).

- **When to write one** : A decision that had options not taken, where someone may later ask "why is it shaped like this?". Do not write one for small screen adjustments or bug fixes
- **Shape** : In the frontmatter, `status` (proposed / accepted / superseded / deprecated), `date` (the day of the decision) and `components` (the components involved; ids from `architecture/components.ts`). Optionally `stories` (the stories involved; ids from `src/domain/stories.ts`), `commits` (the commits involved), `superseded-by` once overturned, and `amended-by` (a list of later ADRs) once a later decision changes part of it. The body has "Context and problem", "Decision", "Options considered" and "Consequences"
- **Structure model** : When you add a file, put it within the scope of one of the components in `architecture/components.ts`. If you add an import across components, write it as an allowed dependency (only when you add it on purpose)
- **Stories** : When adding a feature or a screen, confirm which story in `src/domain/stories.ts` it is for, and add one if none fits. Write what is looked at and what the decision rests on with the names and fields of the domain model, and embed the words of the prose in the form `{Problem}` (ADR-0033). It is a public repository, so write in general terms
- **Overturning** : Do not rewrite the old ADR. Set `status: superseded` and `superseded-by`, and write the number of the successor at the top of the body
- **Amending** : When a new ADR changes part of an older one, which otherwise still holds, the old ADR stays accepted. Add the new one to its `amended-by`, and say in the new ADR which part it changes
- **Looking up from code** : `pnpm arch why <file>` prints the component the file belongs to and the titles and paths of the ADRs involved (and the commits, if written). Look it up once before changing a file, and if the change goes against a decision, update the ADR first
- **Check** : After a change, run `pnpm arch` (also part of `pnpm lint`). It stops on drift, and when it passes it rewrites `docs/architecture.md`, `docs/adr/README.md` and `docs/stories.md`
- **As a public repository** : Do not write real data (the content of your own or your employer's problems and insights) in ADRs. Write examples with fictional names
