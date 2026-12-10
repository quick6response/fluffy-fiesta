import { Injectable, Logger } from '@nestjs/common';
import { MoneyService } from '../money/money.service.js';
import { WalletViewMapper } from './application/wallet-view.mapper.js';
import { WalletErrorCode } from './domain/wallet-error-code.enum.js';
import {
  matchesOperation,
  validateAccounts,
  validateCommand,
} from './domain/wallet.policy.js';
import { failure, success } from './domain/wallet.result.js';
import type {
  WalletCommand,
  WalletFailure,
  WalletReceipt,
  WalletResult,
  WalletSelection,
  WalletUserView,
} from './domain/wallet.types.js';
import type { WalletWriteSession } from './persistence/wallet-persistence.types.js';
import { WalletRepository } from './persistence/wallet.repository.js';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly repository: WalletRepository,
    private readonly money: MoneyService,
    private readonly mapper: WalletViewMapper,
  ) {}

  async getUserWallet(
    name: string,
    selection: WalletSelection,
  ): Promise<WalletResult<WalletUserView | null>> {
    try {
      const snapshot = await this.repository.findUserWalletSnapshot(
        name,
        selection,
      );
      if (!snapshot.ok) return snapshot;

      return success(
        snapshot.value ? this.mapper.toUserView(snapshot.value) : null,
      );
    } catch (error: unknown) {
      return this.storageFailure(error);
    }
  }

  async postOperation(
    command: WalletCommand,
  ): Promise<WalletResult<WalletReceipt>> {
    const prepared = this.prepareOperation(command);
    if (!prepared.ok) return prepared;

    const { operation, accountIds } = prepared.value;
    try {
      return await this.repository.withWriteSession(
        operation.requestId,
        (session) =>
          this.resolveIdempotentOperation(session, operation, accountIds),
      );
    } catch (error: unknown) {
      return this.storageFailure(error);
    }
  }

  private prepareOperation(
    command: WalletCommand,
  ): WalletResult<{ operation: WalletCommand; accountIds: number[] }> {
    const amount = this.money.parseAmount(command.amount);
    if (amount === null) return failure(WalletErrorCode.INVALID_AMOUNT);
    if (amount === '0.00') return failure(WalletErrorCode.ZERO_AMOUNT);

    const accountIds = validateCommand(command);
    if (!accountIds.ok) return accountIds;

    return success({
      operation: { ...command, amount },
      accountIds: accountIds.value,
    });
  }

  private async resolveIdempotentOperation(
    session: WalletWriteSession,
    command: WalletCommand,
    ids: number[],
  ): Promise<WalletResult<WalletReceipt>> {
    const existing = await session.findOperation();
    if (existing) {
      return matchesOperation(existing, command)
        ? success(existing)
        : failure(WalletErrorCode.REQUEST_CONFLICT);
    }

    return this.postNewOperation(session, command, ids);
  }

  private async postNewOperation(
    session: WalletWriteSession,
    command: WalletCommand,
    ids: number[],
  ): Promise<WalletResult<WalletReceipt>> {
    const accounts = await session.lockAccounts(ids);
    const validation = validateAccounts(accounts, ids.length);
    if (!validation.ok) return validation;

    // READ COMMITTED starts this read after the preceding account writer has committed.
    if (
      command.fromId !== null &&
      !(await session.hasAvailableFunds(command.fromId, command.amount))
    ) {
      return failure(WalletErrorCode.INSUFFICIENT_FUNDS);
    }

    return success(await session.post(command));
  }

  private storageFailure(error: unknown): WalletFailure {
    this.logger.error(
      'Wallet persistence failed',
      error instanceof Error ? error.stack : undefined,
    );

    return failure(WalletErrorCode.STORAGE_ERROR);
  }
}
