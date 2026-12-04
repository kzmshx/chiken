// Writes the JSON Schema of the data folder files and of the knowledge base from the data definitions
// (src/domain/model.ts, src/store/markdown-folder/layout.ts). ADR-0014.
// It gives completion and warnings for chiken.yaml in editors (its first line points at the schema of the version on a CDN, ADR-0058), and is read by other tools and the skills.
// Draft 7, which every editor with the YAML language server reads. Editors do not apply it to the frontmatter of Markdown notes; chiken check covers them.
// Not committed: tools/dev/package.ts writes it into dist/json-schema/ of the npm package

import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import * as F from '../../src/store/markdown-folder/layout';
import { KnowledgeBase } from '../../src/domain/model';

export const SCHEMAS: Record<string, z.ZodType> = {
  'map.schema.json': KnowledgeBase, 'chiken.yaml.schema.json': F.ConfigFile, 'areas.schema.json': F.AreasFile, 'goal.schema.json': F.GoalFile, 'problem.schema.json': F.ProblemFile, 'approach.schema.json': F.ApproachFile,
  'action.schema.json': F.ActionFile, 'question.schema.json': F.QuestionFile, 'collection.schema.json': F.CollectionFile, 'source.schema.json': F.SourceFile,
};

export function writeJsonSchema(out: string): string[] {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const [f, s] of Object.entries(SCHEMAS)) fs.writeFileSync(path.join(out, f), `${JSON.stringify(z.toJSONSchema(s, { target: 'draft-7', unrepresentable: 'any' }), null, 2)}\n`);
  return Object.keys(SCHEMAS);
}
