import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@jest/globals';
import type { WalletUserView } from '../../src/wallet/domain/wallet.types.js';

interface GraphQLReply<T> {
  data: T;
  errors?: { extensions: { code: string } }[];
}

type Mutation = 'deposit' | 'withdraw' | 'transfer';
type Receipt = {
  id: string;
  amount: string;
  status: string;
  createdAt: string;
};
type MutationInput = { amount: string; requestId: string } & (
  { accountId: number } | { fromAccountId: number; toAccountId: number }
);

type QueriedWallet = Pick<WalletUserView, 'name' | 'monthlyStats'> & {
  accounts: Omit<WalletUserView['accounts'][number], 'transactions'>[];
};

const url = process.env.WALLET_URL!;
const headers = {
  authorization: 'Bearer ' + process.env.WALLET_API_TOKEN,
  'content-type': 'application/json',
};

async function graphql<T>(
  query: string,
  variables: Record<string, unknown> = {},
) {
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });
  expect(response.status).toBe(200);
  const result = (await response.json()) as GraphQLReply<T>;

  return { ...result, replica: response.headers.get('x-wallet-replica') };
}

async function wallet(name: string) {
  const response = await graphql<{ user: QueriedWallet | null }>(
    'query($name:String!){user(name:$name){name accounts{id currency balance available} monthlyStats{month currency income expense count}}}',
    { name },
  );
  expect(response.errors).toBeUndefined();

  return response.data.user;
}

function mutate<K extends Mutation>(name: K, input: MutationInput) {
  const type = name === 'transfer' ? 'TransferInput' : 'AccountInput';

  return graphql<Record<K, Receipt>>(
    `mutation($input:${type}!){${name}(input:$input){id amount status createdAt}}`,
    { input },
  );
}

test('protects the API and serves requests from two distinct replicas', async () => {
  const denied = await fetch(url);
  expect(denied.status).toBe(401);
  expect(denied.headers.get('x-wallet-replica')).toBeTruthy();
  const responses = await Promise.all(
    Array.from({ length: 8 }, () => graphql<{ ping: string }>('{ping}')),
  );
  expect(responses.every((r) => r.data?.ping === 'pong' && r.replica)).toBe(
    true,
  );
  expect(new Set(responses.map((r) => r.replica)).size).toBe(2);
});

test('matches the complete README response on the original seed', async () => {
  const readme = await readFile(
    new URL('../../README.md', import.meta.url),
    'utf8',
  );
  const query = readme.match(
    /```graphql\n(query WalletExamples[\s\S]*?)\n```/,
  )![1];
  const expected = JSON.parse(
    readme.match(/```json\n([\s\S]*?)\n```/)![1],
  ) as GraphQLReply<unknown>;
  const result = await graphql(query);

  expect(result.errors).toBeUndefined();
  expect(result.data).toEqual(expected.data);
});

test('resolves holds, separates same-currency accounts and groups external cash flows by UTC month', async () => {
  const alice = (await wallet('Alice'))!;
  expect(alice.accounts.map((a) => [a.id, a.balance, a.available])).toEqual([
    [101, '5723.68', '5423.68'],
    [102, '501.23', '301.23'],
    [103, '972.62', '972.62'],
    [104, '0.00', '0.00'],
  ]);
  expect(
    alice.monthlyStats.find(
      (m) => m.month === '2026-02' && m.currency === 'USD',
    ),
  ).toEqual({
    month: '2026-02',
    currency: 'USD',
    income: '226.77',
    expense: '1212.33',
    count: 10,
  });
  const bob = (await wallet('Bob'))!;
  expect(bob.monthlyStats.at(-1)).toEqual({
    month: '2026-04',
    currency: 'USD',
    income: '400.00',
    expense: '400.00',
    count: 2,
  });
  expect((await wallet('alice'))?.accounts[0].id).toBe(401);
  expect(await wallet('ALICE')).toBeNull();
  expect((await wallet('Dave'))?.accounts).toEqual([]);
});

