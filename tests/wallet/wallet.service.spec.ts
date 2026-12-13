import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Logger } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { MoneyService } from '../../src/money/money.service.js';
import { WalletViewMapper } from '../../src/wallet/application/wallet-view.mapper.js';
import { WalletErrorCode } from '../../src/wallet/domain/wallet-error-code.enum.js';
import type { WalletCommand } from '../../src/wallet/domain/wallet.types.js';
import type { WalletWriteSession } from '../../src/wallet/persistence/wallet-persistence.types.js';
import { WalletRepository } from '../../src/wallet/persistence/wallet.repository.js';
import { WalletService } from '../../src/wallet/wallet.service.js';

describe('WalletService', () => {
  let module: TestingModule;
  let service: WalletService;
  const session = {
    findOperation: jest.fn<WalletWriteSession['findOperation']>(),
    lockAccounts: jest.fn<WalletWriteSession['lockAccounts']>(),
    hasAvailableFunds: jest.fn<WalletWriteSession['hasAvailableFunds']>(),
    post: jest.fn<WalletWriteSession['post']>(),
  };
  const repository = {
    findUserWalletSnapshot:
      jest.fn<WalletRepository['findUserWalletSnapshot']>(),
    withWriteSession: jest.fn(
      async (
        _key: string,
        run: (session: WalletWriteSession) => Promise<unknown>,
      ) => run(session),
    ),
  };
  const command = {
    fromId: 101,
    toId: null,
    requestId: 'test-request',
    amount: '2.5',
  };
  const selection = { accounts: true, history: true, stats: true };

  beforeEach(async () => {
    jest.resetAllMocks();
    repository.withWriteSession.mockImplementation(async (_key, run) =>
      run(session),
    );
    module = await Test.createTestingModule({
      providers: [
        WalletService,
        WalletViewMapper,
        MoneyService,
        { provide: WalletRepository, useValue: repository },
      ],
    }).compile();
    service = module.get(WalletService);
  });

  afterEach(async () => module.close());

  it.each([
    [{ amount: '0' }, WalletErrorCode.ZERO_AMOUNT],
    [{ amount: '99999999999999999' }, WalletErrorCode.INVALID_AMOUNT],
    [{ amount: '1\n' }, WalletErrorCode.INVALID_AMOUNT],
    [{ requestId: 'short' }, WalletErrorCode.INVALID_REQUEST_ID],
    [{ fromId: -1 }, WalletErrorCode.INVALID_ACCOUNT_ID],
    [{ toId: 101 }, WalletErrorCode.SAME_ACCOUNT],
  ] satisfies [Partial<WalletCommand>, WalletErrorCode][])(
    'rejects %p before opening a transaction',
    async (changes, code) => {
      await expect(
        service.postOperation({ ...command, ...changes }),
      ).resolves.toEqual({ ok: false, code });
      expect(repository.withWriteSession).not.toHaveBeenCalled();
    },
  );

  it('returns a replay before checking the current balance', async () => {
    const existing = {
      ...command,
      amount: '2.50',
      id: 71,
      createdAt: new Date(),
      status: 'COMPLETED',
    };
    session.findOperation.mockResolvedValue(existing);

    await expect(service.postOperation(command)).resolves.toMatchObject({
      ok: true,
      value: { id: 71, amount: '2.50' },
    });
    expect(session.lockAccounts).not.toHaveBeenCalled();
    expect(session.post).not.toHaveBeenCalled();
  });

  it('returns insufficient funds before posting the operation', async () => {
    session.findOperation.mockResolvedValue(null);
    session.lockAccounts.mockResolvedValue([{ id: 101, currency: 'USD' }]);
    session.hasAvailableFunds.mockResolvedValue(false);

    await expect(service.postOperation(command)).resolves.toEqual({
      ok: false,
      code: WalletErrorCode.INSUFFICIENT_FUNDS,
    });
    expect(session.post).not.toHaveBeenCalled();
  });

  it('preserves a missing wallet and an ambiguous name as separate results', async () => {
    repository.findUserWalletSnapshot
      .mockResolvedValueOnce({ ok: true, value: null })
      .mockResolvedValueOnce({
        ok: false,
        code: WalletErrorCode.AMBIGUOUS_USER,
      });
    await expect(service.getUserWallet('missing', selection)).resolves.toEqual({
      ok: true,
      value: null,
    });
    await expect(service.getUserWallet('Alice', selection)).resolves.toEqual({
      ok: false,
      code: WalletErrorCode.AMBIGUOUS_USER,
    });
  });

  it('handles storage failures on both reads and writes', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    try {
      repository.findUserWalletSnapshot.mockRejectedValue(new Error('offline'));
      repository.withWriteSession.mockRejectedValue(new Error('offline'));
      const failure = { ok: false, code: WalletErrorCode.STORAGE_ERROR };
      await expect(service.getUserWallet('Alice', selection)).resolves.toEqual(
        failure,
      );
      await expect(service.postOperation(command)).resolves.toEqual(failure);
    } finally {
      log.mockRestore();
    }
  });
});
