import { Injectable } from '@nestjs/common';
import { MoneyService } from '../../money/money.service.js';
import type {
  WalletAccountView,
  WalletMonthlyStat,
  WalletReceipt,
  WalletUserView,
} from '../domain/wallet.types.js';
import type {
  AccountRow,
  HistoryRow,
  MonthlyRow,
  WalletSnapshot,
} from '../persistence/wallet-persistence.types.js';

@Injectable()
export class WalletViewMapper {
  constructor(private readonly money: MoneyService) {}

  toUserView(snapshot: WalletSnapshot): WalletUserView {
    const history = this.groupHistory(snapshot.history);

    return {
      name: snapshot.name,
      accounts: snapshot.accounts.map((row) =>
        this.toAccountView(row, history.get(row.id) ?? []),
      ),
      monthlyStats: snapshot.months.map((row) => this.toMonthlyStat(row)),
    };
  }

  private toAccountView(
    row: AccountRow,
    transactions: WalletReceipt[],
  ): WalletAccountView {
    return {
      id: row.id,
      currency: row.currency,
      balance: this.money.format(row.balance),
      available: this.money.format(row.available),
      transactions,
    };
  }

  private toMonthlyStat({
    income,
    expense,
    ...month
  }: MonthlyRow): WalletMonthlyStat {
    return {
      ...month,
      income: this.money.format(income),
      expense: this.money.format(expense),
    };
  }

  private groupHistory(rows: HistoryRow[]): Map<number, WalletReceipt[]> {
    const history = new Map<number, WalletReceipt[]>();
    for (const { accountId, amount, ...entry } of rows) {
      const accountHistory = history.get(accountId) ?? [];
      accountHistory.push({ ...entry, amount: this.money.format(amount) });
      history.set(accountId, accountHistory);
    }

    return history;
  }
}
