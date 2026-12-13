import { readFile } from 'node:fs/promises';
import pg from 'pg';

// The migration job alone has access to the private PostgreSQL administration socket.
const client = new pg.Client({
  host: '/var/run/postgresql',
  user: 'postgres',
  database: 'postgres',
});
const password = await readFile('/run/wallet/password', 'utf8');
await client.connect();
try {
  await client.query('BEGIN');
  const { rows } = await client.query(
    `SELECT format(
       CASE WHEN EXISTS (SELECT FROM pg_roles WHERE rolname = 'wallet_api')
         THEN 'ALTER ROLE wallet_api LOGIN PASSWORD %L' ELSE 'CREATE ROLE wallet_api LOGIN PASSWORD %L' END,
       $1::text) AS statement`,
    [password],
  );
  await client.query(rows[0].statement);
  await client.query(`
    GRANT SELECT ON users, accounts, transactions, wallet_entries TO wallet_api;
    GRANT INSERT (account_from, account_to, amount, status, request_id) ON transactions TO wallet_api;
    GRANT UPDATE (id) ON accounts TO wallet_api;
    GRANT USAGE ON SEQUENCE transactions_id_seq TO wallet_api;
  `);
  await client.query('COMMIT');
} finally {
  await client.end();
}
