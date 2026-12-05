// Format version of the data folder (ADR-0019). format in chiken.yaml. Missing means 0 (the shape before versions)

// The format version this chiken reads and writes
export const CURRENT_FORMAT = 14;

export function formatOf(config: unknown): number {
  const f = (config as { format?: unknown } | null)?.format;
  return typeof f === 'number' ? f : 0;
}

// What to say when a data folder is newer than this chiken. chiken is installed with npm or pinned with mise, and a pinned version does not move with npm install -g
export const tooNew = (format: number) => `this data folder has format ${format}, newer than this chiken reads (format ${CURRENT_FORMAT}); upgrade chiken: with npm, npm install -g @kzmshx/chiken@latest; with mise, raise the version of npm:@kzmshx/chiken pinned in the mise config and run mise install`;
