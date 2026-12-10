import type { WalletErrorCode } from './wallet-error-code.enum.js';

export interface WalletFailure {
  ok: false;
  code: WalletErrorCode;
}

export type WalletResult<T> = { ok: true; value: T } | WalletFailure;

export interface WalletSelection {
  accounts: boolean;
  history: boolean;
  stats: boolean;
}

export interface WalletCommand {
  fromId: number | null;
  toId: number | null;
  amount: string;
  requestId: string;
}

export interface WalletReceipt {
  id: number;
  amount: string;
  status: string;
  createdAt: Date;
}

export interface WalletOperation extends WalletReceipt {
  fromId: number | null;
  toId: number | null;
}

export interface WalletAccountRef {
  id: number;
  currency: string;
}

export interface WalletAccountView extends WalletAccountRef {
  balance: string;
  available: string;
  transactions: WalletReceipt[];
}

export interface WalletMonthlyStat {
  month: string;
  currency: string;
  income: string;
  expense: string;
  count: number;
}

export interface WalletUserView {
  name: string;
  accounts: WalletAccountView[];
  monthlyStats: WalletMonthlyStat[];
}
