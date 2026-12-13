import { Injectable } from '@nestjs/common';
import { MoneyService } from '../../money/money.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { WalletErrorCode } from '../domain/wallet-error-code.enum.js';
import { failure, success } from '../domain/wallet.result.js';
import type {
  WalletAccountRef,
  WalletOperation,
  WalletReceipt,
  WalletResult,
  WalletSelection,
} from '../domain/wallet.types.js';
import { WRITE_TRANSACTION_TIMEOUT_MS } from './wallet-persistence.constants.js';
import type {
  AccountRow,
  HistoryRow,
  MonthlyRow,
  WalletDb,
  WalletSnapshot,
  WalletWriteSession,
} from './wallet-persistence.types.js';
import { walletQueries } from './wallet.queries.js';

@Injectable()
export class WalletRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly money: MoneyService,
  ) {}

  findUserWalletSnapshot(
    name: string,
    selection: WalletSelection,
  ): Promise<WalletResult<WalletSnapshot | null>> {
    return this.prisma.$transaction(
      (db) => this.readSnapshot(db, name, selection),
      { isolationLevel: 'RepeatableRead' },
    );
  }

  withWriteSession<T>(
    requestId: string,
    run: (session: WalletWriteSession) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (db) => {
        await db.$queryRaw(walletQueries.lockRequest(requestId));

        return run(this.createWriteSession(db, requestId));
      },
      {
        isolationLevel: 'ReadCommitted',
        timeout: WRITE_TRANSACTION_TIMEOUT_MS,
      },
    );
  }

  private async readSnapshot(
    db: WalletDb,
    name: string,
    selection: WalletSelection,
  ): Promise<WalletResult<WalletSnapshot | null>> {
    const users = await db.user.findMany({
      where: { name },
      select: { id: true },
      take: 2,
    });

    if (users.length === 0) return success(null);
    if (users.length > 1) return failure(WalletErrorCode.AMBIGUOUS_USER);

    const { id } = users[0];
    const accounts = selection.accounts
      ? await db.$queryRaw<AccountRow[]>(walletQueries.accounts(id))
      : [];
    const history = selection.history
      ? await db.$queryRaw<HistoryRow[]>(walletQueries.history(id))
      : [];
    const months = selection.stats
      ? await db.$queryRaw<MonthlyRow[]>(walletQueries.monthlyStats(id))
      : [];

    return success({ name, accounts, history, months });
  }

  private createWriteSession(
    db: WalletDb,
    requestId: string,
  ): WalletWriteSession {
    return {
      findOperation: () => this.findOperation(db, requestId),
      lockAccounts: (ids) =>
        db.$queryRaw<WalletAccountRef[]>(walletQueries.lockAccounts(ids)),
      hasAvailableFunds: async (accountId, amount) => {
        const [row] = await db.$queryRaw<{ sufficient: boolean }[]>(
          walletQueries.hasAvailableFunds(accountId, amount),
        );

        return row.sufficient;
      },
      post: async (command) => {
        const [receipt] = await db.$queryRaw<WalletReceipt[]>(
          walletQueries.post(command),
        );

        return receipt;
      },
    };
  }

  private async findOperation(
    db: WalletDb,
    requestId: string,
  ): Promise<WalletOperation | null> {
    const stored = await db.transaction.findUnique({ where: { requestId } });
    if (!stored) return null;

    const { id, createdAt, amount, status, accountFromId, accountToId } =
      stored;

    return {
      id,
      createdAt,
      status,
      amount: this.money.format(amount),
      fromId: accountFromId,
      toId: accountToId,
    };
  }
}