test('replays a deposit once and serializes conflicting debits across replicas', async () => {
  const input = { accountId: 104, amount: '10.05', requestId: randomUUID() };
  const repeats = await Promise.all(
    Array.from({ length: 6 }, () => mutate('deposit', input)),
  );
  expect(new Set(repeats.map((r) => r.replica)).size).toBe(2);
  expect(repeats.every((r) => r.data?.deposit?.amount === '10.05')).toBe(true);
  expect(Number(repeats[0].data.deposit.id)).toBeGreaterThan(70);
  expect(new Set(repeats.map((r) => r.data.deposit.id)).size).toBe(1);

  const conflict = await mutate('deposit', { ...input, amount: '10.06' });
  expect(conflict.errors?.[0].extensions.code).toBe('CONFLICT');
  const fx = await mutate('transfer', {
    fromAccountId: 104,
    toAccountId: 101,
    amount: '1',
    requestId: randomUUID(),
  });
  expect(fx.errors?.[0].extensions.code).toBe('BAD_USER_INPUT');

  const keys = Array.from({ length: 6 }, () => randomUUID());
  const race = await Promise.all(
    keys.map((requestId) =>
      mutate('transfer', {
        fromAccountId: 104,
        toAccountId: 302,
        amount: '10.05',
        requestId,
      }),
    ),
  );
  expect(new Set(race.map((r) => r.replica)).size).toBe(2);
  expect(race.filter((r) => r.data?.transfer)).toHaveLength(1);
  expect(
    race.filter((r) => r.errors?.[0].extensions.code === 'INSUFFICIENT_FUNDS'),
  ).toHaveLength(5);
  expect((await wallet('Alice'))?.accounts.at(-1)?.available).toBe('0.00');

  const rejected = race.findIndex(
    (r) => r.errors?.[0].extensions.code === 'INSUFFICIENT_FUNDS',
  );
  const receipt = await mutate('withdraw', {
    accountId: 302,
    amount: '0.01',
    requestId: keys[rejected],
  });
  expect(receipt.data.withdraw.amount).toBe('0.01');
  expect((await wallet('Charlie'))?.accounts.at(-1)?.available).toBe('10.04');
});

test('rejects invalid amounts and missing accounts', async () => {
  for (const amount of ['0', '-1', '0.001', '1e3', '10000000000000000']) {
    const result = await mutate('deposit', {
      accountId: 101,
      amount,
      requestId: randomUUID(),
    });
    expect(result.errors?.[0].extensions.code).toBe('BAD_USER_INPUT');
  }
  const missing = await mutate('withdraw', {
    accountId: 9999,
    amount: '1',
    requestId: randomUUID(),
  });
  expect(missing.errors?.[0].extensions.code).toBe('NOT_FOUND');
});

test('limits combined debit and credit history while totals include every posting', async () => {
  const accountId = 104;
  const before = (await wallet('Alice'))!.accounts.find(
    (account) => account.id === accountId,
  )!;
  expect(before.balance).toBe('0.00');

  const receipts: { id: string; createdAt: string; amount: string }[] = [];
  // Batch serial mutation fields to exercise both directions without flooding the ingress.
  for (let start = 0; start < 101; start += 10) {
    const fields = Array.from({ length: Math.min(10, 101 - start) }, (_, i) => {
      const index = start + i;
      const operation = index % 2 === 0 ? 'deposit' : 'withdraw';
      return `entry${index}: ${operation}(input:{accountId:${accountId},amount:"0.01",requestId:"${randomUUID()}"}){id createdAt}`;
    });
    const batch = await graphql<
      Record<string, Pick<Receipt, 'id' | 'createdAt'>>
    >(`mutation{${fields.join('\n')}}`);
    expect(batch.errors).toBeUndefined();
    for (const [i, receipt] of Object.values(batch.data).entries()) {
      receipts.push({
        ...receipt,
        amount: (start + i) % 2 === 0 ? '0.01' : '-0.01',
      });
    }
  }

  const result = await graphql<{
    user: {
      accounts: {
        id: number;
        balance: string;
        transactions: typeof receipts;
      }[];
    };
  }>(
    '{user(name:"Alice"){accounts{id balance transactions{id createdAt amount}}}}',
  );
  const account = result.data.user.accounts.find((a) => a.id === accountId)!;
  const newest = receipts.sort(
    (a, b) =>
      Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
      Number(b.id) - Number(a.id),
  );

  expect(account.balance).toBe('0.01');
  expect(account.transactions).toEqual(newest.slice(0, 100));
});
