BEGIN;

ALTER TABLE accounts DROP CONSTRAINT accounts_user_id_fkey,
  ADD FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE transactions
  DROP CONSTRAINT transactions_account_from_fkey,
  DROP CONSTRAINT transactions_account_to_fkey,
  DROP CONSTRAINT transactions_parent_id_fkey,
  ADD FOREIGN KEY (account_from) REFERENCES accounts(id),
  ADD FOREIGN KEY (account_to) REFERENCES accounts(id),
  ADD FOREIGN KEY (parent_id) REFERENCES transactions(id),
  ALTER COLUMN amount TYPE numeric(18,2) USING round(amount::numeric, 2),
  ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN request_id varchar(96) UNIQUE,
  ADD CHECK (amount > 0),
  ADD CHECK (account_from IS DISTINCT FROM account_to);

SELECT setval(pg_get_serial_sequence('users', 'id'), max(id)) FROM users;
SELECT setval(pg_get_serial_sequence('accounts', 'id'), max(id)) FROM accounts;
SELECT setval(pg_get_serial_sequence('transactions', 'id'), max(id)) FROM transactions;

CREATE INDEX accounts_user_id_idx ON accounts(user_id);
CREATE INDEX users_name_idx ON users(name);
CREATE INDEX transactions_from_history_idx ON transactions(account_from, created_at DESC, id DESC);
CREATE INDEX transactions_to_history_idx ON transactions(account_to, created_at DESC, id DESC);
CREATE INDEX transactions_parent_idx ON transactions(parent_id);

-- Each account sees its own direction. A terminal child closes an authorization,
-- including the unspent portion of a partially captured authorization.
CREATE VIEW wallet_entries AS
SELECT id, account_from AS account_id, account_to AS peer_id, created_at, status,
       -amount AS signed_amount,
       CASE WHEN status = 'HELD' AND NOT EXISTS (
         SELECT 1 FROM transactions child WHERE child.parent_id = t.id
           AND child.status IN ('COMPLETED', 'FAILED')
       ) THEN amount ELSE 0 END AS reserved
FROM transactions t WHERE account_from IS NOT NULL
UNION ALL
SELECT id, account_to, account_from, created_at, status, amount, 0
FROM transactions WHERE account_to IS NOT NULL;

COMMIT;
