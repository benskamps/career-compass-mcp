// One page, one writer: no cross-process claim is needed in the browser.
export class WriteClaimUnavailableError extends Error {}
export function isWriteClaimUnavailable(e: unknown): e is WriteClaimUnavailableError { return e instanceof WriteClaimUnavailableError; }
export function withWriteClaim<T>(_dir: string, fn: () => Promise<T>): Promise<T> { return fn(); }
export function setClaimHolderLabel(_l: string): void {}
