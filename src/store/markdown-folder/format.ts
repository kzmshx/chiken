// Format version of the data folder (ADR-0019). format in chiken.yaml. Missing means 0 (the shape before versions)

// The format version this chiken reads and writes
export const CURRENT_FORMAT = 12;

export function formatOf(config: unknown): number {
  const f = (config as { format?: unknown } | null)?.format;
  return typeof f === 'number' ? f : 0;
}
