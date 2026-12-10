BEGIN;

LOCK TABLE users, accounts, transactions IN SHARE ROW EXCLUSIVE MODE;

-- Only advance a sequence when a generated ID could overlap an existing row.
SELECT setval('users_id_seq', max(id))
FROM users
HAVING max(id) >= (SELECT last_value FROM users_id_seq);

SELECT setval('accounts_id_seq', max(id))
FROM accounts
HAVING max(id) >= (SELECT last_value FROM accounts_id_seq);

SELECT setval('transactions_id_seq', max(id))
FROM transactions
HAVING max(id) >= (SELECT last_value FROM transactions_id_seq);

COMMIT;
