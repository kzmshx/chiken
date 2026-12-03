---
paths:
  - "src/**/*.ts"
  - "src/**/*.tsx"
  - "node/**/*.ts"
  - "tools/**/*.ts"
  - "test/**/*.ts"
---

# How to Write TypeScript / React

- Collect types in `schema/types.ts`. When the shape of the data folder changes, fix `schema/model.ts` (the map) and `schema/files.ts` (the files), and align `node/root/read.ts`. The map types in `schema/types.ts` are made from the schema. Put fixed values and their display names in `schema/vocab.ts`, so the screen, the CLI and the report use the same ones. `node/` does not read `src/`
- Hold state in one place, `src/state.tsx`. Do not hold selections or filters twice, once per view
- Write the look with Tailwind classes and the CSS variables in `src/index.css`. Do not write color values directly in components (area colors use `col(ci)` and `--c`)
- Use the parts in `src/components/ui.tsx` for buttons, chips, badges and IDs. Do not rewrite the same look elsewhere
- Use lucide-react icons with `ICON` (16px, stroke width 2). The gap between an icon and text is `gap-1.5`
- Use plain, everyday words for screen text. Keep personal jargon and project nicknames out of it (for text that comes from the data, what the data folder says is the source of truth)
    - Screen and report text lives in the catalogs, `schema/i18n/en.ts` (the source of the keys) and `schema/i18n/ja.ts`. The core terms and their Japanese words live in `schema/i18n/terms.ts` (ADR-0041)
- Write comments in English, and only about why the code is written that way
- On the Node side, put reading and writing the data folder in `node/root/` and exports in `node/export/`. Every write goes through the transaction in `node/root/tx.ts`
- Do not write real data in examples or tests (CONTRIBUTING.md)
