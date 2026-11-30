// CLI と編集モードが返す誤り。code は英語の安定した名前で、JSON の封筒（ADR-0017）と終了コードに使う。message は人が読む文で、変わりうる

export type ErrorCode = 'usage' | 'invalid' | 'exists' | 'not_found' | 'rolled_back' | 'check_failed' | 'conflict' | 'error';

// 終了コード: 0 成功、1 使い方や値の誤り、2 見つからない、3 点検で止めた（書き換えなら戻した）、4 ほかの書き換えと競合した
export const EXIT: Record<ErrorCode, number> = { usage: 1, invalid: 1, exists: 1, error: 1, not_found: 2, rolled_back: 3, check_failed: 3, conflict: 4 };

export class ChikenError extends Error {
  constructor(readonly code: ErrorCode, message: string, readonly id?: string, readonly file?: string) {
    super(message);
  }
}

export const fail = (msg: string, code: ErrorCode = 'invalid'): never => { throw new ChikenError(code, msg); };
export const notFound = (msg: string, id?: string): never => { throw new ChikenError('not_found', msg, id); };
