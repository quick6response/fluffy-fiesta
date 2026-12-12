import { WalletErrorCode } from '../domain/wallet-error-code.enum.js';

export const WALLET_GRAPHQL_ERRORS: Record<
  WalletErrorCode,
  { message: string; code: string }
> = {
  [WalletErrorCode.ZERO_AMOUNT]: {
    message: 'Amount must be positive',
    code: 'BAD_USER_INPUT',
  },
  [WalletErrorCode.INVALID_AMOUNT]: {
    message: 'Invalid amount',
    code: 'BAD_USER_INPUT',
  },
  [WalletErrorCode.INVALID_REQUEST_ID]: {
    message: 'Invalid request ID',
    code: 'BAD_USER_INPUT',
  },
  [WalletErrorCode.INVALID_ACCOUNT_ID]: {
    message: 'Invalid accounts',
    code: 'BAD_USER_INPUT',
  },
  [WalletErrorCode.SAME_ACCOUNT]: {
    message: 'Invalid accounts',
    code: 'BAD_USER_INPUT',
  },
  [WalletErrorCode.ACCOUNT_NOT_FOUND]: {
    message: 'Account not found',
    code: 'NOT_FOUND',
  },
  [WalletErrorCode.CURRENCY_MISMATCH]: {
    message: 'Currencies must match',
    code: 'BAD_USER_INPUT',
  },
  [WalletErrorCode.AMBIGUOUS_USER]: {
    message: 'Ambiguous user name',
    code: 'CONFLICT',
  },
  [WalletErrorCode.REQUEST_CONFLICT]: {
    message: 'Request ID already used with different parameters',
    code: 'CONFLICT',
  },
  [WalletErrorCode.INSUFFICIENT_FUNDS]: {
    message: 'Insufficient available funds',
    code: 'INSUFFICIENT_FUNDS',
  },
  [WalletErrorCode.STORAGE_ERROR]: {
    message: 'Wallet service unavailable',
    code: 'INTERNAL_SERVER_ERROR',
  },
};
