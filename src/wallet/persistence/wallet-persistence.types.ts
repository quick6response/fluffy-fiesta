import type { Prisma } from '../../generated/prisma/client.js';
import type {
  WalletAccountRef,
  WalletCommand,
  WalletMonthlyStat,
  WalletOperation,
  WalletReceipt,
} from '../domain/wallet.types.js';

export type WalletDb = Prisma.TransactionClient;

export interface AccountRow extends WalletAccountRef {
  balance: Prisma.Decimal;
  available: Prisma.Decimal;
}

export interface HistoryRow extends Omit<WalletReceipt, 'amount'> {
  accountId: number;
  amount: Prisma.Decimal;
}

export interface MonthlyRow extends Omit<
  WalletMonthlyStat,
  'income' | 'expense'
> {
  income: Prisma.Decimal;
  expense: Prisma.Decimal;
}

export interface WalletSnapshot {
  name: string;
  accounts: AccountRow[];
  history: HistoryRow[];
  months: MonthlyRow[];
}

export interface WalletWriteSession {
  findOperation(): Promise<WalletOperation | null>;
  lockAccounts(ids: number[]): Promise<WalletAccountRef[]>;
  hasAvailableFunds(accountId: number, amount: string): Promise<boolean>;
  post(command: WalletCommand): Promise<WalletReceipt>;
}
