import { WalletErrorCode } from './wallet-error-code.enum.js';
import { MAX_ACCOUNT_ID, REQUEST_ID_PATTERN } from './wallet.constants.js';
import { failure, success } from './wallet.result.js';
import type {
  WalletAccountRef,
  WalletCommand,
  WalletOperation,
  WalletResult,
} from './wallet.types.js';

export function validateCommand({
  fromId,
  toId,
  requestId,
}: WalletCommand): WalletResult<number[]> {
  if (requestId.trim() !== requestId || !REQUEST_ID_PATTERN.test(requestId)) {
    return failure(WalletErrorCode.INVALID_REQUEST_ID);
  }

  const ids = [fromId, toId].filter((id): id is number => id !== null);
  if (
    !ids.length ||
    ids.some((id) => !Number.isInteger(id) || id < 1 || id > MAX_ACCOUNT_ID)
  ) {
    return failure(WalletErrorCode.INVALID_ACCOUNT_ID);
  }
  if (fromId === toId) {
    return failure(WalletErrorCode.SAME_ACCOUNT);
  }

  return success(ids);
}

export function validateAccounts(
  accounts: WalletAccountRef[],
  expected: number,
): WalletResult<void> {
  if (accounts.length !== expected) {
    return failure(WalletErrorCode.ACCOUNT_NOT_FOUND);
  }
  if (accounts.length === 2 && accounts[0].currency !== accounts[1].currency) {
    return failure(WalletErrorCode.CURRENCY_MISMATCH);
  }

  return success(undefined);
}

export function matchesOperation(
  existing: WalletOperation,
  command: WalletCommand,
): boolean {
  return (
    existing.fromId === command.fromId &&
    existing.toId === command.toId &&
    existing.amount === command.amount
  );
}
