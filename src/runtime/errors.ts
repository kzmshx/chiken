// Errors the CLI and edit mode return. code is a stable English name used in the JSON envelope (ADR-0017) and for the exit code. message is for people and may change

export type ErrorCode = 'usage' | 'invalid' | 'exists' | 'not_found' | 'rolled_back' | 'check_failed' | 'conflict' | 'error';

// Exit codes: 0 success, 1 usage or value error, 2 not found, 3 stopped by the check (an edit was rolled back), 4 conflict with another edit
export const EXIT: Record<ErrorCode, number> = { usage: 1, invalid: 1, exists: 1, error: 1, not_found: 2, rolled_back: 3, check_failed: 3, conflict: 4 };

export class ChikenError extends Error {
  constructor(readonly code: ErrorCode, message: string, readonly id?: string, readonly file?: string) {
    super(message);
  }
}

export const fail = (msg: string, code: ErrorCode = 'invalid'): never => { throw new ChikenError(code, msg); };
export const notFound = (msg: string, id?: string): never => { throw new ChikenError('not_found', msg, id); };
