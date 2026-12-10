import type { WalletErrorCode } from './wallet-error-code.enum.js';
import type { WalletFailure, WalletResult } from './wallet.types.js';

export function failure(code: WalletErrorCode): WalletFailure {
  return { ok: false, code };
}

export function success<T>(value: T): WalletResult<T> {
  return { ok: true, value };
}
