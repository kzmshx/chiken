---
paths:
  - "src/**/*.ts"
  - "src/**/*.tsx"
  - "tools/**/*.ts"
  - "test/**/*.ts"
---

# How to Write TypeScript / React

- Collect types in `src/domain/types.ts`. When the shape of the data folder changes, fix `src/domain/model.ts` (the domain model) and `src/store/markdown-folder/layout.ts` (the files), and align `src/store/markdown-folder/read.ts`. The types in `src/domain/types.ts` are made from the domain model. Put fixed values and their display names in `src/domain/fixed-values.ts`, so the screen, the CLI and the report use the same ones. Code outside `src/screen/` does not import the screen, except the shape of the data it receives (`src/screen/payload.ts`)
- Hold state in one place, `src/screen/state/state.tsx`. Do not hold selections or filters twice, once per view
- Write the look with Tailwind classes and the CSS variables in `src/screen/shell/index.css`. Do not write color values directly in components (area colors use `col(ci)` and `--c`)
- Use the parts in `src/screen/parts/ui.tsx` for buttons, chips, badges and IDs. Do not rewrite the same look elsewhere
- Use lucide-react icons with `ICON` (16px, stroke width 2). The gap between an icon and text is `gap-1.5`
- Use plain, everyday words for screen text. Keep personal jargon and project nicknames out of it (for text that comes from the data, what the data folder says is the source of truth)
    - Screen and report text lives in the catalogs, `src/i18n/en.ts` (the source of the keys) and `src/i18n/ja.ts`. The core terms and their Japanese words live in `src/domain/glossary.ts` (ADR-0041)
- Write comments in English, and only about why the code is written that way
- Put the rules of an edit in `src/operations/`, and have it write only through the promise in `src/store/store.ts` (`pnpm arch` stops imports of `markdown-folder` from there). Put reading and writing the data folder in `src/store/markdown-folder/` and exports in `src/export/`. Every write goes through the transaction in `src/store/markdown-folder/transaction.ts`
- Do not write real data in examples or tests (CONTRIBUTING.md)
