// データフォルダの形式の版（ADR-0019）。chiken.yaml の format。書いていなければ 0（版を持つ前の形）とみなす

// この chiken が読み書きする形式の版
export const CURRENT_FORMAT = 3;

export function formatOf(config: unknown): number {
  const f = (config as { format?: unknown } | null)?.format;
  return typeof f === 'number' ? f : 0;
}
