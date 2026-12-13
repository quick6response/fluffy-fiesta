import { Prisma } from '../../generated/prisma/client.js';
import { HISTORY_LIMIT } from '../domain/wallet.constants.js';
import type { WalletCommand } from '../domain/wallet.types.js';
import { REQUEST_LOCK_NAMESPACE } from './wallet-persistence.constants.js';

const balance = Prisma.sql`COALESCE(SUM(e.signed_amount) FILTER (WHERE e.status = 'COMPLETED'), 0)`;
const available = Prisma.sql`${balance} - COALESCE(SUM(e.reserved), 0)`;

export const walletQueries = {
  accounts(userId: number) {
    return Prisma.sql`
      SELECT a.id, a.currency, ${balance} AS balance, ${available} AS available
      FROM accounts AS a
      LEFT JOIN wallet_entries AS e ON e.account_id = a.id
      WHERE a.user_id = ${userId}
      GROUP BY a.id
      ORDER BY a.id
    `;
  },

  history(userId: number) {
    return Prisma.sql`
      SELECT a.id AS "accountId", t.id, t.status::text,
             t.signed_amount AS amount, t.created_at AS "createdAt"
      FROM accounts AS a
      CROSS JOIN LATERAL (
        SELECT id, status, signed_amount, created_at
        FROM wallet_entries
        WHERE account_id = a.id
        ORDER BY created_at DESC, id DESC
        LIMIT ${HISTORY_LIMIT}
      ) AS t
      WHERE a.user_id = ${userId}
      ORDER BY a.id, t.created_at DESC, t.id DESC
    `;
  },

  monthlyStats(userId: number) {
    return Prisma.sql`
      SELECT to_char(e.created_at AT TIME ZONE 'UTC', 'YYYY-MM') AS month,
             a.currency,
             SUM(GREATEST(e.signed_amount, 0)) AS income,
             SUM(GREATEST(-e.signed_amount, 0)) AS expense,
             COUNT(*)::int AS count
      FROM accounts AS a
      JOIN wallet_entries AS e ON e.account_id = a.id
      LEFT JOIN accounts AS peer ON peer.id = e.peer_id
      WHERE a.user_id = ${userId}
        AND e.status = 'COMPLETED'
        AND peer.user_id IS DISTINCT FROM a.user_id
      GROUP BY month, a.currency
      ORDER BY month, a.currency
    `;
  },

  lockRequest(requestId: string) {
    return Prisma.sql`SELECT 1 FROM pg_advisory_xact_lock(${REQUEST_LOCK_NAMESPACE}::integer, hashtext(${requestId}))`;
  },

  lockAccounts(ids: number[]) {
    return Prisma.sql`
      SELECT id, currency
      FROM accounts
      WHERE id IN (${Prisma.join(ids)})
      ORDER BY id
      FOR UPDATE
    `;
  },

  hasAvailableFunds(accountId: number, amount: string) {
    return Prisma.sql`
      SELECT (${available}) >= ${amount}::numeric AS sufficient
      FROM wallet_entries AS e
      WHERE e.account_id = ${accountId}
    `;
  },

  post({ fromId, toId, amount, requestId }: WalletCommand) {
    return Prisma.sql`
      INSERT INTO transactions (account_from, account_to, amount, status, request_id)
      VALUES (${fromId}, ${toId}, ${amount}::numeric, 'COMPLETED', ${requestId})
      RETURNING id, amount::text, status::text, created_at AS "createdAt"
    `;
  },
};
